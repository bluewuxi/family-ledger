/** Only flag a newer eligible NAV after its evening collection window. */
export function isFoundationOverdue(latest: string | null | undefined, exchange: string | null | undefined,
  lag: number | undefined, now: Date, sessions?: FundSessions): boolean {
  if (!latest) return !sessions;
  if ((!sessions && !exchange) || lag === undefined || lag < 0 || !Number.isSafeInteger(lag)) return false;
  const local = new Intl.DateTimeFormat("en-CA", {timeZone:"Pacific/Auckland",year:"numeric",month:"2-digit",
    day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const part = (type: string) => local.find(p => p.type === type)?.value;
  const today = [part("year"),part("month"),part("day")].join("-");
  const venues = exchange ? ["NZX",exchange] : ["NZX"];
  const due = sessions
    ? publicationDate(venues, latest, lag + 1, sessions)
    : walkSessions(venues,latest,lag + 1,1);
  return Boolean(due && (due < today || (due === today && Number(part("hour")) >= 21)));
}

/** The suffix is the Scheduler instant in canonical UTC milliseconds. */
export const snapshotEventPrefix = "snapshot:";

export interface SnapshotCoverage {
  markets?: MarketReport;
  through: string;
  available: number;
  pending: number;
  missing: number;
  earliestGap: string | null;
  latestAvailable: string | null;
  calendars?: CalendarStatus[];
  publications?: { name: string; date: string | null; time: string | null; zone: string; lag: number;
    valuationDate?: string | null; manual?: boolean; overdue?: boolean; latestNav?: string | null }[];
  calendarsDue: string[];
  expectedClosures: number;
  labeledClosures: number;
  otherRequests: number;
  event: { time: string; attempts: number; status: string; processed: number } | null;
}

/** Only verified full-day sessions. Publication eligibility is separate from calendar evidence. */
export const calendarVersion = "2026-12-27.1";
export const closurePolicyStart = "2026-12-20";
const reviewed = "2026-12-14";
const us = [
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"
];

// Both exchanges confirmed the same weekday closures for 2027.
const china2027 = [
  "2027-01-01", "2027-02-05", "2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12",
  "2027-04-05", "2027-05-03", "2027-05-04", "2027-05-05", "2027-06-09", "2027-09-15",
  "2027-10-01", "2027-10-04", "2027-10-05", "2027-10-06", "2027-10-07"
];

function calendar(from: string, through: string, source: string, dates: string[], reviewDate = reviewed) {
  const closed = new Set(dates);
  if (closed.size !== dates.length || dates.some(d => d < from || d > through ||
      new Date(d + "T00:00:00Z").toISOString().slice(0, 10) !== d)) throw new Error("Invalid exchange calendar");
  return { from, through, source, reviewed: reviewDate, closed };
}
/** Observation identities survive expiry of the legacy holiday tables. */
export const sessionBenchmarks = {
  NASDAQ: { yahoo: "^IXIC", eastmoney: "100.NDX", currency: "USD", primary: "yahoo" },
  NYSE_ARCA: { yahoo: "^GSPC", eastmoney: "100.SPX", currency: "USD", primary: "yahoo" },
  LSE: { yahoo: "^FTSE", eastmoney: "100.FTSE", currency: "GBP", primary: "yahoo" },
  NZX: { yahoo: "^NZ50", eastmoney: "100.NZ50", currency: "NZD", primary: "eastmoney" },
  SSE: { yahoo: "000001.SS", eastmoney: "1.000001", currency: "CNY", primary: "eastmoney" },
  SZSE: { yahoo: "399001.SZ", eastmoney: "0.399001", currency: "CNY", primary: "eastmoney" }
} as const;
export type SessionVenue = keyof typeof sessionBenchmarks;
export interface MarketCheck { date:string; venue:SessionVenue | "ALL" }
export type MarketAction = "OPEN" | "CLOSED" | "CONFIRMED" | "REVOKED" | "UNSAFE" | "RETRY";
export interface MarketDecision {
  date:string; venue:SessionVenue; revision:number; action:MarketAction; reason:string;
  instrumentId?:string; symbol?:string; currency?:string; gapRevision?:number;
}
export interface MarketImpact {
  command:MarketDecision; ledger:string; listings:number; funds:number; snapshots:number; through:string|null;
}
type MarketRevision = {
  revision:number; status:"OPEN"|"CLOSED"|"PENDING"|"ERROR"; checkedAt:string;
  method:"BENCHMARK"|"VENUE_TRADE"|"REVIEWED"|"WEEKEND"|"DUAL_SOURCE_INFERRED"|
    "INSUFFICIENT_EVIDENCE"|"VENUE_CONTROL_REQUIRED"|"CONFLICT"|"INVALID_HISTORY"|"UNAVAILABLE";
};
type FeedOutcome = "bars"|"empty"|"invalid"|"unavailable"|"skipped";
export interface MarketReport {
  date:string; effectiveFrom:string|null;
  outstanding:{venue:SessionVenue;date:string;total:number}[];
  sessions:(MarketRevision & {
    venue:SessionVenue; active:boolean; attempt:number; nextCheckAt:string|null;
    recheck:"COVERED"|"COMPLETE"|"RETRY"|null; legacy:"OPEN"|"CLOSED"|"UNKNOWN"|null;
    yahoo:FeedOutcome; eastmoney:FeedOutcome; yahooActivity:boolean; eastmoneyActivity:boolean;
    history:MarketRevision[]|null;
  })[];
  listings:{
    id:string; venue:SessionVenue; symbol:string; name:string; currency:string; revision:number;
    gap:"PRESUMED"|"CONFIRMED"|"UNAVAILABLE"|"RESOLVED"|"UNSAFE"|"REVOKED"|null;
    missing:number; basisDate:string|null; close:string|null; manual:boolean; canRetry:boolean;
    retry:"pending"|"retry"|"needs_attention"|"resolved"|null; nextAttemptAt:string|null;
  }[];
}
const usWindow = { timeZone: "America/New_York", cutoffHour: 16, cutoffMinute: 15 };
const chinaWindow = { timeZone: "Asia/Shanghai", cutoffHour: 15, cutoffMinute: 10 };
export const sessionWindows = {
  NASDAQ: usWindow, NYSE_ARCA: usWindow, SSE: chinaWindow, SZSE: chinaWindow,
  LSE: { timeZone: "Europe/London", cutoffHour: 16, cutoffMinute: 45 },
  NZX: { timeZone: "Pacific/Auckland", cutoffHour: 17, cutoffMinute: 15 }
} as const;

export const sessionDelayMinutes = 30;
export const minimumRecheckMs = 15 * 60_000;

export function sessionWindowComplete(venue: SessionVenue, date: string, checkedAt: string, absence = false): boolean {
  if (!Object.hasOwn(sessionWindows, venue) || !isSessionDate(date) ||
      !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/.test(checkedAt) ||
      !isSessionDate(checkedAt.slice(0, 10))) return false;
  const rule = sessionWindows[venue];
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: rule.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(checkedAt));
  const part = (key: string) => parts.find(p => p.type === key)?.value;
  const day = [part("year"), part("month"), part("day")].join("-");
  if (day !== date) return day > date;
  const closeMinute = venue === "LSE" ? 30 : 0;
  const minute = absence ? closeMinute + sessionDelayMinutes : rule.cutoffMinute;
  return Number(part("hour")) * 60 + Number(part("minute")) >= rule.cutoffHour * 60 + minute;
}

type SessionSignal =
  | { result: "bar" | "failed" | "invalid" | "unknown" }
  | { result: "absent"; observationId: string; fresh: boolean; complete: boolean; predecessorSeen: boolean };

/** Only validated evidence for this venue and date. A proxy is never a verified venue trade. */
export interface SessionObservation {
  venue: SessionVenue;
  date: string;
  ruleVersion: string;
  checkedAt: string;
  predecessor?: string;
  yahoo: SessionSignal;
  eastmoney: SessionSignal;
  verifiedTrade?: boolean;
  arcaDisputed?: boolean;
  override?: "OPEN" | "CLOSED";
}

/** A corrected venue decision changes every joint calendar that includes it. */
export function jointSessionStatus(venues: readonly SessionVenue[], date: string,
  sessions: readonly {exchange: SessionVenue; session_date: string; status: string}[]) {
  if (!venues.length || !isSessionDate(date)) return "PENDING";
  let pending = false;
  for (const venue of new Set(venues)) {
    const rows = sessions.filter(row => row.exchange === venue && row.session_date === date);
    if (rows.length === 1 && rows[0].status === "CLOSED") return "CLOSED";
    if (rows.length !== 1 || rows[0].status !== "OPEN") pending = true;
  }
  return pending ? "PENDING" : "OPEN";
}

function verifiedAbsence(signal: SessionSignal) {
  return signal.result === "absent" && signal.fresh && signal.complete && signal.predecessorSeen
    ? signal.observationId.trim() : "";
}

/** The delay assumption never establishes source freshness. */
export function resolveObservedSession(current: SessionObservation, prior?: SessionObservation, delayMs = minimumRecheckMs) {
  const { venue, date, checkedAt, ruleVersion, yahoo, eastmoney, override, verifiedTrade } = current;
  const decision = (status: "OPEN" | "CLOSED" | "PENDING" | "ERROR", reason: string) =>
    ({ venue, date, ruleVersion, status, reason });
  if (!isSessionDate(date) || !Number.isFinite(Date.parse(checkedAt)) || !ruleVersion.trim() ||
      !Object.hasOwn(sessionBenchmarks, venue)) return decision("ERROR", "INVALID_INPUT");
  if (!sessionWindowComplete(venue, date, checkedAt)) return decision("PENDING", "BEFORE_CUTOFF");
  const disputed = venue === "NYSE_ARCA" && current.arcaDisputed;
  const benchmark = yahoo.result === "bar" || eastmoney.result === "bar";
  const trade = verifiedTrade || (benchmark && !disputed);
  if (override === "CLOSED" && trade) return decision("ERROR", "CONFLICT");
  if (override) return decision(override, "REVIEWED");
  if ([0, 6].includes(new Date(date).getUTCDay())) {
    return trade ? decision("ERROR", "CONFLICT") : decision("CLOSED", "WEEKEND");
  }
  if (verifiedTrade) return decision("OPEN", "VENUE_TRADE");
  if (yahoo.result === "invalid" || eastmoney.result === "invalid") return decision("ERROR", "INVALID_HISTORY");
  if (yahoo.result === "failed" && eastmoney.result === "failed") return decision("ERROR", "UNAVAILABLE");
  if (disputed) return decision("PENDING", "VENUE_CONTROL_REQUIRED");
  if (benchmark) return decision("OPEN", "BENCHMARK");

  const predecessor = current.predecessor;
  if (prior && prior.venue === venue && prior.date === date && prior.ruleVersion === ruleVersion &&
      sessionWindowComplete(venue, date, prior.checkedAt, true) && !prior.verifiedTrade && !prior.override && !prior.arcaDisputed &&
      predecessor && predecessor === prior.predecessor && isSessionDate(predecessor) && predecessor < date &&
      delayMs && Number.isSafeInteger(delayMs) && delayMs > 0 &&
      Date.parse(checkedAt) - Date.parse(prior.checkedAt) >= Math.max(delayMs, minimumRecheckMs) &&
      (["yahoo", "eastmoney"] as const).every(source => {
        const first = verifiedAbsence(prior[source]);
        const second = verifiedAbsence(current[source]);
        return first && second && first !== second;
      })) return decision("CLOSED", "DUAL_SOURCE_INFERRED");
  return decision("PENDING", "INSUFFICIENT_EVIDENCE");
}

export function isSessionDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + "T00:00:00Z");
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(value);
}

