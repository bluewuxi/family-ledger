import Decimal from "decimal.js";
import { getAppBusinessDate, resolveSnapshotAtOrBefore } from "@family-ledger/shared";
import type {
  AuthenticatedUser,
  CurrencyCode,
  ExchangeRateRecord,
  InvestmentTransaction,
  MonthlyAccountChangeSummary,
  MonthlyBridgeLine,
  MonthlyCashAdjustmentSummary,
  MonthlyDividendInstrumentSummary,
  MonthlyDividendSummary,
  MonthlySummary,
  MonthlySummaryWarning,
  MonthlySummaryWarningCode,
  MonthlyTradeActivitySummary,
  PortfolioAccountSnapshotSummary,
  PortfolioSnapshotSummary,
  PriceRecord,
  SnapshotWarning,
  SnapshotDisplayCurrency
} from "@family-ledger/shared";
import { listExactValuationRatesToUsdForDates, listValuationRatesToUsdForDates } from "../repositories/fxRateRepository";
import { listLatestPricesForDates } from "../repositories/priceRepository";
import { listPortfolioSnapshots } from "../repositories/portfolioSnapshotRepository";
import { listTransactions } from "../repositories/transactionRepository";
import { parseMonthlyReportMonth } from "./monthlyReportMonth";
import { resolveReportingCurrency } from "./reportingCurrencyService";

const earliestDate = "0001-01-01";

interface MoneyConversionResult {
  amount: Decimal | null;
  warnings: MonthlySummaryWarning[];
}

interface TransactionAmountConversionResult {
  transaction: InvestmentTransaction;
  amount: Decimal | null;
  warnings: MonthlySummaryWarning[];
}

interface AccountFlowConversionResult {
  amountsByAccount: Map<string, Decimal | null>;
  warnings: MonthlySummaryWarning[];
}

interface SyntheticStartBaselineResult {
  amount: Decimal | null;
  amountsByAccount: Map<string, Decimal | null>;
  warnings: MonthlySummaryWarning[];
}

