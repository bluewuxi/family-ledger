/** The suffix is the Scheduler instant in canonical UTC milliseconds. */
export const snapshotEventPrefix = "snapshot:";

export interface SnapshotCoverage {
  through: string;
  available: number;
  pending: number;
  missing: number;
  earliestGap: string | null;
  latestAvailable: string | null;
  calendarsDue: string[];
  expectedClosures: number;
  labeledClosures: number;
  otherRequests: number;
  event: { time: string; attempts: number; status: string; processed: number } | null;
}

/** Only verified full-day sessions. Publication eligibility is separate from calendar evidence. */
export const calendarVersion = "2026-12-14.1";
export const closurePolicyStart = "2026-12-20";
const reviewed = "2026-12-14";
const us = [
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"
];

function calendar(from: string, through: string, source: string, dates: string[]) {
  const closed = new Set(dates);
  if (closed.size !== dates.length || dates.some(d => d < from || d > through ||
      new Date(d + "T00:00:00Z").toISOString().slice(0, 10) !== d)) throw new Error("Invalid exchange calendar");
  return { from, through, source, reviewed, closed };
}
export const marketCalendars = new Map([
  ["NASDAQ", calendar("2026-01-01", "2027-12-31", "https://www.nasdaq.com/market-activity/stock-market-holiday-schedule", us)],
  ["NYSE_ARCA", calendar("2026-01-01", "2027-12-31", "https://www.nyse.com/trade/hours-calendars", us)],
  ["LSE", calendar("2026-08-28", "2027-12-31", "https://www.londonstockexchange.com/en/resources/markets-products/business-days", [
    "2026-08-31", "2026-12-25", "2026-12-28", "2027-01-01", "2027-03-26", "2027-03-29",
    "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28"
  ])],
  ["NZX", calendar("2026-12-20", "2027-12-31", "https://announcements.nzx.com/attachment/482895.pdf", [
    "2026-12-25", "2026-12-28", "2027-01-01", "2027-01-04", "2027-02-08", "2027-03-26", "2027-03-29",
    "2027-04-26", "2027-06-07", "2027-06-25", "2027-10-25", "2027-12-27", "2027-12-28"
  ])],
  ["SZSE", calendar("2026-01-01", "2026-12-31", "https://www.szse.cn/disclosure/notice/general/t20251222_618087.html", [
    "2026-01-01", "2026-01-02", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-02-23",
    "2026-04-06", "2026-05-01", "2026-05-04", "2026-05-05", "2026-06-19", "2026-09-25",
    "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07"
  ])]
]);

export function previousOpenForClosure(venue: string, date: string): string | null {
  const schedule = marketCalendars.get(venue);
  if (!schedule?.closed.has(date)) return null;
  const cursor = new Date(date + "T00:00:00Z");
  for (;;) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    const day = cursor.toISOString().slice(0, 10);
    if (day < schedule.from) return null;
    if (cursor.getUTCDay() % 6 && !schedule.closed.has(day)) return day;
  }
}

/** No inference from public holidays, underlying assets or Kernel's proxy venue. */
export function listedClosure(source: string, venue: string | null, date: string): string | null {
  if (!venue || date < closurePolicyStart) return null;
  if (source !== (venue === "SZSE" ? "eastmoney" : "yahoo_finance")) return null;
  return previousOpenForClosure(venue, date);
}
