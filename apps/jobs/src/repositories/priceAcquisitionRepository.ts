import { isFundRockPublishedNavInstrument, type CalendarTarget, type CreateInstrumentPriceInput, type CurrencyCode, type PriceSource } from "@family-ledger/shared";
import { getSupabaseAdmin } from "../db/supabaseServer";

export interface PriceAcquisitionIdentity {
  source: string;
  instrumentId: string;
  queryKind: "latest_quote" | "daily_history";
  targetDate?: string;
}
export interface PriceAcquisitionLease extends PriceAcquisitionIdentity {
  targetDate: string;
  leaseToken: string;
  attempts: number;
}
export interface DuePriceGap extends PriceAcquisitionIdentity {
  sessionRevision?: number;
  calendarTarget?: CalendarTarget;
  targetDate: string;
  sourceSymbol: string;
  currency: CurrencyCode;
  sourceExchange: string | null;
}
interface AcquisitionRow {
  source: string; instrument_id: string; query_kind: "latest_quote" | "daily_history";
  target_date: string; lease_token: string; attempts: number;
}
function identity(input: PriceAcquisitionIdentity) {
  if (input.queryKind === "daily_history" && !input.targetDate) throw new Error("Historical acquisition date is required.");
  return { source: input.source, instrument_id: input.instrumentId, query_kind: input.queryKind, target_date: input.targetDate ?? "1970-01-01" };
}
export async function ensurePriceAcquisition(input: PriceAcquisitionIdentity): Promise<void> {
  const db = await getSupabaseAdmin();
  const { error } = await db.rpc("ensure_price_acquisition", identity(input));
  if (error) throw new Error("Failed to queue price acquisition.");
}
export async function claimPriceAcquisition(input: PriceAcquisitionIdentity & { leaseSeconds?: number; force?: boolean }): Promise<PriceAcquisitionLease | null> {
  const db = await getSupabaseAdmin();
  const { data, error } = await db.rpc("claim_price_acquisition", { ...identity(input), lease_seconds: input.leaseSeconds ?? 120, force_retry: input.force ?? false }).returns<AcquisitionRow[]>();
  if (error) throw new Error("Failed to claim price acquisition.");
  const row = Array.isArray(data) ? data[0] as AcquisitionRow | undefined : undefined;
  return row ? { source: row.source, instrumentId: row.instrument_id, queryKind: row.query_kind, targetDate: row.target_date, leaseToken: row.lease_token, attempts: row.attempts } : null;
}
export async function completePriceAcquisition(input: {
  listing?: DuePriceGap;
  leaseToken: string; status: "success" | "unavailable" | "unsupported" | "failed";
  reason?: string; retryAfterSeconds?: number; prices?: CreateInstrumentPriceInput[];
}): Promise<boolean> {
  const db = await getSupabaseAdmin();
  const listing = input.listing;
  const { data, error } = await db.rpc(listing ? "complete_listed_acquisition" : "complete_price_acquisition", {
    ...(listing ? {expected_symbol:listing.sourceSymbol,expected_currency:listing.currency,
      expected_exchange:listing.sourceExchange,expected_session:listing.sessionRevision} : {}),
    lease_token: input.leaseToken, outcome: input.status, reason: input.reason ?? null, retry_after_seconds: input.retryAfterSeconds ?? 0, prices: input.prices ?? [] });
  if (error) throw new Error("Failed to save price acquisition outcome.");
  return data === true;
}
/** Mirror list_due_price_gaps ordering and eligibility, paging past its 500-row ceiling.
 * The existing claim RPC still checks leases and cooldown against the database clock. */
