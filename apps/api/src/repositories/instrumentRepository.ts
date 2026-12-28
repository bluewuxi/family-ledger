import { readAllRows } from "./readAllRows";
import { ApiRequestError } from "../utils/apiError";
import { isSelectedAccountRequest } from "../auth/accountAccessContext";
import { logDependencyError } from "../utils/errorLogging";
import { INSTRUMENT_SHORT_NAME_MAX_LENGTH, type CreateInstrumentInput, type Instrument, type UpdateInstrumentInput } from "@family-ledger/shared";
import { getSupabaseAdmin } from "../db/supabaseServer";

interface InstrumentRow {
  id: string;
  symbol: string | null;
  name: string;
  short_name: string;
  description: string | null;
  market_region: Instrument["marketRegion"];
  exchange: string | null;
  currency: Instrument["currency"];
  asset_type: Instrument["assetType"];
  isin: string | null;
  provider: string | null;
  price_source: Instrument["priceSource"];
  price_source_symbol: string | null;
  underlying_exchange: string | null;
  price_publication_lag: number;
  price_source_exchange: string | null;
  active: boolean;
  price_update_enabled: boolean;
  price_update_priority: number;
  source_url: string | null;
  source_checked_at: string | null;
  created_by_user_id: string | null;
  updated_by_user_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export class InstrumentNotFoundError extends Error {
  override readonly name = "InstrumentNotFoundError";
  constructor() {
    super("Instrument was not found.");
  }
}

export class InstrumentDuplicateError extends Error {
  override readonly name = "InstrumentDuplicateError";
  constructor() {
    super("An instrument with the same market, exchange, and symbol already exists.");
  }
}

export class InstrumentInUseError extends Error {
  override readonly name = "InstrumentInUseError";
  constructor() {
    super("Instrument cannot be deleted because it has transaction or price history.");
  }
}

export async function listInstruments(): Promise<Instrument[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await readAllRows(supabase
    .from("instruments")
    .select(instrumentSelect)
    .order("market_region", { ascending: true })
    .order("exchange", { ascending: true })
    .order("symbol", { ascending: true })
    .order("name", { ascending: true }).order("id").returns<InstrumentRow[]>());

  if (error) {
    logDependencyError("instrumentRepository.listInstruments", error, []);
    throw new Error("Failed to list instruments.");
  }

  return (data as unknown as InstrumentRow[]).map(mapInstrumentRow);
}

export async function findInstrumentById(id: string): Promise<Instrument | null> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("instruments")
    .select(instrumentSelect)
    .eq("id", id)
    .maybeSingle<InstrumentRow>();

  if (error) {
    logDependencyError("instrumentRepository.findInstrumentById", error, []);
    throw new Error("Failed to find instrument.");
  }

  return data ? mapInstrumentRow(data) : null;
}

function throwDuplicateInstrument(message: string): never {
  if (message.includes("instruments_unique_cash_currency")) {
    throw new ApiRequestError("VALIDATION_ERROR", "该币种已有现金标的。如已停用，请重新启用原标的。", 400,
      { reason: "CASH_CURRENCY_DUPLICATE" });
  }
  throw new InstrumentDuplicateError();
}

export async function createInstrument(input: CreateInstrumentInput, userId: string): Promise<Instrument> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("instruments")
    .insert({
      ...toInstrumentRow(input),
      created_by_user_id: userId,
      updated_by_user_id: userId
    })
    .select(instrumentSelect)
    .single<InstrumentRow>();

  if (error) {
    logDependencyError("instrumentRepository.createInstrument", error, ["23505"]);
    if (error.code === "23505") {
      throwDuplicateInstrument(error.message);
    }

    throw new Error("Failed to create instrument.");
  }

  return mapInstrumentRow(data);
}

export async function updateInstrument(
  id: string,
  input: UpdateInstrumentInput,
  userId: string
): Promise<Instrument> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("instruments")
    .update({
      ...toInstrumentUpdateRow(input),
      updated_by_user_id: userId
    })
    .eq("id", id)
    .select(instrumentSelect)
    .maybeSingle<InstrumentRow>();

  if (error) {
    logDependencyError("instrumentRepository.updateInstrument", error, ["23505", "23514", "40001"]);
    if(error.code === "23514") throw new ApiRequestError("VALIDATION_ERROR", "请先移除证券的分组，再修改为现金类型。", 400, { reason: "CLASSIFIED_INSTRUMENT_CASH" });
    if(error.code === "40001") throw new ApiRequestError("CONFLICT", "证券或分组已变化，请刷新后重试。", 409, { reason: "LEDGER_REVISION_CONFLICT" });
    if (error.code === "23505") {
      throwDuplicateInstrument(error.message);
    }

    throw new Error("Failed to update instrument.");
  }

  if (!data) {
    throw new InstrumentNotFoundError();
  }

  return mapInstrumentRow(data);
}

