import Decimal from "decimal.js";
import {
  calculateHoldings, selectPreferredPriceRecord,
  type CurrencyCode, type CurrencyEffect, type CurrencyPoint, type CurrencyTrend,
  type ExchangeRateRecord, type HoldingSummary, type Instrument, type InvestmentAccount,
  type InvestmentTransaction, type PriceRecord, type SnapshotDisplayCurrency
} from "@family-ledger/shared";
import { listAccounts } from "../repositories/accountRepository";
import { listTransactions } from "../repositories/transactionRepository";
import { listInstruments } from "../repositories/instrumentRepository";
import { listCurrencyHistoryPrices } from "../repositories/priceRepository";
import { listHistoricalValuationRates } from "../repositories/fxRateRepository";
import { getSnapshotWriteRevision, listCurrencyAnchors, type CurrencyAnchor } from "../repositories/portfolioSnapshotRepository";
import { readHistoryCache } from "./historyCache";
import { distribute, type CurrencyValue } from "./currencyAllocation";
import { ApiRequestError } from "../utils/apiError";

interface History {
  accounts: InvestmentAccount[];
  transactions: InvestmentTransaction[];
  instruments: Instrument[];
  anchors: CurrencyAnchor[];
  prices: PriceRecord[];
  fx: ExchangeRateRecord[];
}
interface Day {
  point: CurrencyPoint;
  displayedTotal?: Decimal;
  amounts: Map<CurrencyCode, Decimal>;
  rates: Map<CurrencyCode, Decimal>;
}

// Mirror latest_valuation_rates_to_usd_for_dates. Non-manual providers tie on
// source priority, so the most recently fetched observation wins.
function snapshotRate(a: ExchangeRateRecord, b: ExchangeRateRecord) {
  const order = Number(b.provider === "manual") - Number(a.provider === "manual")
    || (b.fetchedAt ?? "").localeCompare(a.fetchedAt ?? "")
    || b.updatedAt.localeCompare(a.updatedAt)
    || b.createdAt.localeCompare(a.createdAt)
    || a.id.localeCompare(b.id);
  return order <= 0 ? a : b;
}

function byDate<T>(items: T[], getDate: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const date = getDate(item);
    const group = groups.get(date) ?? [];
    group.push(item);
    groups.set(date, group);
  }
  return groups;
}

function reconcile(day: Day, anchors: CurrencyAnchor[], positions: HoldingSummary[], prices: Map<string, PriceRecord>,
  rates: Map<CurrencyCode, ExchangeRateRecord>, currency: SnapshotDisplayCurrency) {
  if (!anchors.length) return;
  day.point.status = "unreconciled";
  const header = anchors[0].portfolio_snapshot_headers;
  const display = new Decimal(currency === "USD" ? 1 : currency === "NZD" ? header.usd_to_nzd_rate : header.usd_to_cny_rate);
  for (const code of ["NZD", "CNY"] as const) {
    const input = rates.get(code);
    const saved = code === "NZD" ? header.usd_to_nzd_rate : header.usd_to_cny_rate;
    if (!input || !new Decimal(input.rate).gt(0) || !new Decimal(1).div(input.rate).toDP(10).eq(saved)) return;
  }
  day.rates.set("USD", display);
  for (const [code, rate] of rates) {
    if (!new Decimal(rate.rate).gt(0)) continue;
    day.rates.set(code, code === currency ? new Decimal(1) : display.times(rate.rate));
    day.point.rateDates[code] = rate.rateDate;
  }
  const totals = new Map<string, Decimal>();
  const values: CurrencyValue[] = [];
  for (const position of positions) {
    const code = position.currency;
    const cash = position.assetType === "cash";
    const price = prices.get(position.instrumentId + ":" + code);
    if ((!cash && !price) || !day.rates.has(code)) return;
    const native = new Decimal(position.quantity).times(cash ? 1 : price!.closePrice);
    const usd = native.times(code === "USD" ? 1 : rates.get(code)!.rate);
    totals.set(position.accountId, usd.plus(totals.get(position.accountId) ?? 0));
    day.amounts.set(code, native.plus(day.amounts.get(code) ?? 0));
    values.push({ currency: code, cash, usd });
  }
  for (const row of anchors) {
    if (row.market_value_usd === null || !(totals.get(row.account_id) ?? new Decimal(0)).toDP(6).eq(row.market_value_usd)) return;
    totals.delete(row.account_id);
  }
  if (totals.size) return;
  day.displayedTotal = Decimal.sum(0, ...anchors.map(a => a.market_value_usd!)).times(display).toDP(2);
  day.point.rows = distribute(values, currency, display).rows;
  day.point.status = "available";
}