export async function listDuePriceGaps(input: { throughDate: string; asOf: string; offset: number; limit: number }) {
  const db = await getSupabaseAdmin();
  const { data, error } = await db.from("price_acquisition_state")
    .select("source,instrument_id,target_date,instruments!inner(asset_type,underlying_exchange,price_publication_lag,price_source,price_source_symbol,currency,price_source_exchange,exchange)")
    .eq("query_kind", "daily_history").lte("target_date", input.throughDate).in("status", ["pending","retry"])
    .lte("next_attempt_at", input.asOf).or("lease_expires_at.is.null,lease_expires_at.lte." + input.asOf)
    .eq("instruments.price_update_enabled", true).not("instruments.price_source_symbol", "is", null)
    .order("next_attempt_at").order("last_attempt_at", {nullsFirst:true}).order("target_date").order("source").order("instrument_id")
    .range(input.offset, input.offset + input.limit - 1).returns<Array<{
      source: string; instrument_id: string; target_date: string;
      instruments: {asset_type:string; underlying_exchange:string|null; price_publication_lag:number; price_source: PriceSource; price_source_symbol: string; currency: CurrencyCode; price_source_exchange: string | null; exchange: string | null};
    }>>();
  if (error) throw new Error("Failed to list due price gaps.");
  const rows: DuePriceGap[] = [];
  const cutovers = new Map<string,string>();
  if (data?.some(row => row.source === "kernel_estimate")) {
    const states = await db.from("kernel_nta_refresh_state").select("instrument_id,foundation_from").not("foundation_from","is",null);
    if (states.error) throw new Error("Kernel reference state unavailable.");
    for (const s of states.data) cutovers.set(s.instrument_id,s.foundation_from);
  }
  for (const row of data ?? []) {
    const cutover = cutovers.get(row.instrument_id);
    if (row.source === "kernel_estimate" && cutover && row.target_date >= cutover) continue;
    const target = row.instruments;
    const fund = isFundRockPublishedNavInstrument({priceSource:target.price_source, priceSourceSymbol:target.price_source_symbol});
    if (row.source !== (fund ? "fundrock" : target.price_source)) continue;
    rows.push({source:row.source, instrumentId:row.instrument_id, queryKind:"daily_history", targetDate:row.target_date,
      calendarTarget: { assetType: target.asset_type, exchange: target.exchange, priceSource: target.price_source,
        priceSourceSymbol: target.price_source_symbol, priceSourceExchange: target.price_source_exchange,
        priceUpdateEnabled: true, pricePublicationLag: target.price_publication_lag, underlyingExchange: target.underlying_exchange },
      sourceSymbol:target.price_source_symbol, currency:target.currency, sourceExchange:target.price_source_exchange ?? target.exchange});
  }
  return {rows, hasMore:data?.length === input.limit};
}

export async function countUnresolvedPriceGaps(input: { throughDate: string }): Promise<{ pending: number; needsAttention: number }> {
  const db = await getSupabaseAdmin();
  const count = async (statuses: string[]) => {
    const { count: total, error } = await db.from("price_acquisition_state").select("source", { count: "exact", head: true })
      .eq("query_kind", "daily_history").lte("target_date", input.throughDate).in("status", statuses);
    if (error) throw new Error("Failed to count unresolved price gaps.");
    return total ?? 0;
  };
  const [pending, needsAttention] = await Promise.all([count(["pending", "retry"]), count(["needs_attention"])]);
  return { pending, needsAttention };
}

export async function loadFundSessions() {
  const db = await getSupabaseAdmin();
  const {data,error} = await db.rpc("fund_session_evidence");
  if (error) throw new Error("Fund session evidence unavailable.");
  return (data ?? undefined) as import("@family-ledger/shared").FundSessions | undefined;
}

export async function listMarketChecks(date:string,venue:string,actor:string|null,followUp:boolean) {
  const db = await getSupabaseAdmin();
  const {data,error} = await db.rpc("market_check_targets",{day_date:date,requested:venue,actor,follow_up:followUp});
  if (error || !Array.isArray(data)) throw new Error("Market check targets unavailable.");
  return data as {exchange:import("@family-ledger/shared").SessionVenue;session_date:string;attempt:number;
    revision:number;predecessor:string|null;arca_disputed:boolean;rule_version:"listed-v1"|"comparison-v1"}[];
}

export async function hasMarketSession(exchange: string, date: string, signal: AbortSignal) {
  const db = await getSupabaseAdmin();
  const { data, error } = await db.from("market_sessions").select("revision")
    .eq("exchange", exchange).eq("session_date", date).abortSignal(signal);
  if (error || !data) throw new Error("Market session lookup failed.");
  return data.length > 0;
}

export async function listSessionRechecks(through: string) {
  const db = await getSupabaseAdmin();
  const {data,error} = await db.rpc("listed_session_rechecks",{through_day:through});
  if (error || !Array.isArray(data)) throw new Error("Session rechecks unavailable.");
  return data as import("../services/sessionComparison").InferredRecheck[];
}

export async function saveSessionRecheck(observation: object, expectedRevision: number) {
  const db = await getSupabaseAdmin();
  const {error} = await db.rpc("record_market_session",{observation,expected_revision:expectedRevision});
  if (error) throw new Error("Session recheck was not saved.");
}

export async function retryHistoricalPriceGaps(): Promise<void> {
  const db = await getSupabaseAdmin();
  const { error } = await db.rpc("retry_historical_price_gaps");
  if (error) throw new Error("Failed to request historical price retry.");
}
