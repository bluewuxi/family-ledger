import type { CreateInstrumentPriceInput, CurrencyCode, InstrumentPriceRecord, PriceSource } from "@family-ledger/shared";
import { MARKET_DATA_SOURCE_DEFINITIONS } from "@family-ledger/shared";
import Decimal from "decimal.js";
import { ensurePriceAcquisition, claimPriceAcquisition, completePriceAcquisition } from "./priceAcquisitionRepository";
import { getSupabaseAdmin } from "../db/supabaseServer";

export interface PriceEnabledInstrument {
  assetType?: string;
  id: string;
  name: string;
  currency: CurrencyCode;
  priceSource: PriceSource;
  priceSourceSymbol: string;
  exchange: string | null;
  underlyingExchange?: string | null;
  pricePublicationLag?: number;
  priceSourceExchange: string | null;
}

interface InstrumentRow {
  asset_type: string;
  id: string;
  name: string;
  currency: CurrencyCode;
  price_source: PriceSource;
  price_source_symbol: string | null;
  exchange: string | null;
  underlying_exchange: string | null;
  price_publication_lag: number;
  price_source_exchange: string | null;
}

interface PriceRow {
  id: string;
  instrument_id: string;
  price_date: string;
  close_price: string;
  currency: CurrencyCode;
  provider: string;
  source_symbol: string | null;
  is_adjusted: boolean;
  is_estimated: boolean;
  fetched_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InsertInstrumentPriceResult {
  record: InstrumentPriceRecord;
  inserted: boolean;
}

export async function listExistingFundRockPrices(inputs: CreateInstrumentPriceInput[]): Promise<InstrumentPriceRecord[]> {
  if (!inputs.length) return [];
  const db = await getSupabaseAdmin();
  const { data, error } = await db.from("instrument_prices").select(priceSelect).eq("provider", "FundRock")
    .in("instrument_id", [...new Set(inputs.map(row => row.instrumentId))])
    .in("price_date", [...new Set(inputs.map(row => row.priceDate))]).returns<PriceRow[]>();
  if (error) throw new Error("Failed to compare published FundRock NAV inputs.");
  return data.map(mapInstrumentPriceRow);
}

export async function listPriceEnabledInstrumentsBySource(input: {
  priceSource: PriceSource;
  sourceSymbols?: string[];
}): Promise<PriceEnabledInstrument[]> {
  if (input.sourceSymbols && input.sourceSymbols.length === 0) {
    return [];
  }

  const supabase = await getSupabaseAdmin();
  let query = supabase
    .from("instruments")
    .select(["id", "name", "asset_type", "currency", "price_source", "price_source_symbol", "exchange", "underlying_exchange", "price_publication_lag", "price_source_exchange"].join(", "))
    .eq("price_source", input.priceSource)
    .eq("active", true)
    .eq("price_update_enabled", true)
    .not("price_source_symbol", "is", null)
    .order("price_update_priority", { ascending: true })
    .order("name", { ascending: true });

  if (input.sourceSymbols) {
    query = query.in("price_source_symbol", input.sourceSymbols);
  }

  const { data, error } = await query.returns<InstrumentRow[]>();

  if (error) {
    throw new Error("Failed to list price-enabled instruments.");
  }

  return data.map(mapInstrumentRow);
}

export async function insertInstrumentPriceIfNotExists(
  input: CreateInstrumentPriceInput
): Promise<InsertInstrumentPriceResult> {
  const supabase = await getSupabaseAdmin();
  const row = toInstrumentPriceInsertRow(input);
  const { data, error } = await supabase
    .from("instrument_prices")
    .insert(row)
    .select(priceSelect)
    .single<PriceRow>();

  if (!error) {
    return { record: mapInstrumentPriceRow(data), inserted: true };
  }

  if (error.code !== "23505") {
    throw new Error("Failed to insert instrument price.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("instrument_prices")
    .select(priceSelect)
    .eq("instrument_id", row.instrument_id)
    .eq("provider", row.provider)
    .eq("price_date", row.price_date)
    .maybeSingle<PriceRow>();

  if (existingError || !existing) {
    throw new Error("Failed to find existing instrument price.");
  }

  const source = MARKET_DATA_SOURCE_DEFINITIONS.find(definition => definition.runProviderName === input.provider);
  if (source && input.fetchedAt && (!existing.fetched_at || Date.parse(input.fetchedAt) > Date.parse(existing.fetched_at))
    && (!new Decimal(existing.close_price).eq(input.closePrice) || existing.is_estimated !== (input.isEstimated ?? false)
      || existing.is_adjusted !== (input.isAdjusted ?? false) || existing.currency !== input.currency)) {
    const identity = { source: source.key, instrumentId: input.instrumentId, queryKind: "daily_history" as const, targetDate: input.priceDate };
    await ensurePriceAcquisition(identity);
    const lease = await claimPriceAcquisition({ ...identity, force: true });
    if (lease && await completePriceAcquisition({ leaseToken: lease.leaseToken, status: "success", prices: [input] })) {
      const { data: corrected, error: correctionError } = await supabase.from("instrument_prices").select(priceSelect).eq("id", existing.id).single<PriceRow>();
      if (correctionError || !corrected) throw new Error("Failed to read corrected source price.");
      return { record: mapInstrumentPriceRow(corrected), inserted: false };
    }
  }
  return { record: mapInstrumentPriceRow(existing), inserted: false };
}

const priceSelect = [
  "id",
  "instrument_id",
  "price_date",
  "close_price",
  "currency",
  "provider",
  "source_symbol",
  "is_adjusted",
  "is_estimated",
  "fetched_at",
  "created_at",
  "updated_at"
].join(", ");

function mapInstrumentRow(row: InstrumentRow): PriceEnabledInstrument {
  if (!row.price_source_symbol) {
    throw new Error("Price-enabled instrument is missing price source symbol.");
  }

  return {
    id: row.id,
    assetType: row.asset_type,
    name: row.name,
    currency: row.currency,
    priceSource: row.price_source,
    priceSourceSymbol: row.price_source_symbol,
    exchange: row.exchange,
    underlyingExchange: row.underlying_exchange,
    pricePublicationLag: row.price_publication_lag,
    priceSourceExchange: row.price_source_exchange
  };
}

function mapInstrumentPriceRow(row: PriceRow): InstrumentPriceRecord {
  return {
    id: row.id,
    instrumentId: row.instrument_id,
    priceDate: row.price_date,
    closePrice: row.close_price,
    currency: row.currency,
    provider: row.provider,
    sourceSymbol: row.source_symbol,
    isAdjusted: row.is_adjusted,
    isEstimated: row.is_estimated,
    fetchedAt: row.fetched_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toInstrumentPriceInsertRow(input: CreateInstrumentPriceInput) {
  return {
    instrument_id: input.instrumentId,
    price_date: input.priceDate,
    close_price: input.closePrice,
    currency: input.currency,
    provider: input.provider,
    source_symbol: input.sourceSymbol ?? null,
    is_adjusted: input.isAdjusted ?? false,
    is_estimated: input.isEstimated ?? false,
    fetched_at: input.fetchedAt ?? null
  };
}