export async function getMonthlySummary(input: {
  month?: string;
  currency?: string;
  user?: AuthenticatedUser;
}): Promise<MonthlySummary> {
  const currency = await resolveReportingCurrency(input);
  const month = parseMonthlyReportMonth(input.month);
  const { monthStart, monthEnd, previousDay } = getMonthBoundaries(month);
  const valuationEnd = getMonthlyValuationEnd(month);
  const [startSnapshots, endSnapshots, transactions] = await Promise.all([
    listPortfolioSnapshots({ from: earliestDate, to: previousDay, currency, order: "desc", purpose: "investment" }),
    listPortfolioSnapshots({ from: earliestDate, to: valuationEnd, currency, order: "desc", purpose: "investment" }),
    listTransactions({ from: monthStart, to: valuationEnd, purpose: "investment" })
  ]);
  const startSnapshot = resolveSnapshotAtOrBefore(startSnapshots, previousDay, row => row.marketValue !== null).value
    ?? requireMonthlySnapshotDate(startSnapshots[0] ?? null, previousDay);
  const endSnapshot = resolveSnapshotAtOrBefore(endSnapshots, valuationEnd, row => row.marketValue !== null).value
    ?? requireMonthlySnapshotDate(endSnapshots[0] ?? null, valuationEnd);
  const principalTransactions = transactions
    .filter((transaction) => transaction.transactionSource === "manual")
    .filter((transaction) =>
      transaction.transactionType === "opening_position" ||
      transaction.transactionType === "opening_balance" ||
      transaction.transactionType === "deposit" ||
      transaction.transactionType === "withdrawal"
    );
  const openingPrincipalTransactions = principalTransactions.filter(isOpeningPrincipalTransaction);
  const contributionPrincipalTransactions = principalTransactions.filter((transaction) => !isOpeningPrincipalTransaction(transaction));
  const adjustmentTransactions = transactions
    .filter((transaction) => transaction.transactionSource === "manual")
    .filter((transaction) => transaction.transactionType === "adjustment");
  const dividendTransactions = transactions
    .filter((transaction) => transaction.transactionSource === "manual")
    .filter((transaction) => transaction.transactionType === "dividend");
  const exactFxRates = await listExactValuationRatesToUsdForDates(
    getRequiredFxDates([...principalTransactions, ...adjustmentTransactions, ...dividendTransactions]),
    getRequiredFxCurrencies([...principalTransactions, ...adjustmentTransactions, ...dividendTransactions], currency)
  );
  const ratesByCurrencyAndDate = new Map(exactFxRates.map((rate) => [fxRateKey(rate.fromCurrency, rate.rateDate), rate]));
  const warnings = new Map<string, MonthlySummaryWarning>();
  const openingSecurityTransactions = openingPrincipalTransactions.filter(
    (transaction) => transaction.transactionType === "opening_position"
  );
  const [openingPrices, openingFxRates] =
    !startSnapshot && openingPrincipalTransactions.length > 0
      ? await Promise.all([
          openingSecurityTransactions.length > 0
            ? listLatestPricesForDates(getRequiredFxDates(openingSecurityTransactions), uniqueValues(openingSecurityTransactions.map((transaction) => transaction.instrumentId)))
            : Promise.resolve([]),
          listValuationRatesToUsdForDates(
            getRequiredFxDates(openingPrincipalTransactions),
            getRequiredOpeningValuationCurrencies(openingPrincipalTransactions, currency)
          )
        ])
      : [[], []];

  const syntheticStartValue = !startSnapshot && openingPrincipalTransactions.length > 0
    ? calculateSyntheticStartBaseline({
        transactions: openingPrincipalTransactions,
        currency,
        prices: openingPrices,
        fxRates: openingFxRates
      })
    : null;
  addWarnings(warnings, syntheticStartValue?.warnings ?? []);
  const usesSyntheticStartValue = syntheticStartValue?.amount !== null && syntheticStartValue?.amount !== undefined;
  const bridgePrincipalTransactions = usesSyntheticStartValue ? contributionPrincipalTransactions : principalTransactions;

  addSnapshotWarnings(warnings, startSnapshot, endSnapshot, usesSyntheticStartValue);
  for (const [snapshot, expectedDate] of [[startSnapshot, previousDay], [endSnapshot, valuationEnd]] as const) {
    if (snapshot && snapshot.snapshotDate !== expectedDate) {
      addWarning(warnings, {
        code: "SNAPSHOT_DATE_MISMATCH", date: expectedDate, actualDate: snapshot.snapshotDate, currency,
        message: `需要 ${expectedDate} 的资产快照，现有快照为 ${snapshot.snapshotDate}，相关收益暂不可用。`
      });
    }
  }

  const netPrincipalFlow = sumConvertedTransactions({
    transactions: bridgePrincipalTransactions,
    currency,
    ratesByCurrencyAndDate,
    warningCode: "MISSING_PRINCIPAL_FX_RATE",
    signedAmount: getPrincipalSignedAmount
  });
  addWarnings(warnings, netPrincipalFlow.warnings);

  const cashAdjustmentImpact = sumConvertedTransactions({
    transactions: adjustmentTransactions,
    currency,
    ratesByCurrencyAndDate,
    warningCode: "MISSING_ADJUSTMENT_FX_RATE",
    signedAmount: getAdjustmentSignedAmount
  });
  addWarnings(warnings, cashAdjustmentImpact.warnings);

  const netPrincipalFlowsByAccount = sumConvertedTransactionsByAccount({
    transactions: bridgePrincipalTransactions,
    currency,
    ratesByCurrencyAndDate,
    warningCode: "MISSING_PRINCIPAL_FX_RATE",
    signedAmount: getPrincipalSignedAmount
  });
  const cashAdjustmentImpactsByAccount = sumConvertedTransactionsByAccount({
    transactions: adjustmentTransactions,
    currency,
    ratesByCurrencyAndDate,
    warningCode: "MISSING_ADJUSTMENT_FX_RATE",
    signedAmount: getAdjustmentSignedAmount
  });

  const dividendSummary = buildDividendSummary({
    transactions: dividendTransactions,
    currency,
    ratesByCurrencyAndDate
  });
  addWarnings(warnings, dividendSummary.warnings);

  const fullPeriodAvailable = (usesSyntheticStartValue || startSnapshot?.snapshotDate === previousDay)
    && endSnapshot?.snapshotDate === valuationEnd;
  const bridge = calculateMonthlyBridge({
    fullPeriodAvailable,
    startValue: startSnapshot?.marketValue ?? (syntheticStartValue?.amount ? formatDecimal(syntheticStartValue.amount) : null),
    endValue: endSnapshot?.marketValue ?? null,
    netPrincipalFlow: netPrincipalFlow.amount === null ? null : formatDecimal(netPrincipalFlow.amount),
    cashAdjustmentImpact: cashAdjustmentImpact.amount === null ? null : formatDecimal(cashAdjustmentImpact.amount)
  });
  const netPrincipalFlowAmount = netPrincipalFlow.amount === null ? null : formatDecimal(netPrincipalFlow.amount);
  const cashAdjustmentImpactAmount = cashAdjustmentImpact.amount === null ? null : formatDecimal(cashAdjustmentImpact.amount);

  return {
    month,
    currency,
    monthStart,
    monthEnd,
    startSnapshotDate: startSnapshot?.snapshotDate ?? null,
    endSnapshotDate: endSnapshot?.snapshotDate ?? null,
    requestedStartSnapshotDate: previousDay,
    requestedEndSnapshotDate: valuationEnd,
    fullPeriodAvailable,
    startValue: bridge.startValue,
    endValue: bridge.endValue,
    assetChange: bridge.assetChange,
    netPrincipalFlow: netPrincipalFlowAmount,
    cashAdjustmentImpact: cashAdjustmentImpactAmount,
    valuationMovement: bridge.valuationMovement,
    bridgeLines: buildBridgeLines(bridge),
    dividendSummary: dividendSummary.summary,
    dividendTransactions: dividendTransactions.sort(compareTransactionsDesc),
    cashAdjustments: buildCashAdjustmentSummaries({
      transactions: adjustmentTransactions,
      currency,
      ratesByCurrencyAndDate
    }),
    principalTransactions: bridgePrincipalTransactions.sort(compareTransactionsDesc),
    accountChanges: buildAccountChanges({
      fullPeriodAvailable,
      startSnapshot,
      endSnapshot,
      reportingCurrency: currency,
      syntheticStartValuesByAccount: usesSyntheticStartValue ? syntheticStartValue.amountsByAccount : undefined,
      netPrincipalFlowsByAccount: netPrincipalFlowsByAccount.amountsByAccount,
      cashAdjustmentImpactsByAccount: cashAdjustmentImpactsByAccount.amountsByAccount,
      totalValuationMovement: bridge.valuationMovement
    }),
    tradeActivity: buildTradeActivity(transactions),
    snapshotWarnings: collectSnapshotWarnings(startSnapshot, endSnapshot),
    warnings: [...warnings.values()]
  };
}