function effect(change: Decimal, fx: Decimal, native: Decimal): CurrencyEffect {
  const rounding = change.toDP(2).minus(fx.toDP(2)).minus(native.toDP(2));
  return { change: change.toFixed(2), fx: fx.toFixed(2), nativeChange: native.toFixed(2), rounding: rounding.toFixed(2) };
}

function decompose(days: Day[], currencies: CurrencyCode[]): CurrencyTrend["effects"] {
  const effects: CurrencyTrend["effects"] = {};
  if (days.length < 2 || days.some(d => d.point.status !== "available")) return effects;
  let totalFx = new Decimal(0), totalNative = new Decimal(0);
  for (const code of currencies) {
    let fx = new Decimal(0), native = new Decimal(0);
    for (let i = 1; i < days.length; i++) {
      const start = days[i - 1], end = days[i];
      const a = start.amounts.get(code) ?? new Decimal(0);
      const b = end.amounts.get(code) ?? new Decimal(0);
      if (a.isZero() && b.isZero()) continue;
      const r0 = start.rates.get(code), r1 = end.rates.get(code);
      if (!r1 || (!r0 && !a.isZero())) return {};
      fx = fx.plus(a.times(r1.minus(r0 ?? r1)));
      native = native.plus(b.minus(a).times(r1));
    }
    const displayed = (day: Day) => new Decimal(day.point.rows.find(r=>r.currency === code)?.marketValue ?? 0);
    effects[code] = effect(displayed(days[days.length - 1]).minus(displayed(days[0])), fx, native);
    totalFx = totalFx.plus(fx);
    totalNative = totalNative.plus(native);
  }
  if (currencies.length) effects.all = effect(days[days.length - 1].displayedTotal!.minus(days[0].displayedTotal!), totalFx, totalNative);
  return effects;
}

