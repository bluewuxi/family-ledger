import Decimal from "decimal.js";
import type { CurrencyCode, ExchangeRateRecord, InvestmentTransaction, PortfolioPrincipalPoint, PortfolioTrendWarning, SnapshotDisplayCurrency } from "@family-ledger/shared";

export interface PrincipalEvent {
  date: string;
  currency: CurrencyCode;
  amount: Decimal;
}

interface ConvertedPrincipalEvent {
  date: string;
  amount: Decimal;
}

interface PrincipalCalculation {
  inceptionDate: string | null;
  currentTotalInvestment: string | null;
  principalPoints: PortfolioPrincipalPoint[];
  warnings: PortfolioTrendWarning[];
}

interface PrincipalInput {
  events: PrincipalEvent[];
  exactFxRates: ExchangeRateRecord[];
  currency: SnapshotDisplayCurrency;
  rangeStart: string;
  rangeEnd: string;
  inceptionDate: string | null;
}

export function calculatePrincipalPoints(input: PrincipalInput): PrincipalCalculation {
  return preparePrincipal(input).principal;
}

export function preparePrincipal(input: PrincipalInput) {
  const ratesByCurrencyAndDate = new Map(input.exactFxRates.map((rate) => [fxRateKey(rate.fromCurrency, rate.rateDate), rate]));
  const convertedEvents: ConvertedPrincipalEvent[] = [];
  const warnings = new Map<string, PortfolioTrendWarning>();
  let firstMissingDate: string | null = null;

  for (const event of input.events) {
    const conversion = convertPrincipalEventAmount(event, input.currency, ratesByCurrencyAndDate);

    for (const warning of conversion.warnings) {
      warnings.set(`${warning.code}:${warning.transactionDate}:${warning.currency}`, warning);
    }

    if (conversion.amount !== null) {
      convertedEvents.push({ date: event.date, amount: conversion.amount });
    } else if (firstMissingDate === null || event.date < firstMissingDate) {
      firstMissingDate = event.date;
    }
  }

  // A missing conversion invalidates the full series but leaves earlier closes usable.
  const totals = new Map<string, string>();
  function totalAtClose(date: string): string | null {
    if (firstMissingDate !== null && date >= firstMissingDate) return null;
    const cached = totals.get(date);
    if (cached !== undefined) return cached;
    // Keep the original Decimal addition order even for descending account history.
    const total = formatDecimal(sumPrincipalAsOf(convertedEvents, date));
    totals.set(date, total);
    return total;
  }

  const seriesTotal = (date: string) => warnings.size > 0 ? null : totalAtClose(date);
  const principalDates = buildPrincipalPointDates(input.events, input.rangeStart, input.rangeEnd);
  const principal: PrincipalCalculation = {
    inceptionDate: input.inceptionDate,
    currentTotalInvestment: seriesTotal(input.rangeEnd),
    principalPoints: principalDates.map(date => ({ date, totalInvestment: seriesTotal(date) })),
    warnings: [...warnings.values()]
  };
  return { principal, totalAtClose };
}

export function toPrincipalEvent(transaction: InvestmentTransaction): PrincipalEvent {
  const direction = transaction.transactionType === "withdrawal" ? -1 : 1;
  return {
    date: transaction.tradeDate,
    currency: transaction.currency,
    amount: new Decimal(transaction.grossAmount ?? "0").times(direction)
  };
}

function convertPrincipalEventAmount(
  event: PrincipalEvent,
  displayCurrency: SnapshotDisplayCurrency,
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>
): { amount: Decimal | null; warnings: PortfolioTrendWarning[] } {
  if (event.currency === displayCurrency) {
    return { amount: event.amount, warnings: [] };
  }

  const warnings: PortfolioTrendWarning[] = [];
  const sourceRate = getExactUsdRate(event.currency, event.date, ratesByCurrencyAndDate);
  const displayRate = getExactUsdRate(displayCurrency, event.date, ratesByCurrencyAndDate);

  if (sourceRate === null) {
    warnings.push({ code: "MISSING_PRINCIPAL_FX_RATE", transactionDate: event.date, currency: event.currency });
  }

  if (displayRate === null) {
    warnings.push({ code: "MISSING_PRINCIPAL_FX_RATE", transactionDate: event.date, currency: displayCurrency });
  }

  if (warnings.length > 0 || sourceRate === null || displayRate === null) {
    return { amount: null, warnings };
  }

  const amountUsd = event.amount.times(sourceRate);
  return { amount: amountUsd.dividedBy(displayRate), warnings: [] };
}

function getExactUsdRate(
  currency: CurrencyCode,
  rateDate: string,
  ratesByCurrencyAndDate: Map<string, ExchangeRateRecord>
): Decimal | null {
  if (currency === "USD") {
    return new Decimal(1);
  }

  const rate = ratesByCurrencyAndDate.get(fxRateKey(currency, rateDate));
  return rate ? new Decimal(rate.rate) : null;
}

export function getRequiredPrincipalFxCurrencies(
  events: PrincipalEvent[],
  displayCurrency: SnapshotDisplayCurrency
): CurrencyCode[] {
  const currencies = new Set<CurrencyCode>();

  for (const event of events) {
    if (event.currency !== displayCurrency && event.currency !== "USD") {
      currencies.add(event.currency);
    }
    if (event.currency !== displayCurrency && displayCurrency !== "USD") {
      currencies.add(displayCurrency);
    }
  }

  return [...currencies];
}

function buildPrincipalPointDates(events: PrincipalEvent[], rangeStart: string, rangeEnd: string): string[] {
  return uniqueValues([
    rangeStart,
    ...events
      .map((event) => event.date)
      .filter((date) => date >= rangeStart && date <= rangeEnd),
    rangeEnd
  ]).sort();
}

function sumPrincipalAsOf(events: ConvertedPrincipalEvent[], date: string): Decimal {
  return events.reduce(
    (sum, event) => event.date <= date ? sum.plus(event.amount) : sum,
    new Decimal(0)
  );
}

function formatDecimal(value: Decimal): string {
  return value.toFixed(6);
}

function fxRateKey(currency: CurrencyCode, rateDate: string): string {
  return `${currency}:${rateDate}`;
}

function uniqueValues<T>(values: T[]): T[] { return [...new Set(values)]; }

// Cancel internal transfers only after selecting the authorized reporting accounts.
export function principalRows(rows: InvestmentTransaction[], aggregate = true) {
  const flows = rows.filter(t => t.transactionSource !== "generated_cash_leg" &&
    ["opening_position", "opening_balance", "deposit", "withdrawal"].includes(t.transactionType));
  if (!aggregate) return flows;
  const credits = new Set(flows.filter(t => t.movementRole === "credit").map(t => t.movementId));
  const internal = new Set(flows.filter(t => t.movementRole === "debit" && credits.has(t.movementId)).map(t => t.movementId));
  return flows.filter(t => !t.movementId || !internal.has(t.movementId));
}