// Current-month reports stop at the last completed global business day.
export function getMonthlyValuationEnd(month: string, now: Date | string = new Date()): string {
  const businessDate = getAppBusinessDate(now);
  const completedDay = new Date(`${businessDate}T00:00:00.000Z`);
  completedDay.setUTCDate(completedDay.getUTCDate() - 1);
  const lastCompletedDate = completedDay.toISOString().slice(0, 10);
  return [getMonthBoundaries(month).monthEnd, lastCompletedDate].sort()[0];
}

export function requireMonthlySnapshotDate(
  snapshot: PortfolioSnapshotSummary | null, expectedDate: string
): PortfolioSnapshotSummary | null {
  return snapshot && snapshot.snapshotDate <= expectedDate ? snapshot : null;
}

export function calculateMonthlyBridge(input: {
  fullPeriodAvailable?: boolean;
  startValue: string | null;
  endValue: string | null;
  netPrincipalFlow: string | null;
  cashAdjustmentImpact: string | null;
}): {
  startValue: string | null;
  endValue: string | null;
  assetChange: string | null;
  netPrincipalFlow: string | null;
  cashAdjustmentImpact: string | null;
  valuationMovement: string | null;
} {
  const assetChange =
    input.fullPeriodAvailable !== false && input.startValue !== null && input.endValue !== null
      ? formatDecimal(new Decimal(input.endValue).minus(input.startValue))
      : null;
  const valuationMovement =
    assetChange !== null && input.netPrincipalFlow !== null && input.cashAdjustmentImpact !== null
      ? formatDecimal(new Decimal(assetChange).minus(input.netPrincipalFlow).minus(input.cashAdjustmentImpact))
      : null;

  return {
    startValue: input.startValue,
    endValue: input.endValue,
    assetChange,
    netPrincipalFlow: input.netPrincipalFlow,
    cashAdjustmentImpact: input.cashAdjustmentImpact,
    valuationMovement
  };
}

export function getMonthlySnapshotWindows(month: string): {
  startWindow: { from: string; to: string };
  endWindow: { from: string; to: string };
} {
  const { monthEnd, previousDay } = getMonthBoundaries(month);

  return {
    startWindow: { from: earliestDate, to: previousDay },
    endWindow: { from: earliestDate, to: monthEnd }
  };
}

function getMonthBoundaries(month: string): { monthStart: string; monthEnd: string; previousDay: string } {
  const [year, monthText] = month.split("-");
  const monthIndex = Number(monthText) - 1;
  const start = new Date(Date.UTC(Number(year), monthIndex, 1));
  const end = new Date(Date.UTC(Number(year), monthIndex + 1, 0));
  const previous = new Date(start);
  previous.setUTCDate(previous.getUTCDate() - 1);

  return {
    monthStart: formatIsoDate(start),
    monthEnd: formatIsoDate(end),
    previousDay: formatIsoDate(previous)
  };
}

function addSnapshotWarnings(
  warnings: Map<string, MonthlySummaryWarning>,
  startSnapshot: PortfolioSnapshotSummary | null,
  endSnapshot: PortfolioSnapshotSummary | null,
  hasSyntheticStartValue = false
): void {
  if (!startSnapshot && !hasSyntheticStartValue) {
    addWarning(warnings, {
      code: "MISSING_START_SNAPSHOT",
      date: null,
      currency: null,
      message: "缺少月初前的资产快照，无法完整计算资产变化。"
    });
  } else if (startSnapshot && startSnapshot.marketValue === null) {
    addWarning(warnings, {
      code: "START_VALUE_UNAVAILABLE",
      date: startSnapshot.snapshotDate,
      currency: startSnapshot.currency,
      message: "月初资产快照估值不可用，请先修复价格、汇率或成本数据。"
    });
  }

  if (!endSnapshot) {
    addWarning(warnings, {
      code: "MISSING_END_SNAPSHOT",
      date: null,
      currency: null,
      message: "缺少月末资产快照，无法完整计算资产变化。"
    });
  } else if (endSnapshot.marketValue === null) {
    addWarning(warnings, {
      code: "END_VALUE_UNAVAILABLE",
      date: endSnapshot.snapshotDate,
      currency: endSnapshot.currency,
      message: "月末资产快照估值不可用，请先修复价格、汇率或成本数据。"
    });
  }
}

function sumConvertedTransactions(input: {
  transactions: InvestmentTransaction[];
  currency: SnapshotDisplayCurrency;
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>;
  warningCode: MonthlySummaryWarningCode;
  signedAmount: (transaction: InvestmentTransaction) => Decimal;
}): { amount: Decimal | null; warnings: MonthlySummaryWarning[] } {
  let total = new Decimal(0);
  const warnings = new Map<string, MonthlySummaryWarning>();

  for (const transaction of input.transactions) {
    const conversion = convertMoney({
      amount: input.signedAmount(transaction),
      fromCurrency: transaction.currency,
      toCurrency: input.currency,
      date: transaction.tradeDate,
      ratesByCurrencyAndDate: input.ratesByCurrencyAndDate,
      warningCode: input.warningCode
    });
    addWarnings(warnings, conversion.warnings);

    if (conversion.amount === null) {
      continue;
    }

    total = total.plus(conversion.amount);
  }

  return {
    amount: warnings.size > 0 ? null : total,
    warnings: [...warnings.values()]
  };
}

