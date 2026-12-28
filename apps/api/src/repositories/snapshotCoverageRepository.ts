import { type FundSessions, snapshotEventPrefix, type SnapshotCoverage } from "@family-ledger/shared";
import { getSupabaseAdmin } from "../db/supabaseServer";
import { readAllRows } from "./readAllRows";

interface Target {
  asset_type: string; name: string; underlying_exchange: string | null; price_publication_lag: number; price_source_symbol: string | null;
  id: string; price_source: string; price_source_exchange: string | null; exchange: string | null; price_update_enabled: boolean;
}
interface Attempt { id: string; trigger_request_id: string; status: string; records_inserted: number }

/** Pages are ordered by canonical UTC event key, then newest attempt first.
 * Stop at the next event, even when the latest event spans multiple pages. */
export async function readLatestScheduledEvent(
  page: (from: number, to: number) => Promise<Attempt[]>
): Promise<SnapshotCoverage["event"]> {
  const size = 50;
  const ids = new Set<string>();
  let event: SnapshotCoverage["event"] = null;
  for (let offset = 0; ; offset += size) {
    const rows = await page(offset, offset + size - 1);
    for (const row of rows) {
      const key = row.trigger_request_id;
      if (!key.startsWith(snapshotEventPrefix)) continue;
      const time = key.slice(snapshotEventPrefix.length);
      const instant = new Date(time);
      if (time.length !== 24 || !Number.isFinite(instant.getTime()) || instant.toISOString() !== time) continue;
      if (event && event.time !== time) return event;
      event ??= {time, attempts:0, status:row.status, processed:row.records_inserted};
      ids.add(row.id);
      event.attempts = ids.size;
    }
    if (rows.length < size) return event;
  }
}

/** Global maintenance data. The route denies selected account access before reading. */
export async function readCoverageInputs(through: string) {
  const db = await getSupabaseAdmin();
  const [funds, first, headers, pending, targets, gaps, event] = await Promise.all([
    db.rpc("fund_session_evidence"),
    db.from("transactions").select("trade_date").lte("trade_date",through).order("trade_date").limit(1),
    readAllRows(db.from("portfolio_snapshot_headers").select("snapshot_date,is_available").lte("snapshot_date", through)
      .order("snapshot_date").returns<{snapshot_date:string;is_available:boolean}[]>()),
    readAllRows(db.from("snapshot_pending_dates").select("snapshot_date").lte("snapshot_date", through)
      .order("snapshot_date").returns<{snapshot_date:string}[]>()),
    readAllRows(db.from("instruments").select("id,name,asset_type,underlying_exchange,price_publication_lag,price_source_symbol,price_source,price_source_exchange,exchange,price_update_enabled")
      .order("id").returns<Target[]>()),
    readAllRows(db.from("price_acquisition_state").select("instrument_id,target_date,source,reason").eq("query_kind","daily_history")
      .neq("status","resolved").lte("target_date",through).order("target_date").order("source").order("instrument_id")
      .returns<{instrument_id:string;target_date:string;source:string;reason:string|null}[]>()),
    readLatestScheduledEvent(async (from, to) => {
      const {data, error} = await db.from("job_runs").select("id,trigger_request_id,status,records_inserted")
        .eq("job_name","generate-portfolio-snapshots").eq("trigger_source","schedule")
        .like("trigger_request_id", snapshotEventPrefix + "%")
        .order("trigger_request_id",{ascending:false}).order("job_started_at",{ascending:false})
        .order("created_at",{ascending:false}).order("id",{ascending:false})
        .range(from, to).returns<Attempt[]>();
      if (error) throw new Error("Failed to read scheduled snapshot attempts.");
      return data ?? [];
    })
  ]);
  if ([funds, first, headers, pending, targets, gaps].some(r=>r.error)) throw new Error("Failed to read snapshot coverage.");
  return { first: first.data?.[0]?.trade_date as string | undefined, headers:headers.data, pending:pending.data,
    targets:targets.data, gaps:gaps.data, event, ...(funds.data ? { funds: funds.data as FundSessions } : {}) };
}