export const marketCalendars = new Map([
  ["NASDAQ", calendar("2026-01-01", "2027-12-31", "https://www.nasdaq.com/market-activity/stock-market-holiday-schedule", us)],
  ["NYSE_ARCA", calendar("2026-01-01", "2027-12-31", "https://www.nyse.com/trade/hours-calendars", us)],
  ["LSE", calendar("2026-08-28", "2027-12-31", "https://www.londonstockexchange.com/en/resources/markets-products/business-days", [
    "2026-08-31", "2026-12-25", "2026-12-28", "2027-01-01", "2027-03-26", "2027-03-29",
    "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28"
  ])],
  ["NZX", calendar("2026-10-23", "2027-12-31", "https://www.nzx.com/announcements/463713", [
    "2026-10-26",
    "2026-12-25", "2026-12-28", "2027-01-01", "2027-01-04", "2027-02-08", "2027-03-26", "2027-03-29",
    "2027-04-26", "2027-06-07", "2027-06-25", "2027-10-25", "2027-12-27", "2027-12-28"
  ], "2026-12-23")],
  ["SSE", calendar("2026-01-01", "2027-12-31", "https://www.sse.com.cn/disclosure/dealinstruc/closed/c/c_20261224_10842072.shtml", [
    // 2026: https://www.sse.com.cn/disclosure/announcement/general/c/c_20251222_10802507.shtml
    "2026-01-01", "2026-01-02", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-02-23",
    "2026-04-06", "2026-05-01", "2026-05-04", "2026-05-05", "2026-06-19", "2026-09-25",
    "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07",
    ...china2027
  ], "2026-12-27")],
  ["SZSE", calendar("2026-01-01", "2027-12-31", "https://www.szse.cn/English/services/trading/calendar/", [
    // 2026: https://www.szse.cn/disclosure/notice/general/t20251222_618087.html
    "2026-01-01", "2026-01-02", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-02-23",
    "2026-04-06", "2026-05-01", "2026-05-04", "2026-05-05", "2026-06-19", "2026-09-25",
    "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07",
    ...china2027
  ], "2026-12-27")]
]);