function sumConvertedTransactionsByAccount(input: {
  transactions: InvestmentTransaction[];
  currency: SnapshotDisplayCurrency;
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>;
  warningCode: MonthlySummaryWarningCode;
  signedAmount: (transaction: InvestmentTransaction) => Decimal;
}): AccountFlowConversionResult {
  const totalsByAccount = new Map<string, Decimal>();
  const warningsByAccount = new Map<string, Map<string, MonthlySummaryWarning>>();
  const warnings = new Map<string, MonthlySummaryWarning>();

  for (const transaction of input.transactions) {
    if (!totalsByAccount.has(transaction.accountId)) {
      totalsByAccount.set(transaction.accountId, new Decimal(0));
    }

    const conversion = convertMoney({
      amount: input.signedAmount(transaction),
      fromCurrency: transaction.currency,
      toCurrency: input.currency,
      date: transaction.tradeDate,
      ratesByCurrencyAndDate: input.ratesByCurrencyAndDate,
      warningCode: input.warningCode
    });

    if (conversion.amount !== null) {
      totalsByAccount.set(transaction.accountId, (totalsByAccount.get(transaction.accountId) ?? new Decimal(0)).plus(conversion.amount));
    }

    if (conversion.warnings.length > 0) {
      const accountWarnings = warningsByAccount.get(transaction.accountId) ?? new Map<string, MonthlySummaryWarning>();
      addWarnings(accountWarnings, conversion.warnings);
      addWarnings(warnings, conversion.warnings);
      warningsByAccount.set(transaction.accountId, accountWarnings);
    }
  }

  const amountsByAccount = new Map<string, Decimal | null>();
  for (const [accountId, total] of totalsByAccount) {
    amountsByAccount.set(accountId, warningsByAccount.has(accountId) ? null : total);
  }

  return { amountsByAccount, warnings: [...warnings.values()] };
}

export function calculateSyntheticStartBaseline(input: {
  transactions: InvestmentTransaction[];
  currency: SnapshotDisplayCurrency;
  prices: PriceRecord[];
  fxRates: ExchangeRateRecord[];
}): SyntheticStartBaselineResult {
  let total = new Decimal(0);
  const totalsByAccount = new Map<string, Decimal>();
  const warnings = new Map<string, MonthlySummaryWarning>();
  const warningsByAccount = new Map<string, Map<string, MonthlySummaryWarning>>();

  for (const transaction of input.transactions) {
    if (!totalsByAccount.has(transaction.accountId)) {
      totalsByAccount.set(transaction.accountId, new Decimal(0));
    }

    const nativeAmount = getOpeningMarketAmount(transaction, input.prices);
    const transactionWarnings: MonthlySummaryWarning[] = [];

    if (nativeAmount === null) {
      transactionWarnings.push(toOpeningPriceWarning(transaction));
    } else {
      const conversion = convertMoneyUsingValuationRates({
        amount: nativeAmount,
        fromCurrency: transaction.currency,
        toCurrency: input.currency,
        date: transaction.tradeDate,
        fxRates: input.fxRates,
        warningCode: "MISSING_PRINCIPAL_FX_RATE"
      });
      transactionWarnings.push(...conversion.warnings);

      if (conversion.amount !== null) {
        total = total.plus(conversion.amount);
        totalsByAccount.set(transaction.accountId, (totalsByAccount.get(transaction.accountId) ?? new Decimal(0)).plus(conversion.amount));
      }
    }

    if (transactionWarnings.length > 0) {
      const accountWarnings = warningsByAccount.get(transaction.accountId) ?? new Map<string, MonthlySummaryWarning>();
      addWarnings(accountWarnings, transactionWarnings);
      addWarnings(warnings, transactionWarnings);
      warningsByAccount.set(transaction.accountId, accountWarnings);
    }
  }

  const amountsByAccount = new Map<string, Decimal | null>();
  for (const [accountId, amount] of totalsByAccount) {
    amountsByAccount.set(accountId, warningsByAccount.has(accountId) ? null : amount);
  }

  return {
    amount: warnings.size > 0 ? null : total,
    amountsByAccount,
    warnings: [...warnings.values()]
  };
}

