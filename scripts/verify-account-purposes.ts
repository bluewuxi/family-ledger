import { principalRows } from "../apps/api/src/services/principalService";
import { calculateInvestmentPerformance } from "../apps/api/src/services/investmentPerformanceService";
import { parseMovement } from "../apps/api/src/services/cashMovementService";
import assert from "node:assert/strict";
import type { InvestmentAccount, InvestmentTransaction } from "@family-ledger/shared";
import { calculateHoldings, validateTransactionTimeline, type Instrument, type ExchangeRateRecord, ACCOUNT_PURPOSES, combineAccountValuations } from "@family-ledger/shared";
import { parseCreateAccountInput, parseUpdateAccountInput } from "../apps/api/src/services/accountService";
import { optionalAccountPurpose } from "../apps/api/src/services/accountPurpose";
import { selectInvestmentLedger } from "../apps/api/src/services/dashboardService";

assert.deepEqual(ACCOUNT_PURPOSES, ["investment", "daily_expense", "education"]);
const createInput = { name: "账户", accountType: "bank", baseCurrency: "USD", marketRegion: "US" };
assert.equal(parseCreateAccountInput(createInput).purpose, "daily_expense");
assert.equal(parseCreateAccountInput({ ...createInput, accountType: "brokerage" }).purpose, "investment");
assert.throws(() => parseCreateAccountInput({ ...createInput, purpose: "investment" }));
assert.throws(() => parseCreateAccountInput({ ...createInput, accountType: "brokerage", purpose: "daily_expense" }));
assert.equal(parseUpdateAccountInput({ name: "新名称" }).purpose, undefined);
for (const purpose of ACCOUNT_PURPOSES) {
  assert.equal(parseCreateAccountInput({ ...createInput, accountType: "other", purpose }).purpose, purpose);
  assert.equal(parseUpdateAccountInput({ purpose }).purpose, purpose);
  assert.equal(optionalAccountPurpose(purpose), purpose);
}
for (const purpose of ["", "school", null, [], 1]) {
  assert.throws(() => parseCreateAccountInput({ ...createInput, purpose }));
  assert.throws(() => parseUpdateAccountInput({ purpose }));
}
const valuation = {
  accountId: "one", accountName: "One", marketValueUsd: "100.000001", costUsd: "120",
  unrealizedGainUsd: "-19.999999", dailyChangeUsd: "1", dailyChangePct: "999", warnings: []
};
const aggregate = (rows: Parameters<typeof combineAccountValuations>[1]) => combineAccountValuations("2026-01-01", rows, "1.6", "7");
assert.equal(aggregate([]).marketValueUsd, "0.000000");
assert.equal(aggregate([]).dailyChangePct, null);
assert.equal(aggregate([valuation]).dailyChangePct, "1.01010100");
assert.equal(aggregate([{ ...valuation, costUsd: null }]).costUsd, null);
assert.equal(aggregate([{ ...valuation, marketValueUsd: null }]).dailyChangeUsd, null);
assert.equal(aggregate([{ ...valuation, dailyChangeUsd: "100.000001" }]).dailyChangePct, null);
assert.equal(aggregate([valuation, valuation]).marketValueUsd, "200.000002");
const accounts = [account("invest", "investment"), account("daily", "daily_expense"), account("school", "education")];
const transactions = [transaction("invest"), transaction("daily"), transaction("school")];
assert.deepEqual(selectInvestmentLedger(accounts, transactions).transactions.map((item) => item.accountId), ["invest"]);
assert.deepEqual(
  selectInvestmentLedger(accounts.map((item) => item.id === "daily" ? { ...item, purpose: "investment" } : item), transactions)
    .transactions.map((item) => item.accountId),
  ["invest", "daily"]
);
const debit: InvestmentTransaction = { ...transaction("a"), transactionType: "withdrawal", transactionSource: "movement", movementId: "p", movementRole: "debit", grossAmount: "300", currency: "USD" };
const credit: InvestmentTransaction = { ...debit, accountId: "b", id: "credit", transactionType: "deposit", movementRole: "credit" };
assert.deepEqual(principalRows([debit, credit]), []);
assert.deepEqual(principalRows([credit]), [credit]);
for (const currency of ["NZD", "USD", "CNY"] as const) {
  const performance = calculateInvestmentPerformance({ totalAssets: "0", currency, transactions: [debit, credit], businessDate: "2026-02-01", exactFxRates: [] });
  assert.equal(performance.warnings.length, 0);
}
const syntheticAccounts: InvestmentAccount[] = [account("bank", "daily_expense"),
{ ...account("broker", "investment"), accountType: "brokerage", baseCurrency: "USD" }];
const instruments = ["NZD", "USD", "share"].map(id => ({
  id, name: id, assetType: id === "share" ? "stock" : "cash",
  currency: id === "NZD" ? "NZD" : "USD"
})) as Instrument[];
for (const cost of [0, 3]) {
  const rows: InvestmentTransaction[] = [];
  function add(day: string, accountId: string, instrumentId: string, transactionType: InvestmentTransaction["transactionType"],
    amount: string, extras: Partial<InvestmentTransaction> = {}) {
    const tradeDate = "2026-01-" + day;
    const id = "event" + rows.length;
    rows.push({
      ...transaction(accountId), id, tradeDate, instrumentId, transactionType, grossAmount: amount,
      currency: instrumentId === "NZD" ? "NZD" : "USD", createdAt: tradeDate + "T00:00:00Z", ...extras
    });
    return id;
  }
  const link = (movementId: string, movementRole: InvestmentTransaction["movementRole"]) => ({ movementId, movementRole, transactionSource: "movement" as const });
  add("01", "bank", "NZD", "opening_balance", "20000");
  add("02", "bank", "NZD", "withdrawal", "10000", link("exchange", "debit"));
  add("02", "bank", "USD", "deposit", "5850", link("exchange", "credit"));
  add("02", "bank", "NZD", "fee", "0", { ...link("exchange", "fee"), grossAmount: null, fee: "2" });
  add("03", "bank", "USD", "withdrawal", "5000", link("fund", "debit"));
  add("03", "broker", "USD", "deposit", "5000", link("fund", "credit"));
  for (const [day, type, value] of [["04", "buy", "4000"], ["05", "sell", "4500"]] as const) {
    const parent = add(day, "broker", "share", type, value, { quantity: "1", price: value, settlementCurrency: "USD", settlementAmount: value });
    add(day, "broker", "USD", type === "buy" ? "withdrawal" : "deposit", value, { linkedTransactionId: parent, transactionSource: "generated_cash_leg" });
  }
  add("06", "broker", "USD", "withdrawal", "2000", link("return", "debit"));
  add("06", "bank", "USD", "deposit", "2000", link("return", "credit"));
  if (cost) add("06", "broker", "USD", "fee", "0", { ...link("return", "fee"), grossAmount: null, fee: String(cost) });
  assert.deepEqual(validateTransactionTimeline({ before: [], after: rows, accounts: syntheticAccounts, instruments }), []);
  const holdings = calculateHoldings(rows, syntheticAccounts, instruments);
  assert.equal(holdings.find(h => h.instrumentId === "NZD")?.quantity, "9998");
  assert.equal(holdings.find(h => h.accountId === "bank" && h.instrumentId === "USD")?.quantity, "2850");
  const investment = selectInvestmentLedger(syntheticAccounts, rows);
  const assets = calculateHoldings(investment.transactions, investment.accounts, instruments);
  assert.equal(assets.length, 1);
  assert.equal(assets[0].quantity, String(3500 - cost));
  const result = calculateInvestmentPerformance({ totalAssets: assets[0].quantity, currency: "USD", businessDate: "2026-02-01", exactFxRates: [], transactions: investment.transactions });
  assert.equal(result.netInvestment, "3000.000000");
  assert.equal(result.investmentProfit, cost ? "497.00" : "500.00");
}
for (const [currency, rate, expected] of [["USD", "1", "300"], ["NZD", "0.5", "600"], ["CNY", "0.125", "2400"]] as const) {
  const exactFxRates = [{ fromCurrency: currency, toCurrency: "USD", rateDate: credit.tradeDate, rate }] as ExchangeRateRecord[];
  for (const side of [debit, credit]) {
    const input = { totalAssets: "0", currency, businessDate: "2026-02-01", transactions: [side], exactFxRates };
    assert.equal(calculateInvestmentPerformance(input).netInvestment, (side === debit ? "-" : "") + expected + ".000000");
    if (currency !== "USD") assert.equal(calculateInvestmentPerformance({ ...input, exactFxRates: [] }).netInvestment, null);
  }
}
const bankId = "00000000-0000-4000-8000-000000000001";
const exchange = {
  kind: "exchange", sourceAccountId: bankId, destinationAccountId: bankId, sourceCurrency: "NZD", destinationCurrency: "USD",
  amount: "10000", receipt: "5850", fee: "2", tradeDate: "2026-01-01"
};
assert.equal(parseMovement(exchange).rate, "0.585");
for (const patch of [{ amount: "0" }, { amount: "1.0000001" }, { receipt: "0" }, { kind: "transfer" }, { tradeDate: "2026-02-29" }, { destinationCurrency: "NZD" }])
  assert.throws(() => parseMovement({ ...exchange, ...patch }));
console.log("Account purpose verification: success");

function account(id: string, purpose: InvestmentAccount["purpose"]): InvestmentAccount {
  return {
    id, name: id, broker: null, accountType: "bank", purpose, baseCurrency: "NZD", marketRegion: "NZ",
    notes: null, tradingInfo: null, createdByUserId: null, updatedByUserId: null,
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z"
  };
}

function transaction(accountId: string): InvestmentTransaction {
  return {
    id: `${accountId}-transaction`, accountId, instrumentId: "cash", transactionType: "deposit",
    tradeDate: "2026-01-01", settlementDate: null, quantity: null, price: null, grossAmount: "100",
    fee: "0", tax: "0", currency: "NZD", adjustmentDirection: null, transactionSource: "manual",
    linkedTransactionId: null, settlementCurrency: null, settlementAmount: null, notes: null,
    createdByUserId: null, updatedByUserId: null, createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  };
}