export function previousCalendarOpen(venue: string, date: string): string | null {
  return walkSessions([venue], date, 1, -1);
}

export function previousOpenForClosure(venue: string, date: string): string | null {
  const schedule = marketCalendars.get(venue);
  if (!schedule?.closed.has(date)) return null;
  return previousCalendarOpen(venue, date);
}

/** No inference from public holidays, underlying assets or Kernel's proxy venue. */
export function listedClosure(source: string, venue: string | null, date: string): string | null {
  if (!venue || date < closurePolicyStart) return null;
  if (!matchesListing(source, venue)) return null;
  return previousOpenForClosure(venue, date);
}

export interface CalendarTarget {
  assetType: string;
  exchange: string | null;
  priceSource: string;
  priceSourceExchange: string | null;
  priceSourceSymbol: string | null;
  priceUpdateEnabled: boolean;
  underlyingExchange?: string | null;
  pricePublicationLag?: number;
}

export function calendarVenues(target: CalendarTarget): string[] {
  if (!target.priceUpdateEnabled || !target.priceSourceSymbol) return [];
  const venue = target.priceSourceExchange ?? target.exchange;
  if (target.assetType === "mutual_fund") {
    const foundation = target.priceSource === "custom" && target.exchange === "INVESTNOW" && venue === "INVESTNOW";
    const kernel = target.priceSource === "kernel_estimate" && target.exchange === "KERNEL" && venue === "NZX";
    if (!foundation && !kernel) return [];
    return [...new Set(["NZX", ...(target.underlyingExchange ? [target.underlyingExchange] : [])])];
  }
  if (!venue || !["stock", "etf"].includes(target.assetType)) return [];
  return matchesListing(target.priceSource, venue) ? [venue] : [];
}