function buildDividendSummary(input: {
  transactions: InvestmentTransaction[];
  currency: SnapshotDisplayCurrency;
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>;
}): { summary: MonthlyDividendSummary; warnings: MonthlySummaryWarning[] } {
  const warnings = new Map<string, MonthlySummaryWarning>();
  const instrumentSummaries = new Map<string, MonthlyDividendInstrumentSummary>();
  let grossTotal = new Decimal(0);
  let taxTotal = new Decimal(0);
  let netTotal = new Decimal(0);

  for (const transaction of input.transactions) {
    const gross = new Decimal(transaction.grossAmount ?? "0");
    const tax = new Decimal(transaction.tax ?? "0");
    const net = gross.minus(tax);
    const grossConversion = convertMoney({
      amount: gross,
      fromCurrency: transaction.currency,
      toCurrency: input.currency,
      date: transaction.tradeDate,
      ratesByCurrencyAndDate: input.ratesByCurrencyAndDate,
      warningCode: "MISSING_DIVIDEND_FX_RATE"
    });
    const taxConversion = convertMoney({
      amount: tax,
      fromCurrency: transaction.currency,
      toCurrency: input.currency,
      date: transaction.tradeDate,
      ratesByCurrencyAndDate: input.ratesByCurrencyAndDate,
      warningCode: "MISSING_DIVIDEND_FX_RATE"
    });
    const netConversion = convertMoney({
      amount: net,
      fromCurrency: transaction.currency,
      toCurrency: input.currency,
      date: transaction.tradeDate,
      ratesByCurrencyAndDate: input.ratesByCurrencyAndDate,
      warningCode: "MISSING_DIVIDEND_FX_RATE"
    });
    addWarnings(warnings, [...grossConversion.warnings, ...taxConversion.warnings, ...netConversion.warnings]);

    if (grossConversion.amount !== null) {
      grossTotal = grossTotal.plus(grossConversion.amount);
    }
    if (taxConversion.amount !== null) {
      taxTotal = taxTotal.plus(taxConversion.amount);
    }
    if (netConversion.amount !== null) {
      netTotal = netTotal.plus(netConversion.amount);
    }

    const existing = instrumentSummaries.get(transaction.instrumentId) ?? {
      instrumentId: transaction.instrumentId,
      instrumentSymbol: transaction.instrumentSymbol ?? null,
      instrumentName: transaction.instrumentName ?? null,
      instrumentShortName: transaction.instrumentShortName ?? null,
      currency: transaction.currency,
      grossAmount: "0.000000",
      taxAmount: "0.000000",
      netAmount: "0.000000",
      transactionCount: 0
    };
    existing.grossAmount = formatDecimal(new Decimal(existing.grossAmount).plus(gross));
    existing.taxAmount = formatDecimal(new Decimal(existing.taxAmount).plus(tax));
    existing.netAmount = formatDecimal(new Decimal(existing.netAmount).plus(net));
    existing.transactionCount += 1;
    instrumentSummaries.set(transaction.instrumentId, existing);
  }

  const hasWarnings = warnings.size > 0;
  return {
    summary: {
      grossAmount: hasWarnings ? null : formatDecimal(grossTotal),
      taxAmount: hasWarnings ? null : formatDecimal(taxTotal),
      netAmount: hasWarnings ? null : formatDecimal(netTotal),
      transactionCount: input.transactions.length,
      latestDividendDate: input.transactions.map((transaction) => transaction.tradeDate).sort().at(-1) ?? null,
      instruments: [...instrumentSummaries.values()].sort((left, right) =>
        new Decimal(right.netAmount).comparedTo(left.netAmount) ||
        (left.instrumentShortName ?? left.instrumentName ?? left.instrumentId).localeCompare(
          right.instrumentShortName ?? right.instrumentName ?? right.instrumentId,
          "zh-CN"
        )
      )
    },
    warnings: [...warnings.values()]
  };
}

function buildCashAdjustmentSummaries(input: {
  transactions: InvestmentTransaction[];
  currency: SnapshotDisplayCurrency;
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>;
}): MonthlyCashAdjustmentSummary[] {
  return input.transactions
    .map((transaction): TransactionAmountConversionResult => {
      const conversion = convertMoney({
        amount: getAdjustmentSignedAmount(transaction),
        fromCurrency: transaction.currency,
        toCurrency: input.currency,
        date: transaction.tradeDate,
        ratesByCurrencyAndDate: input.ratesByCurrencyAndDate,
        warningCode: "MISSING_ADJUSTMENT_FX_RATE"
      });

      return { transaction, amount: conversion.amount, warnings: conversion.warnings };
    })
    .sort((left, right) => compareTransactionsDesc(left.transaction, right.transaction))
    .map((item) => ({ transaction: item.transaction, signedAmount: item.amount === null ? null : formatDecimal(item.amount) }));
}

