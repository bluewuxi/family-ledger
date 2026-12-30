import {
  calendarVersion, minimumRecheckMs, isSessionDate, marketCalendars, resolveObservedSession, sessionWindowComplete,
  type SessionVenue, type YahooFinanceFetch
} from "@family-ledger/shared";
import { collectSessionHistory, type BenchmarkHistory, type HistoryRequest } from "../providers/sessionHistory";

export interface ComparisonTarget extends HistoryRequest {
  historyTrial?: boolean;
  ruleVersion?: "listed-v1" | "comparison-v1";
  expectedRevision: number;
  predecessor?: string;
  arcaDisputed?: boolean;
  prior?: SavedComparison;
  /** Trusted transport attestation for a complete, fresh, independently fetched history.
   * Return only a sanitized source observation identifier, never a request or job ID. */
  certify?: (history: Readonly<BenchmarkHistory>) => string | undefined;
}

export interface SavedComparison {
  attempt: number;
  next_check_at: string | null;
  exchange: SessionVenue; session_date: string; rule_version: string; checked_at: string;
  status: string; method: string; predecessor: string | null; revision: number;
  yahoo_proof: string | null; eastmoney_proof: string | null;
}

/** Only for scheduled comparison after initial predecessor resolution. This is not a freshness proof. */
export function applyHistoryTrial(row: ComparisonRecord) {
  const day = row.predecessor;
  if (row.rule_version !== "comparison-v1" || row.method !== "INSUFFICIENT_EVIDENCE" ||
      !day || !isSessionDate(day) || day >= row.session_date ||
      !sessionWindowComplete(row.exchange,row.session_date,row.checked_at,true) ||
      ![row.yahoo_dates,row.eastmoney_dates].every(dates => dates.includes(day) && dates.every(d => d <= day))) return;
  row.status = "CLOSED";
  row.method = "DUAL_SOURCE_INFERRED";
  row.confirmed_at = row.checked_at;
  row.next_check_at = null;
}

function savedUtc(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) ||
      !isSessionDate(value.slice(0,10)) || !Number.isFinite(Date.parse(value))) return "";
  return new Date(value).toISOString();
}

function absence(proof: string | null) {
  return proof ? {result:"absent",observationId:proof,fresh:true,complete:true,predecessorSeen:true} as const
    : {result:"unknown"} as const;
}

function signal(history: BenchmarkHistory, target: ComparisonTarget) {
  if (history.outcome === "invalid") return {result:"invalid"} as const;
  if (history.outcome === "unavailable") return {result:"failed"} as const;
  if (history.bars.some(b => b.priceDate === history.toDate)) return {result:"bar"} as const;
  if (history.cache === "unknown" || history.cache === "reused") return absence(null);
  if (!target.predecessor || history.outcome !== "bars" || !history.bars.some(b=>b.priceDate===target.predecessor) ||
      history.bars.some(b=>b.priceDate>target.predecessor!)) return absence(null);
  const proof = target.certify?.(history);
  return absence(proof && /^[a-zA-Z0-9_-]{1,96}$/.test(proof) ? proof : null);
}

function legacyStatus(venue: SessionVenue, date: string) {
  if ([0,6].includes(new Date(date).getUTCDay())) return "CLOSED";
  const calendar = marketCalendars.get(venue);
  if (!calendar || date < calendar.from || date > calendar.through) return "UNKNOWN";
  return calendar.closed.has(date) ? "CLOSED" : "OPEN";
}

