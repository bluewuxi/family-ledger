import { getAppBusinessDate, resolveMarketCalendar, calendarStatus, type SnapshotCoverage } from "@family-ledger/shared";
import { readCoverageInputs } from "../repositories/snapshotCoverageRepository";
import { getSnapshotWriteRevision } from "../repositories/portfolioSnapshotRepository";

export function summarizeCoverage(through: string, data: Awaited<ReturnType<typeof readCoverageInputs>>, businessDate = through): SnapshotCoverage {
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
  coverage.publications = [];
  const products = new Map<string, string[]>();
  const targets = new Map(data.targets.map(t => {
    const target = { assetType: t.asset_type, exchange: t.exchange, priceSource: t.price_source,
      priceSourceSymbol: t.price_source_symbol, priceSourceExchange: t.price_source_exchange,
      priceUpdateEnabled: t.price_update_enabled, underlyingExchange: t.underlying_exchange,
      pricePublicationLag: t.price_publication_lag };
    const rule = resolveMarketCalendar(target, through);
    if (rule.expectedPublication) coverage.publications?.push({ name:t.name, lag:t.price_publication_lag, ...rule.expectedPublication });
    const fallback = target.priceSourceExchange ?? target.exchange ?? target.priceSource;
    const automatic = target.priceUpdateEnabled && ["yahoo_finance","eastmoney","custom","kernel_estimate"].includes(target.priceSource);
    for (const venue of rule.venues.length ? rule.venues : automatic ? ["? " + fallback] : []) {
      products.set(venue, [...(products.get(venue) ?? []), t.name]);
    }
    return [t.id, target] as const;
  }));
  coverage.calendars = Array.from(products, ([venue, names]) => calendarStatus(venue, businessDate, names.sort()))
    .sort((a,b) => (a.remaining ?? -Infinity) - (b.remaining ?? -Infinity));
  coverage.calendarsDue = coverage.calendars.filter(c => c.urgency !== "current").map(c => c.venue).sort();
  for (const row of data.gaps) {
    const t = targets.get(row.instrument_id);
    if (t && t.priceSource === row.source && resolveMarketCalendar(t,row.target_date).requiredClose) coverage.expectedClosures++;
    else if (row.reason === "USER_CONFIRMED_MARKET_CLOSURE") coverage.labeledClosures++;
    else coverage.otherRequests++;
  }
  return coverage;
}

export async function getSnapshotCoverage() {
  const businessDate = getAppBusinessDate();
  const through = new Date(Date.parse(businessDate)-86400000).toISOString().slice(0,10);
  const revision = await getSnapshotWriteRevision();
  const inputs = await readCoverageInputs(through);
  if (revision !== await getSnapshotWriteRevision()) return null;
  return summarizeCoverage(through, inputs, businessDate);
}