export function buildAccountChanges(input: {
  fullPeriodAvailable?: boolean;
  startSnapshot: PortfolioSnapshotSummary | null;
  endSnapshot: PortfolioSnapshotSummary | null;
  reportingCurrency?: SnapshotDisplayCurrency;
  syntheticStartValuesByAccount?: Map<string, Decimal | null>;
  netPrincipalFlowsByAccount?: Map<string, Decimal | null>;
  cashAdjustmentImpactsByAccount?: Map<string, Decimal | null>;
  totalValuationMovement?: string | null;
}): MonthlyAccountChangeSummary[] {
  const {
    startSnapshot,
    endSnapshot,
    reportingCurrency = endSnapshot?.currency ?? startSnapshot?.currency ?? "USD",
    syntheticStartValuesByAccount = new Map<string, Decimal | null>(),
    netPrincipalFlowsByAccount = new Map<string, Decimal | null>(),
    cashAdjustmentImpactsByAccount = new Map<string, Decimal | null>(),
    totalValuationMovement = null
  } = input;

  if (
    !startSnapshot &&
    !endSnapshot &&
    syntheticStartValuesByAccount.size === 0 &&
    netPrincipalFlowsByAccount.size === 0 &&
    cashAdjustmentImpactsByAccount.size === 0
  ) {
    return [];
  }

  const startAccounts = new Map((startSnapshot?.accounts ?? []).map((account) => [account.accountId, account]));
  const endAccounts = new Map((endSnapshot?.accounts ?? []).map((account) => [account.accountId, account]));
  const accountIds = uniqueValues([
    ...startAccounts.keys(),
    ...endAccounts.keys(),
    ...syntheticStartValuesByAccount.keys(),
    ...netPrincipalFlowsByAccount.keys(),
    ...cashAdjustmentImpactsByAccount.keys()
  ]);

  const accountChanges = accountIds.map((accountId) => {
    const startAccount = startAccounts.get(accountId) ?? null;
    const endAccount = endAccounts.get(accountId) ?? null;
    const syntheticStartValue = formatKnownAccountAmount(syntheticStartValuesByAccount, accountId);
    const startValue = startAccount ? startAccount.marketValue
      : syntheticStartValue !== undefined ? syntheticStartValue
      : (startSnapshot ? startSnapshot.marketValue !== null : syntheticStartValuesByAccount.size > 0) ? "0.000000" : null;
    const endValue = endAccount ? endAccount.marketValue
      : !endSnapshot || endSnapshot.marketValue === null ? null : "0.000000";
    const hasUnavailableValue = startValue === null || endValue === null;
    const assetChange = hasUnavailableValue || input.fullPeriodAvailable === false ? null : formatDecimal(new Decimal(endValue).minus(startValue));
    const netPrincipalFlow = formatOptionalAccountFlow(netPrincipalFlowsByAccount, accountId);
    const cashAdjustmentImpact = formatOptionalAccountFlow(cashAdjustmentImpactsByAccount, accountId);
    const valuationMovement =
      assetChange !== null && netPrincipalFlow !== null && cashAdjustmentImpact !== null
        ? formatDecimal(new Decimal(assetChange).minus(netPrincipalFlow).minus(cashAdjustmentImpact))
        : null;
    const startDecimal = startValue === null ? null : new Decimal(startValue);
    const changePct =
      assetChange === null || startDecimal === null || startDecimal.isZero()
        ? null
        : formatDecimal(new Decimal(assetChange).dividedBy(startDecimal).times(100));

    return {
      accountId,
      accountName: endAccount?.accountName ?? startAccount?.accountName ?? accountId,
      currency: endAccount?.currency ?? startAccount?.currency ?? reportingCurrency,
      startValue: hasUnavailableValue ? null : startValue,
      endValue: hasUnavailableValue ? null : endValue,
      assetChange,
      netPrincipalFlow,
      cashAdjustmentImpact,
      valuationMovement,
      valuationContributionPct: null,
      changeAmount: assetChange,
      changePct,
      warnings: uniqueSnapshotWarnings([...(startAccount?.warnings ?? []), ...(endAccount?.warnings ?? [])])
    };
  });
  const valuationContributionDenominator = calculateValuationContributionDenominator(accountChanges, totalValuationMovement);

  return accountChanges
    .map((account) => ({
      ...account,
      valuationContributionPct: calculateValuationContributionPct(account.valuationMovement, valuationContributionDenominator)
    }))
    .sort(compareAccountChanges);
}

function formatOptionalAccountFlow(amountsByAccount: Map<string, Decimal | null>, accountId: string): string | null {
  if (!amountsByAccount.has(accountId)) {
    return "0.000000";
  }

  const amount = amountsByAccount.get(accountId);
  return amount === null || amount === undefined ? null : formatDecimal(amount);
}

function formatKnownAccountAmount(amountsByAccount: Map<string, Decimal | null>, accountId: string): string | null | undefined {
  if (!amountsByAccount.has(accountId)) {
    return undefined;
  }

  const amount = amountsByAccount.get(accountId);
  return amount === null || amount === undefined ? null : formatDecimal(amount);
}

function calculateValuationContributionDenominator(
  accountChanges: MonthlyAccountChangeSummary[],
  totalValuationMovement: string | null
): Decimal | null {
  if (totalValuationMovement === null) {
    return null;
  }

  const denominator = accountChanges.reduce(
    (total, account) => account.valuationMovement === null ? total : total.plus(new Decimal(account.valuationMovement).abs()),
    new Decimal(0)
  );

  if (denominator.isZero()) {
    return null;
  }

  return denominator;
}

function calculateValuationContributionPct(valuationMovement: string | null, denominator: Decimal | null): string | null {
  if (valuationMovement === null || denominator === null) {
    return null;
  }

  return formatDecimal(new Decimal(valuationMovement).dividedBy(denominator).times(100));
}

export function buildTradeActivity(transactions: InvestmentTransaction[]): MonthlyTradeActivitySummary[] {
  const linkedCashLegs = new Map(
    transactions
      .filter((transaction) => transaction.transactionSource === "generated_cash_leg" && transaction.linkedTransactionId)
      .map((transaction) => [transaction.linkedTransactionId as string, transaction])
  );

  return transactions
    .filter((transaction) => transaction.transactionSource === "manual")
    .filter((transaction) => transaction.transactionType === "buy" || transaction.transactionType === "sell")
    .sort(compareTransactionsDesc)
    .map((transaction) => ({
      transaction,
      linkedCashLeg: linkedCashLegs.get(transaction.id) ?? null
    }));
}

