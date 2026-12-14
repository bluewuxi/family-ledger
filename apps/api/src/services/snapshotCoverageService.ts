import { getAppBusinessDate, listedClosure, marketCalendars, type SnapshotCoverage } from "@family-ledger/shared";
import { readCoverageInputs } from "../repositories/snapshotCoverageRepository";
import { getSnapshotWriteRevision } from "../repositories/portfolioSnapshotRepository";

export function summarizeCoverage(through: string, data: Awaited<ReturnType<typeof readCoverageInputs>>): SnapshotCoverage {
  const available = new Set(data.headers.filter(h=>h.is_available).map(h=>h.snapshot_date));
  const pending = new Set(data.pending.map(p=>p.snapshot_date));
  const coverage: SnapshotCoverage = {through, available:0, pending:0, missing:0, latestAvailable:null, earliestGap:null,
    expectedClosures:0, labeledClosures:0, otherRequests:0, calendarsDue:[], event:data.event };
  if (data.first) {
    const end = Date.parse(through);
    for (let time=Date.parse(data.first); time<=end; time+=86400000) {
      const date = new Date(time).toISOString().slice(0,10);
      if (pending.has(date) && available.has(date)) throw new Error("Conflicting snapshot state.");
      if (available.has(date)) { coverage.available++; coverage.latestAvailable = date; }
      else {
        coverage.earliestGap ??= date;
        if (pending.has(date)) coverage.pending++;
        else coverage.missing++;
      }
    }
  }
  const venues = new Set<string>();
  const targets = new Map(data.targets.map(t=>[t.id,t]));
  for (const t of data.targets) {
    if (!t.price_update_enabled || !["yahoo_finance","eastmoney"].includes(t.price_source)) continue;
    const venue = t.price_source_exchange ?? t.exchange;
    const calendar = venue ? marketCalendars.get(venue) : null;
    if (!calendar || Date.parse(calendar.through) - Date.parse(through) < 61*86400000) venues.add(venue ?? t.price_source);
  }
  coverage.calendarsDue = [...venues].sort();
  for (const row of data.gaps) {
    const t = targets.get(row.instrument_id);
    if (t?.price_update_enabled && t.price_source === row.source && listedClosure(row.source,t.price_source_exchange ?? t.exchange,row.target_date)) coverage.expectedClosures++;
    else if (row.reason === "USER_CONFIRMED_MARKET_CLOSURE") coverage.labeledClosures++;
    else coverage.otherRequests++;
  }
  return coverage;
}

export async function getSnapshotCoverage() {
  const through = new Date(Date.parse(getAppBusinessDate())-86400000).toISOString().slice(0,10);
  const revision = await getSnapshotWriteRevision();
  const inputs = await readCoverageInputs(through);
  if (revision !== await getSnapshotWriteRevision()) return null;
  return summarizeCoverage(through, inputs);
}