function matchesListing(source: string, venue: string) {
  return marketCalendars.has(venue) && source === (["SZSE","SSE"].includes(venue) ? "eastmoney" : "yahoo_finance");
}

function covered(venues: string[], date: string) {
  return venues.length > 0 && venues.every(venue => {
    const schedule = marketCalendars.get(venue);
    return schedule && date >= schedule.from && date <= schedule.through;
  });
}

function walkSessions(venues: string[], date: string, count: number, step: 1 | -1) {
  if (!Number.isInteger(count) || count < 0 || !covered(venues, date)) return null;
  const cursor = new Date(date + "T00:00:00Z");
  while (count > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + step);
    date = cursor.toISOString().slice(0, 10);
    if (!covered(venues, date)) return null;
    if (cursor.getUTCDay() % 6 && !venues.some(v => marketCalendars.get(v)?.closed.has(date))) count--;
  }
  return date;
}

export interface FundSessions {
  effectiveFrom: string;
  sessions: {exchange: SessionVenue; session_date: string; status: "OPEN" | "CLOSED" | "PENDING" | "ERROR"}[];
  latestNav?: Record<string, string>;
}

/** Count after T. A single confirmed closure settles a date even if its other venue is unknown. */
export function publicationDate(venues: string[], valuation: string, lag: number, evidence: FundSessions) {
  if (!venues.length || !isSessionDate(valuation) || !isSessionDate(evidence.effectiveFrom) ||
      !Number.isSafeInteger(lag) || lag < 0) return null;
  if (lag === 0) return valuation;
  if (venues.some(venue => !Object.hasOwn(sessionWindows,venue))) return null;
  const unique = [...new Set(venues)] as SessionVenue[];
  const cursor = new Date(valuation + "T00:00:00Z");
  while (lag > 0) {
    cursor.setUTCDate(cursor.getUTCDate()+1);
    const day = cursor.toISOString().slice(0,10);
    if (!isSessionDate(day)) return null;
    if (day < evidence.effectiveFrom) {
      if (!covered(unique,day)) return null;
      if (cursor.getUTCDay()%6 && !unique.some(v => marketCalendars.get(v)?.closed.has(day))) lag--;
      continue;
    }
    if (cursor.getUTCDay()%6 === 0) continue;
    const joint = jointSessionStatus(unique,day,evidence.sessions);
    if (joint === "PENDING") return null;
    if (joint === "OPEN") lag--;
  }
  return cursor.toISOString().slice(0,10);
}

