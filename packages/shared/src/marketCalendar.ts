/** Only flag a newer eligible NAV after its evening collection window. */
export function isFoundationOverdue(latest: string | null | undefined, exchange: string | null | undefined,
  lag: number | undefined, now: Date): boolean {
  if (!latest) return true;
  if (!exchange || lag === undefined) return false;
  const local = new Intl.DateTimeFormat("en-CA", {timeZone:"Pacific/Auckland",year:"numeric",month:"2-digit",
    day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const part = (type: string) => local.find(p => p.type === type)?.value;
  const today = [part("year"),part("month"),part("day")].join("-");
  const venues = ["NZX",exchange];
  const next = walkSessions(venues,latest,1,1);
  const due = next && walkSessions(venues,next,lag,1);
  return Boolean(due && (due < today || (due === today && Number(part("hour")) >= 21)));
}

/** The suffix is the Scheduler instant in canonical UTC milliseconds. */
export const snapshotEventPrefix = "snapshot:";

export interface SnapshotCoverage {
  through: string;
  available: number;
  pending: number;
  missing: number;
  earliestGap: string | null;
  latestAvailable: string | null;
  calendars?: CalendarStatus[];
  publications?: { name: string; date: string; time: string; zone: string; lag: number }[];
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

export function previousOpenForClosure(venue: string, date: string): string | null {
  const schedule = marketCalendars.get(venue);
  if (!schedule?.closed.has(date)) return null;
  return walkSessions([venue], date, 1, -1);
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

/** Joint publication days are planning evidence only. A delayed NAV never authorizes carry. */
export function resolveMarketCalendar(target: CalendarTarget, date: string) {
  const venues = calendarVenues(target);
  const complete = covered(venues, date);
  const closures = complete ? venues.filter(v => marketCalendars.get(v)?.closed.has(date)) : [];
  const fund = target.assetType === "mutual_fund";
  const expectedDate = fund && !closures.length && new Date(date + "T00:00:00Z").getUTCDay() % 6
    ? walkSessions(venues, date, target.pricePublicationLag ?? 0, 1) : null;
  return {
    venues, complete, closures, calendarVersion,
    previousOpen: closures.length ? walkSessions(venues, date, 1, -1) : null,
    requiredClose: fund ? null : listedClosure(target.priceSource, venues[0] ?? null, date),
    expectedPublication: expectedDate ? { date: expectedDate, time: "19:00", zone: "Pacific/Auckland" } : null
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