/** Walk dated inputs in order. Recompute holdings only when that day's ledger changes. */
export function reconstructCurrencyTrend(history: History, currency: SnapshotDisplayCurrency, from: string, to: string): CurrencyTrend {
  const anchors = byDate(history.anchors, r => r.snapshot_date);
  const prices = byDate(history.prices, r => r.priceDate);
  const fx = byDate(history.fx, r => r.rateDate);
  const trades = byDate(history.transactions, r => r.tradeDate);
  const currentPrices = new Map<string, PriceRecord>();
  const currentRates = new Map<CurrencyCode, ExchangeRateRecord>();
  const ledger: InvestmentTransaction[] = [];
  let holdings: HoldingSummary[] = [];
  const dates = new Set([...prices.keys(), ...fx.keys(), ...trades.keys()]);
  for (const cursor = new Date(from + "T00:00:00Z"); cursor.toISOString().slice(0, 10) <= to; cursor.setUTCDate(cursor.getUTCDate()+1)) {
    dates.add(cursor.toISOString().slice(0, 10));
  }
  const days: Day[] = [];
  for (const date of [...dates].sort()) {
    if (date > to) break;
    for (const price of prices.get(date) ?? []) {
      const key = price.instrumentId + ":" + price.currency;
      const previous = currentPrices.get(key);
      currentPrices.set(key, previous?.priceDate === date ? selectPreferredPriceRecord([previous, price]) : price);
    }
    for (const rate of fx.get(date) ?? []) {
      if (rate.rateType !== "valuation" || rate.toCurrency !== "USD" || rate.fromCurrency === "USD") continue;
      const previous = currentRates.get(rate.fromCurrency);
      currentRates.set(rate.fromCurrency, previous?.rateDate === date ? snapshotRate(previous, rate) : rate);
    }
    ledger.push(...trades.get(date) ?? []);
    if (date < from) continue;
    if (!days.length || trades.has(date)) holdings = calculateHoldings(ledger, history.accounts, history.instruments);
    const day: Day = { point: {date, status: "missing", rows: [], rateDates: {}}, amounts: new Map(), rates: new Map() };
    reconcile(day, anchors.get(date) ?? [], holdings, currentPrices, currentRates, currency);
    days.push(day);
  }
  const available = days.filter(d => d.point.status === "available");
  const currencies = [...new Set(available.flatMap(d => [...d.amounts.keys()]))].sort();
  // Reconciled absence is a zero balance. Never fill unavailable dates or infer a share for an invalid denominator.
  for (const {point} of available) {
    const valid = point.rows.some(row => row.percentageOfTotal !== null);
    for (const code of currencies) {
      if (!point.rows.some(row=>row.currency === code)) point.rows.push({
        currency:code, securities:"0.00", cash:"0.00", marketValue:"0.00", percentageOfTotal:valid ? "0.00" : null
      });
    }
  }
  return { currency, from, to, firstAvailable: available[0]?.point.date ?? null, lastAvailable: available.at(-1)?.point.date ?? null,
    currencies, points: days.map(d => d.point), effects: decompose(days, currencies) };
}

const repositories = { listAccounts, listTransactions, listInstruments, listCurrencyAnchors, listCurrencyHistoryPrices,
  listHistoricalValuationRates, getSnapshotWriteRevision };

export async function loadCurrencyTrend(userId: string, currency: SnapshotDisplayCurrency, start: string | null, to: string,
  bypass: boolean, reads = repositories): Promise<CurrencyTrend> {
  const revision = await reads.getSnapshotWriteRevision();
  const load = async () => {
    const [all, transactions, instruments] = await Promise.all([reads.listAccounts(), reads.listTransactions({purpose:"investment", to}), reads.listInstruments()]);
    const accounts = all.filter(a => a.purpose === "investment");
    const ids = new Set(accounts.map(a => a.id));
    const visible = transactions.filter(t => ids.has(t.accountId));
    const first = visible.map(t => t.tradeDate).sort()[0];
    const from = start ?? first ?? to;
    const held = new Set(visible.map(t => t.instrumentId));
    const targets = instruments.filter(i => held.has(i.id));
    const currencies = [...new Set<CurrencyCode>(["NZD", "CNY", ...targets.map(i => i.currency)])];
    const begin = first && first > from ? first : from;
    const [anchors, prices, fx] = first ? await Promise.all([reads.listCurrencyAnchors(begin, to),
      reads.listCurrencyHistoryPrices(targets.filter(i => i.assetType !== "cash").map(i => i.id), begin, to),
      reads.listHistoricalValuationRates(begin, to, currencies.filter(c => c !== "USD"))]) : [[], [], []];
    const history = { accounts, instruments: targets, transactions: visible, anchors, prices, fx };
    const result = reconstructCurrencyTrend(history, currency, begin, to);
    if (await reads.getSnapshotWriteRevision() !== revision) throw new ApiRequestError("CONFLICT", "Valuation inputs changed. Reload history.", 409);
    return { ...result, from, ...(first && first > from ? { effects: {} } : {}) };
  };
  return bypass ? load() : readHistoryCache(JSON.stringify([userId, "currency:investment", revision, currency, start, to]), load);
}