export function collectSnapshotWarnings(
  startSnapshot: PortfolioSnapshotSummary | null,
  endSnapshot: PortfolioSnapshotSummary | null
): SnapshotWarning[] {
  return uniqueSnapshotWarnings([
    ...(startSnapshot?.warnings ?? []),
    ...(endSnapshot?.warnings ?? []),
    ...collectAccountSnapshotWarnings(startSnapshot?.accounts ?? []),
    ...collectAccountSnapshotWarnings(endSnapshot?.accounts ?? [])
  ]);
}

function convertMoney(input: {
  amount: Decimal;
  fromCurrency: CurrencyCode;
  toCurrency: SnapshotDisplayCurrency;
  date: string;
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>;
  warningCode: MonthlySummaryWarningCode;
}): MoneyConversionResult {
  if (input.fromCurrency === input.toCurrency) {
    return { amount: input.amount, warnings: [] };
  }

  const sourceRate = getExactUsdRate(input.fromCurrency, input.date, input.ratesByCurrencyAndDate);
  const targetRate = getExactUsdRate(input.toCurrency, input.date, input.ratesByCurrencyAndDate);
  const warnings: MonthlySummaryWarning[] = [];

  if (sourceRate === null) {
    warnings.push(toFxWarning(input.warningCode, input.date, input.fromCurrency));
  }
  if (targetRate === null) {
    warnings.push(toFxWarning(input.warningCode, input.date, input.toCurrency));
  }
  if (sourceRate === null || targetRate === null) {
    return { amount: null, warnings };
  }

  return {
    amount: input.amount.times(sourceRate).dividedBy(targetRate),
    warnings: []
  };
}

function convertMoneyUsingValuationRates(input: {
  amount: Decimal;
  fromCurrency: CurrencyCode;
  toCurrency: SnapshotDisplayCurrency;
  date: string;
  fxRates: ExchangeRateRecord[];
  warningCode: MonthlySummaryWarningCode;
}): MoneyConversionResult {
  if (input.fromCurrency === input.toCurrency) {
    return { amount: input.amount, warnings: [] };
  }

  const sourceRate = selectLatestUsdRate(input.fromCurrency, input.date, input.fxRates);
  const targetRate = selectLatestUsdRate(input.toCurrency, input.date, input.fxRates);
  const warnings: MonthlySummaryWarning[] = [];

  if (sourceRate === null) {
    warnings.push(toFxWarning(input.warningCode, input.date, input.fromCurrency));
  }
  if (targetRate === null) {
    warnings.push(toFxWarning(input.warningCode, input.date, input.toCurrency));
  }
  if (sourceRate === null || targetRate === null) {
    return { amount: null, warnings };
  }

  return {
    amount: input.amount.times(sourceRate).dividedBy(targetRate),
    warnings: []
  };
}

function getExactUsdRate(
  currency: CurrencyCode | SnapshotDisplayCurrency,
  date: string,
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>
): Decimal | null {
  if (currency === "USD") {
    return new Decimal(1);
  }

  const rate = ratesByCurrencyAndDate.get(fxRateKey(currency, date));
  return rate ? new Decimal(rate.rate) : null;
}

function selectLatestUsdRate(
  currency: CurrencyCode | SnapshotDisplayCurrency,
  date: string,
  rates: ExchangeRateRecord[]
): Decimal | null {
  if (currency === "USD") {
    return new Decimal(1);
  }

  const selected = rates
    .filter((rate) => rate.fromCurrency === currency && rate.toCurrency === "USD" && rate.rateType === "valuation" && rate.rateDate <= date)
    .sort((left, right) => right.rateDate.localeCompare(left.rateDate))[0];

  return selected ? new Decimal(selected.rate) : null;
}

function getOpeningMarketAmount(transaction: InvestmentTransaction, prices: PriceRecord[]): Decimal | null {
  if (transaction.transactionType === "opening_balance") {
    return new Decimal(transaction.grossAmount ?? "0");
  }

  if (transaction.transactionType !== "opening_position") {
    return null;
  }

  const price = selectOpeningPrice(transaction, prices);
  if (!price) {
    return null;
  }

  return new Decimal(transaction.quantity ?? "0").times(price.closePrice);
}

function selectOpeningPrice(transaction: InvestmentTransaction, prices: PriceRecord[]): PriceRecord | null {
  return prices
    .filter((price) =>
      price.instrumentId === transaction.instrumentId &&
      price.currency === transaction.currency &&
      price.priceDate <= transaction.tradeDate
    )
    .sort((left, right) => right.priceDate.localeCompare(left.priceDate))[0] ?? null;
}

function getPrincipalSignedAmount(transaction: InvestmentTransaction): Decimal {
  const amount = new Decimal(transaction.grossAmount ?? "0");
  return transaction.transactionType === "withdrawal" ? amount.negated() : amount;
}

function isOpeningPrincipalTransaction(transaction: InvestmentTransaction): boolean {
  return transaction.transactionType === "opening_position" || transaction.transactionType === "opening_balance";
}

function getAdjustmentSignedAmount(transaction: InvestmentTransaction): Decimal {
  const amount = new Decimal(transaction.grossAmount ?? "0");
  return transaction.adjustmentDirection === "decrease" ? amount.negated() : amount;
}

function getRequiredFxDates(transactions: InvestmentTransaction[]): string[] {
  return uniqueValues(transactions.map((transaction) => transaction.tradeDate));
}

