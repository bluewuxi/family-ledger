import Decimal from "decimal.js";
import {
  fetchYahooFinanceDailyBars, isSessionDate, providerHttpError, sessionBenchmarks, sessionWindows, sessionWindowComplete,
  type SessionVenue, type YahooFinanceFetch
} from "@family-ledger/shared";

export interface HistoryRequest {
  venue: SessionVenue;
  fromDate: string;
  toDate: string;
  checkedAt: string;
  attempt: number;
}

type Source = "yahoo" | "eastmoney";
interface SessionBar { priceDate: string; closePrice?: string }
export interface BenchmarkHistory extends HistoryRequest {
  cache: "unknown" | "reused" | "age_zero" | "revalidation_required";
  source: Source;
  symbol: string;
  outcome: "bars" | "empty" | "invalid" | "unavailable" | "skipped";
  bars: SessionBar[];
  httpStatus?: number;
  retryAfterSeconds?: number;
}

function eastmoneyUrl(symbol: string, request: HistoryRequest) {
  const url = new URL("https://push2his.eastmoney.com/api/qt/stock/kline/get");
  url.search = new URLSearchParams({
    secid: symbol, klt: "101", fqt: "0", fields1: "f1,f2,f3,f4,f5,f6",
    fields2: "f51,f52,f53,f54,f55,f56", beg: request.fromDate.replaceAll("-", ""), end: request.toDate.replaceAll("-", "")
  }).toString();
  return url.toString();
}

function parseKLines(value: unknown, symbol: string, request: HistoryRequest): SessionBar[] {
  const invalid = new Error("Invalid Eastmoney index history.");
  if (!value || typeof value !== "object" || !("rc" in value) || value.rc !== 0 || !("data" in value)) throw invalid;
  const data = value.data;
  const [market, code] = symbol.split(".");
  if (!data || typeof data !== "object" || !("market" in data) || data.market !== Number(market) ||
      !("code" in data) || data.code !== code || !("klines" in data) || !Array.isArray(data.klines)) throw invalid;

  const prices = new Map<string,string[]>();
  for (const line of data.klines) {
    if (typeof line !== "string") throw invalid;
    const fields = line.split(",");
    const [date] = fields;
    if (![3,6].includes(fields.length) || !isSessionDate(date) || date < request.fromDate || date > request.toDate) throw invalid;
    const values = fields.slice(1).map((raw,index) => {
      if (raw === "-" || raw === "") return undefined;
      if (!/^\d+(?:\.\d+)?$/.test(raw)) throw invalid;
      const value = new Decimal(raw);
      if (!value.isFinite() || (index === 1 && value.lte(0))) throw invalid;
      return value.gt(0) ? value.toString() : undefined;
    });
    if (!values.some(Boolean)) throw invalid;
    const fieldsByDate = prices.get(date) ?? [];
    for (const [i,value] of values.entries()) {
      if (!value) continue;
      if (fieldsByDate[i] && fieldsByDate[i] !== value) throw invalid;
      fieldsByDate[i] = value;
    }
    prices.set(date,fieldsByDate);
  }
  return [...prices].sort(([a],[b])=>a.localeCompare(b)).map(([priceDate,fields]) =>
    fields[1] ? {priceDate,closePrice:fields[1]} : {priceDate});
}

async function observe(request: HistoryRequest, source: Source, transport: YahooFinanceFetch): Promise<BenchmarkHistory> {
  const mapping = sessionBenchmarks[request.venue];
  const symbol = mapping[source];
  const evidence: BenchmarkHistory = { ...request, source, symbol, outcome: "unavailable", bars: [], cache:"unknown" };
  const fetchFn: YahooFinanceFetch = async url => {
    const started = performance.now();
    const response = await transport(url);
    evidence.httpStatus = response.status;
    if (!response.ok) {
      const error = providerHttpError(response);
      if (error.retryAfterSeconds !== undefined) evidence.retryAfterSeconds = error.retryAfterSeconds;
      throw error;
    }
    evidence.outcome = "invalid";
    // HTTP metadata can disqualify an absence. It cannot attest to upstream data freshness.
    const date = response.headers?.get("date");
    const age = response.headers?.get("age");
    const control = response.headers?.get("cache-control");
    const start = Date.parse(request.checkedAt);
    if (date && new Date(date).toUTCString() === date) {
      const generated = Date.parse(date);
      if (generated < Math.floor(start/1000)*1000 || (age && /^\d+$/.test(age) && Number(age)>0)) {
        evidence.cache = "reused";
      } else if (generated <= start + performance.now() - started) {
        if (age === "0") evidence.cache = "age_zero";
        else if (age == null && control?.split(",").some(v=>v.trim().toLowerCase()==="no-cache")) {
          evidence.cache = "revalidation_required";
        }
      }
    }
    return response;
  };
  try {
    if (source === "eastmoney") {
      const response = await fetchFn(eastmoneyUrl(symbol, request));
      evidence.bars = parseKLines(await response.json(), symbol, request);
    } else {
      const result = await fetchYahooFinanceDailyBars({
        sourceSymbol: symbol, expectedCurrency: mapping.currency, benchmark: true,
        expectedExchangeTimeZone: sessionWindows[request.venue].timeZone, fetchedAt: request.checkedAt,
        fromDate: request.fromDate, toDate: request.toDate
      }, { fetchFn });
      evidence.bars = result.bars.map(b => b.closePrice ? {priceDate:b.priceDate,closePrice:b.closePrice} : {priceDate:b.priceDate});
    }
    evidence.outcome = evidence.bars.length ? "bars" : "empty";
  } catch {
    // Return only the stage and HTTP metadata. Provider payloads and errors can contain private data.
  }
  return evidence;
}

/** Comparison needs both histories. Active checks stop on a positive primary. */
export async function collectSessionHistory(requests: HistoryRequest[], transport: YahooFinanceFetch, active=false) {
  const unique = new Map<string,HistoryRequest>();
  for (const r of requests) {
    if (!isSessionDate(r.fromDate) || !isSessionDate(r.toDate) || r.fromDate > r.toDate ||
        Date.parse(r.toDate) - Date.parse(r.fromDate) >= 93 * 86400000 ||
        !Number.isSafeInteger(r.attempt) || r.attempt < 1) throw new Error("Invalid session range or attempt.");
    if (!sessionWindowComplete(r.venue,r.toDate,r.checkedAt)) throw new Error("Incomplete session window.");
    unique.set([r.venue,r.fromDate,r.toDate,r.checkedAt,r.attempt].join("/"), r);
  }
  const results: [BenchmarkHistory,BenchmarkHistory][] = [];
  for (const r of unique.values()) {
    const primary = sessionBenchmarks[r.venue].primary;
    const secondary = primary === "yahoo" ? "eastmoney" : "yahoo";
    const skipped = (source:Source):BenchmarkHistory => ({...r,source,symbol:sessionBenchmarks[r.venue][source],
      cache:"unknown",outcome:"skipped",bars:[]});
    if (active && new Date(r.toDate).getUTCDay()%6===0) results.push([skipped(primary),skipped(secondary)]);
    else if (active) {
      const first = await observe(r,primary,transport);
      results.push([first,first.bars.some(b=>b.priceDate===r.toDate) ? skipped(secondary) : await observe(r,secondary,transport)]);
    } else results.push(await Promise.all([observe(r,primary,transport),observe(r,secondary,transport)]));
  }
  return results;
}