export async function compareMarketSession(target: ComparisonTarget, transport: YahooFinanceFetch) {
  const {venue,fromDate,toDate,attempt,checkedAt,predecessor,arcaDisputed} = target;
  if (predecessor !== undefined && (!isSessionDate(predecessor) || predecessor < fromDate || predecessor >= toDate)) {
    throw new Error("Invalid comparison predecessor.");
  }
  const trial = target.historyTrial && target.ruleVersion==="comparison-v1";
  const [[first,second]] = await collectSessionHistory([{venue,fromDate,toDate,attempt,checkedAt}],transport,
    (target.ruleVersion==="listed-v1" || !!trial) && !arcaDisputed);
  const [yahoo,east] = first.source === "yahoo" ? [first,second] : [second,first];
  const observe = (history: BenchmarkHistory) => trial
    ? {result:history.bars.some(b=>b.priceDate===toDate) ? "bar" as const : "unknown" as const}
    : signal(history,target);
  const y = observe(yahoo), e = observe(east);
  const prior = trial ? undefined : target.prior;
  const due = Date.parse(toDate+"T22:30:00Z");
  const previous = prior && prior.revision===target.expectedRevision && attempt>prior.attempt &&
    Date.parse(checkedAt)>=Math.max(due,prior.next_check_at ? Date.parse(savedUtc(prior.next_check_at)) : due) &&
    (prior.method==="INSUFFICIENT_EVIDENCE" || prior.method==="DUAL_SOURCE_INFERRED") ? {
      venue:prior.exchange,date:prior.session_date,checkedAt:savedUtc(prior.checked_at),ruleVersion:prior.rule_version,
      predecessor:prior.predecessor ?? undefined,yahoo:absence(prior.yahoo_proof),eastmoney:absence(prior.eastmoney_proof)
    } : undefined;
  const decision = resolveObservedSession({
    venue, date:toDate, checkedAt, predecessor, arcaDisputed, ruleVersion:target.ruleVersion ?? "comparison-v1",
    yahoo:y, eastmoney:e
  },previous);
  const confirmed = decision.status === "OPEN" || decision.status === "CLOSED";
  return {
    exchange:venue, session_date:toDate, rule_version:decision.ruleVersion,
    yahoo_cache:yahoo.cache, eastmoney_cache:east.cache,
    yahoo_proof:y.result==="absent" ? y.observationId : null,
    eastmoney_proof:e.result==="absent" ? e.observationId : null,
    next_check_at:!confirmed
      ? new Date(Math.max(Date.parse(checkedAt)+(attempt>=3 ? 86400000 : minimumRecheckMs),due)).toISOString() : null,
    status:decision.status, method:decision.reason, checked_at:checkedAt,
    confirmed_at:confirmed ? checkedAt : null, predecessor:predecessor ?? null,
    from_date:fromDate, through_date:toDate, attempt,
    yahoo_symbol:yahoo.symbol, eastmoney_symbol:east.symbol,
    yahoo_outcome:yahoo.outcome, eastmoney_outcome:east.outcome,
    yahoo_dates:yahoo.bars.map(b=>b.priceDate), eastmoney_dates:east.bars.map(b=>b.priceDate),
    yahoo_without_close:yahoo.bars.filter(b=>!b.closePrice).map(b=>b.priceDate),
    eastmoney_without_close:east.bars.filter(b=>!b.closePrice).map(b=>b.priceDate),
    legacy_calendar_version:calendarVersion, legacy_status:legacyStatus(venue,toDate)
  };
}

export interface InferredRecheck extends SavedComparison {
  next_open: string | null;
  confirmed_at: string;
  recheck_status: "COVERED" | "RETRY" | null;
}