/** Keep the next unreported valuation in view as the snapshot horizon advances.
 * Manual funds have no backlog. Show their latest mature date or the first one still waiting. */
export function fundValuationDate(venues: string[], through: string, lag: number, evidence: FundSessions,
  latestNav?: string | null) {
  if (latestNav) {
    const next = publicationDate(venues,latestNav,1,evidence);
    return next && next <= through ? next : null;
  }
  const byDay = new Map<string,FundSessions["sessions"]>();
  for (const row of evidence.sessions) {
    const day = row.session_date;
    if (day < evidence.effectiveFrom || day > through || !venues.includes(row.exchange)) continue;
    const rows = byDay.get(day) ?? [];
    rows.push(row);
    byDay.set(day,rows);
  }
  const open = [...byDay.keys()].sort().filter(day => new Date(day).getUTCDay()%6 &&
    jointSessionStatus(venues as SessionVenue[],day,byDay.get(day)!) === "OPEN");
  return open[Math.max(0,open.length-1-lag)] ?? null;
}

/** Joint publication days are planning evidence only. A delayed NAV never authorizes carry. */
export function resolveMarketCalendar(target: CalendarTarget, date: string, evidence?: FundSessions) {
  const venues = calendarVenues(target);
  if (evidence && date >= evidence.effectiveFrom && target.assetType === "mutual_fund" && venues.length) {
    const rows = evidence.sessions.filter(s => s.session_date === date && venues.includes(s.exchange));
    const closures = rows.filter(s => s.status === "CLOSED").map(s => s.exchange);
    const complete = jointSessionStatus(venues as SessionVenue[],date,rows) !== "PENDING";
    const manual = target.priceSource === "kernel_estimate";
    const expected = publicationDate(venues,date,target.pricePublicationLag ?? 0,evidence);
    return { venues, complete, closures, calendarVersion, previousOpen:null, requiredClose:null,
      expectedPublication: { date:expected, time:manual || !expected ? null : "19:00",
        zone:"Pacific/Auckland",manual } };
  }
  const complete = covered(venues, date);
  const closures = complete ? venues.filter(v => marketCalendars.get(v)?.closed.has(date)) : [];
  const fund = target.assetType === "mutual_fund";
  const eligible = fund && venues.length > 0 && complete && !closures.length && new Date(date + "T00:00:00Z").getUTCDay() % 6;
  const lag = target.pricePublicationLag ?? 0;
  const expectedDate = !eligible ? null : evidence ? publicationDate(venues,date,lag,evidence)
    : walkSessions(venues,date,lag,1);
  return {
    venues, complete, closures, calendarVersion,
    previousOpen: closures.length ? walkSessions(venues, date, 1, -1) : null,
    requiredClose: fund ? null : listedClosure(target.priceSource, venues[0] ?? null, date),
    expectedPublication: expectedDate || (evidence && eligible)
      ? { date: expectedDate, time: expectedDate ? "19:00" : null, zone: "Pacific/Auckland" } : null
  };
}