function getRequiredFxCurrencies(
  transactions: InvestmentTransaction[],
  displayCurrency: SnapshotDisplayCurrency
): CurrencyCode[] {
  const currencies = new Set<CurrencyCode>();

  for (const transaction of transactions) {
    if (transaction.currency !== displayCurrency && transaction.currency !== "USD") {
      currencies.add(transaction.currency);
    }
    if (transaction.currency !== displayCurrency && displayCurrency !== "USD") {
      currencies.add(displayCurrency);
    }
  }

  return [...currencies];
}

function getRequiredOpeningValuationCurrencies(
  transactions: InvestmentTransaction[],
  displayCurrency: SnapshotDisplayCurrency
): CurrencyCode[] {
  const currencies = new Set<CurrencyCode>();

  for (const transaction of transactions) {
    currencies.add(transaction.currency);
    currencies.add(displayCurrency);
  }

  currencies.delete("USD");
  return [...currencies];
}

function buildBridgeLines(input: {
  startValue: string | null;
  endValue: string | null;
  assetChange: string | null;
  netPrincipalFlow: string | null;
  cashAdjustmentImpact: string | null;
  valuationMovement: string | null;
}): MonthlyBridgeLine[] {
  return [
    { key: "start_value", label: "月初资产", amount: input.startValue },
    { key: "end_value", label: "月末资产", amount: input.endValue },
    { key: "asset_change", label: "资产变化", amount: input.assetChange },
    { key: "net_principal_flow", label: "净投入", amount: input.netPrincipalFlow },
    { key: "cash_adjustment", label: "现金校准", amount: input.cashAdjustmentImpact },
    { key: "valuation_movement", label: "估值变动", amount: input.valuationMovement }
  ];
}

function toFxWarning(
  code: MonthlySummaryWarningCode,
  date: string,
  currency: CurrencyCode | SnapshotDisplayCurrency
): MonthlySummaryWarning {
  return {
    code,
    date,
    currency,
    message: `${date} 缺少 ${currency} 的估值汇率，相关月度金额无法换算。`
  };
}

function toOpeningPriceWarning(transaction: InvestmentTransaction): MonthlySummaryWarning {
  const label = transaction.instrumentSymbol ?? transaction.instrumentShortName ?? transaction.instrumentName ?? transaction.instrumentId;

  return {
    code: "MISSING_OPENING_PRICE",
    instrumentShortName: label,
    date: transaction.tradeDate,
    currency: transaction.currency,
    message: `${transaction.tradeDate} 缺少 ${label} (${transaction.currency}) 的期初估值价格，初始化月月初资产无法可靠计算。`
  };
}

function addWarning(warnings: Map<string, MonthlySummaryWarning>, warning: MonthlySummaryWarning): void {
  warnings.set(`${warning.code}:${warning.date ?? ""}:${warning.currency ?? ""}`, warning);
}

function addWarnings(
  warnings: Map<string, MonthlySummaryWarning>,
  nextWarnings: MonthlySummaryWarning[]
): void {
  for (const warning of nextWarnings) {
    addWarning(warnings, warning);
  }
}

function compareTransactionsDesc(left: InvestmentTransaction, right: InvestmentTransaction): number {
  return (
    right.tradeDate.localeCompare(left.tradeDate) ||
    right.createdAt.localeCompare(left.createdAt) ||
    right.id.localeCompare(left.id)
  );
}

function compareAccountChanges(left: MonthlyAccountChangeSummary, right: MonthlyAccountChangeSummary): number {
  const leftBasis = left.valuationMovement ?? left.changeAmount;
  const rightBasis = right.valuationMovement ?? right.changeAmount;
  const leftAmount = leftBasis === null ? null : new Decimal(leftBasis).abs();
  const rightAmount = rightBasis === null ? null : new Decimal(rightBasis).abs();

  if (leftAmount !== null && rightAmount !== null && !leftAmount.equals(rightAmount)) {
    return rightAmount.comparedTo(leftAmount);
  }

  if (leftAmount !== null && rightAmount === null) {
    return -1;
  }

  if (leftAmount === null && rightAmount !== null) {
    return 1;
  }

  return left.accountName.localeCompare(right.accountName, "zh-CN") || left.accountId.localeCompare(right.accountId);
}

function collectAccountSnapshotWarnings(accounts: PortfolioAccountSnapshotSummary[]): SnapshotWarning[] {
  return accounts.flatMap((account) => account.warnings);
}

function uniqueSnapshotWarnings(warnings: SnapshotWarning[]): SnapshotWarning[] {
  const uniqueWarnings = new Map<string, SnapshotWarning>();

  for (const warning of warnings) {
    uniqueWarnings.set(
      [
        warning.code,
        warning.accountId,
        warning.instrumentId,
        warning.currency,
        warning.priceDate ?? "", warning.snapshotDate ?? "", warning.sessionDate ?? ""
      ].join(":"),
      warning
    );
  }

  return [...uniqueWarnings.values()];
}

function fxRateKey(currency: CurrencyCode | SnapshotDisplayCurrency, date: string): string {
  return `${currency}:${date}`;
}

function formatIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function formatDecimal(value: Decimal): string {
  return value.toDecimalPlaces(6, Decimal.ROUND_HALF_UP).toFixed(6);
}

function uniqueValues<T>(values: T[]): T[] {
  return [...new Set(values)];
}