/** Revisit the original day even if all instrument requests were suppressed. */
export async function recheckInferred(prior: InferredRecheck, through: string, checkedAt: string, transport: YahooFinanceFetch,
  certify?: ComparisonTarget["certify"]) {
  const venue = prior.exchange;
  const date = prior.session_date;
  if (!prior.predecessor || prior.method !== "DUAL_SOURCE_INFERRED" || prior.rule_version !== "listed-v1" ||
      !isSessionDate(through) || through < date) throw new Error("Invalid inferred session.");
  const end = new Date(Date.parse(prior.predecessor) + 92 * 86400000).toISOString().slice(0,10);
  const toDate = through < end ? through : end;
  const attempt = prior.attempt + 1;
  const [[first,second]] = await collectSessionHistory([{venue,fromDate:prior.predecessor,toDate,attempt,checkedAt}],transport);
  const [yahoo,east] = first.source === "yahoo" ? [first,second] : [second,first];
  const seen = (history: BenchmarkHistory, day: string | null) => history.bars.some(b=>b.priceDate===day);
  const opened = seen(yahoo,date) || seen(east,date);
  function proof(h: BenchmarkHistory, previous: string | null) {
    if (opened || h.cache === "unknown" || h.cache === "reused" ||
        !seen(h,prior.predecessor) || !seen(h,prior.next_open)) return null;
    const value = certify?.(h);
    return value && value !== previous && /^[a-zA-Z0-9_-]{1,96}$/.test(value) ? value : null;
  }
  const y = proof(yahoo,prior.yahoo_proof), e = proof(east,prior.eastmoney_proof);
  const covered = y && e;
  const status = opened ? null : !covered ? "RETRY" : prior.recheck_status === "COVERED" ? "COMPLETE" : "COVERED";
  return {
    exchange:venue,session_date:date,rule_version:prior.rule_version,attempt,checked_at:checkedAt,
    status:opened ? "OPEN" : "CLOSED",method:opened ? "BENCHMARK" : "DUAL_SOURCE_INFERRED",
    yahoo_proof:covered ? y : null,eastmoney_proof:covered ? e : null,
    confirmed_at:opened ? checkedAt : prior.confirmed_at, recheck_status:status,
    next_check_at:status && status!=="COMPLETE" ? new Date(Date.parse(checkedAt)+minimumRecheckMs).toISOString() : null,
    predecessor:prior.predecessor,from_date:prior.predecessor,through_date:toDate,
    yahoo_symbol:yahoo.symbol,eastmoney_symbol:east.symbol,yahoo_cache:yahoo.cache,eastmoney_cache:east.cache,
    yahoo_outcome:yahoo.outcome,eastmoney_outcome:east.outcome,
    yahoo_dates:yahoo.bars.map(b=>b.priceDate),eastmoney_dates:east.bars.map(b=>b.priceDate),
    yahoo_without_close:yahoo.bars.filter(b=>!b.closePrice).map(b=>b.priceDate),
    eastmoney_without_close:east.bars.filter(b=>!b.closePrice).map(b=>b.priceDate)
  };
}

export type ComparisonRecord = Awaited<ReturnType<typeof compareMarketSession>>;
export interface SessionComparison {
  targets: ComparisonTarget[];
  budgetMs: number;
  transport: (url: string, signal: AbortSignal) => ReturnType<YahooFinanceFetch>;
  record: (row: ComparisonRecord, expectedRevision: number, signal: AbortSignal) => Promise<void>;
}

/** Injected only. The ordinary job has no session writer or implicit network fallback. */
export async function runSessionComparison(input: SessionComparison, through: string, phase: "initial" | "followup", remainingMs = input.budgetMs) {
  const budget = Math.floor(Math.min(remainingMs,input.budgetMs));
  if (!isSessionDate(through) || !Number.isSafeInteger(budget) || budget <= 0) return input.targets.map(t => t.venue);
  const end = Date.now() + budget;
  const seen = new Map<string,string>();
  const failures: SessionVenue[] = [];
  for (const target of input.targets) {
    const { venue, toDate, checkedAt, expectedRevision } = target;
    if (toDate > through || (phase === "initial" && toDate !== through) ||
        !sessionWindowComplete(venue,toDate,checkedAt)) continue;
    const key = venue + "/" + toDate;
    const identity = JSON.stringify([target.fromDate,checkedAt,target.attempt,expectedRevision,target.predecessor,target.arcaDisputed]);
    if (seen.get(key) === identity) continue;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (seen.has(key) || !Number.isInteger(expectedRevision) || expectedRevision < 0 || Date.now() >= end) {
        throw new Error("Invalid or expired comparison.");
      }
      seen.set(key,identity);
      const timeout = new Promise<never>((_,reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("Comparison deadline."));
        },end-Date.now());
      });
      const signal = controller.signal;
      const row = await Promise.race([compareMarketSession(target,url=>input.transport(url,signal)),timeout]);
      if (signal.aborted || Date.now() >= end) throw new Error("Expired comparison.");
      await Promise.race([input.record(row,expectedRevision,signal),timeout]);
    } catch {
      failures.push(venue);
    } finally {
      clearTimeout(timer);
    }
  }
  return failures;
}