export function calendarStatus(venue: string, date: string, products: string[]) {
  const schedule = marketCalendars.get(venue);
  const remaining = schedule ? (Date.parse(schedule.through) - Date.parse(date)) / 86400000 : null;
  const urgency: "gap"|"critical"|"urgent"|"due"|"review"|"current" = !schedule || remaining === null || remaining < 0 || date < schedule.from ? "gap"
    : remaining <= 7 ? "critical" : remaining <= 30 ? "urgent" : remaining <= 60 ? "due"
    : date.slice(5) >= "10-01" && schedule.through.slice(0,4) === date.slice(0,4) ? "review" : "current";
  const annualUpdate = date.slice(5) >= "11-01" && schedule?.through.slice(0,4) === date.slice(0,4);
  return { venue, products, remaining, annualUpdate, urgency, version: calendarVersion, source: schedule?.source,
    reviewed: schedule?.reviewed, through: schedule?.through };
}
export type CalendarStatus = ReturnType<typeof calendarStatus>;


export const historicalRuleVersion = "160-v1";
export const kernelClosureDate = "2026-10-26";
export const nasdaqFundClosureDate = "2026-11-26";

const historicalListings: Record<string, Record<string, string>> = {
  "2026-05-25": { US: "2026-05-22" },
  "2026-06-19": { US: "2026-06-18", SZSE: "2026-06-18" },
  "2026-07-03": { US: "2026-07-02" },
  "2026-08-31": { LSE: "2026-08-28" },
  "2026-09-07": { US: "2026-09-04" },
  "2026-09-25": { SZSE: "2026-09-24" },
  ...Object.fromEntries(["01","02","05","06","07"].map(day => ["2026-10-" + day, { SZSE: "2026-09-30" }])),
  [nasdaqFundClosureDate]: { US: "2026-11-25" }
};
export const historicalClosureDates = [...Object.keys(historicalListings), kernelClosureDate].sort();

export function historicalListingCandidate(target: CalendarTarget, date: string) {
  const [venue] = calendarVenues(target);
  if (!venue || target.assetType === "mutual_fund") return null;
  const expected = historicalListings[date]?.[["NASDAQ","NYSE_ARCA"].includes(venue) ? "US" : venue];
  return expected && previousOpenForClosure(venue, date) === expected ? expected : null;
}