export async function deleteInstrument(id: string): Promise<void> {
  const supabase = await getSupabaseAdmin();
  const [transactionReference, priceReference] = await Promise.all([
    supabase.from("transactions").select("id").eq("instrument_id", id).limit(1).maybeSingle<{ id: string }>(),
    supabase.from("instrument_prices").select("id").eq("instrument_id", id).limit(1).maybeSingle<{ id: string }>()
  ]);

  if (transactionReference.error || priceReference.error) {
    logDependencyError("instrumentRepository.deleteInstrument", transactionReference.error, []); logDependencyError("instrumentRepository.deleteInstrument", priceReference.error, []);
    throw new Error("Failed to check instrument usage.");
  }

  if (transactionReference.data || priceReference.data) {
    throw new InstrumentInUseError();
  }

  const { data, error } = await supabase
    .from("instruments")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (error) {
    logDependencyError("instrumentRepository.deleteInstrument", error, ["23503"]);
    if (error.code === "23503") {
      throw new InstrumentInUseError();
    }

    throw new Error("Failed to delete instrument.");
  }

  if (!data) {
    throw new InstrumentNotFoundError();
  }
}

const instrumentSelect = [
  "id",
  "symbol",
  "name",
  "short_name",
  "description",
  "market_region",
  "exchange",
  "currency",
  "asset_type",
  "isin",
  "provider",
  "price_source",
  "price_source_symbol",
  "underlying_exchange", "price_publication_lag", "price_source_exchange",
  "active",
  "price_update_enabled",
  "price_update_priority",
  "source_url",
  "source_checked_at",
  "created_by_user_id",
  "updated_by_user_id",
  "notes",
  "created_at",
  "updated_at"
].join(", ");

function mapInstrumentRow(row: InstrumentRow): Instrument {
  const selected = isSelectedAccountRequest();
  if (selected) row = { ...row, notes: null, description: null, source_url: null, created_by_user_id: null, updated_by_user_id: null };
  return {
    id: row.id,
    symbol: row.symbol,
    name: row.name,
    shortName: row.short_name,
    description: row.description,
    marketRegion: row.market_region,
    exchange: row.exchange,
    currency: row.currency,
    assetType: row.asset_type,
    isin: row.isin,
    provider: row.provider,
    priceSource: row.price_source,
    priceSourceSymbol: row.price_source_symbol,
    ...(!selected && { underlyingExchange: row.underlying_exchange, pricePublicationLag: row.price_publication_lag }),
    priceSourceExchange: row.price_source_exchange,
    active: row.active,
    priceUpdateEnabled: row.price_update_enabled,
    priceUpdatePriority: row.price_update_priority,
    sourceUrl: row.source_url,
    sourceCheckedAt: row.source_checked_at,
    createdByUserId: row.created_by_user_id,
    updatedByUserId: row.updated_by_user_id,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toInstrumentRow(input: CreateInstrumentInput) {
  return {
    symbol: input.symbol ?? null,
    name: input.name,
    short_name: input.shortName ?? fallbackShortName(input.symbol, input.name),
    description: input.description ?? null,
    market_region: input.marketRegion,
    exchange: input.exchange ?? null,
    currency: input.currency,
    asset_type: input.assetType,
    isin: input.isin ?? null,
    provider: input.provider ?? null,
    price_source: input.priceSource,
    price_source_symbol: input.priceSourceSymbol ?? null,
    underlying_exchange: input.underlyingExchange ?? null,
    price_publication_lag: input.pricePublicationLag ?? 0,
    price_source_exchange: input.priceSourceExchange ?? null,
    active: input.active ?? true,
    price_update_enabled: input.priceUpdateEnabled,
    price_update_priority: input.priceUpdatePriority,
    source_url: input.sourceUrl ?? null,
    source_checked_at: input.sourceCheckedAt ?? null,
    notes: input.notes ?? null
  };
}

function toInstrumentUpdateRow(input: UpdateInstrumentInput) {
  return {
    ...(input.symbol !== undefined ? { symbol: input.symbol } : {}),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.shortName !== undefined ? { short_name: input.shortName } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.marketRegion !== undefined ? { market_region: input.marketRegion } : {}),
    ...(input.exchange !== undefined ? { exchange: input.exchange } : {}),
    ...(input.currency !== undefined ? { currency: input.currency } : {}),
    ...(input.assetType !== undefined ? { asset_type: input.assetType } : {}),
    ...(input.isin !== undefined ? { isin: input.isin } : {}),
    ...(input.provider !== undefined ? { provider: input.provider } : {}),
    ...(input.priceSource !== undefined ? { price_source: input.priceSource } : {}),
    ...(input.priceSourceSymbol !== undefined ? { price_source_symbol: input.priceSourceSymbol } : {}),
    ...(input.underlyingExchange !== undefined ? { underlying_exchange: input.underlyingExchange } : {}),
    ...(input.pricePublicationLag !== undefined ? { price_publication_lag: input.pricePublicationLag } : {}),
    ...(input.priceSourceExchange !== undefined ? { price_source_exchange: input.priceSourceExchange } : {}),
    ...(input.active !== undefined ? { active: input.active } : {}),
    ...(input.priceUpdateEnabled !== undefined ? { price_update_enabled: input.priceUpdateEnabled } : {}),
    ...(input.priceUpdatePriority !== undefined ? { price_update_priority: input.priceUpdatePriority } : {}),
    ...(input.sourceUrl !== undefined ? { source_url: input.sourceUrl } : {}),
    ...(input.sourceCheckedAt !== undefined ? { source_checked_at: input.sourceCheckedAt } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {})
  };
}

function fallbackShortName(symbol: string | null | undefined, name: string): string {
  return (symbol ?? name).trim().slice(0, INSTRUMENT_SHORT_NAME_MAX_LENGTH);
}
