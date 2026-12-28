import { historicalClosureDates } from "@family-ledger/shared";
import type {
  ExchangeRateRecord,
  Instrument,
  InvestmentAccount,
  InvestmentTransaction,
  PortfolioSnapshotValuation,
  PriceRecord
} from "@family-ledger/shared";
import { getSupabaseAdmin } from "../db/supabaseServer";
import { readAllRows } from "./readAllRows";

interface AccountRow {
  id: string;
  name: string;
  broker: string | null;
  account_type: InvestmentAccount["accountType"];
  purpose: InvestmentAccount["purpose"];
  base_currency: InvestmentAccount["baseCurrency"];
  market_region: InvestmentAccount["marketRegion"];
  notes: string | null;
  trading_info: string | null;
  created_by_user_id: string | null;
  updated_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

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

interface TransactionRow {
  id: string;
  account_id: string;
  instrument_id: string;
  transaction_type: InvestmentTransaction["transactionType"];
  trade_date: string;
  settlement_date: string | null;
  quantity: string | null;
  price: string | null;
  gross_amount: string | null;
  fee: string;
  tax: string;
  currency: InvestmentTransaction["currency"];
  adjustment_direction: InvestmentTransaction["adjustmentDirection"];
  movement_id: string | null;
  movement_role: InvestmentTransaction["movementRole"];
  transaction_source: InvestmentTransaction["transactionSource"];
  linked_transaction_id: string | null;
  settlement_currency: InvestmentTransaction["settlementCurrency"];
  settlement_amount: string | null;
  notes: string | null;
  created_by_user_id: string | null;
  updated_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

interface PriceRow {
  id: string;
  instrument_id: string;
  price_date: string;
  close_price: string;
  currency: Instrument["currency"];
  provider: string;
  source_symbol: string | null;
  is_adjusted: boolean;
  is_estimated: boolean;
  fetched_at: string | null;
  created_at: string;
  updated_at: string;
}

interface PriceForDateRow extends PriceRow {
  as_of_date: string;
}

interface ExchangeRateRow {
  id: string;
  rate_date: string;
  from_currency: ExchangeRateRecord["fromCurrency"];
  to_currency: ExchangeRateRecord["toCurrency"];
  rate: string;
  rate_type: ExchangeRateRecord["rateType"];
  provider: string;
  provider_rate_date: string | null;
  fetched_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ExchangeRateForDateRow extends ExchangeRateRow {
  as_of_date: string;
}

export interface UpsertPortfolioSnapshotResult {
  snapshotId: string;
  accountsWritten: number;
}

export async function listSnapshotAccounts(): Promise<InvestmentAccount[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("investment_accounts")
    .select(accountSelect)
    .order("name", { ascending: true })
    .returns<AccountRow[]>();

  if (error) {
    throw new Error("Failed to list snapshot accounts.");
  }

  return data.map(mapAccountRow);
}

export async function listSnapshotInstruments(): Promise<Instrument[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await readAllRows(supabase
    .from("instruments")
    .select(instrumentSelect)
    .order("id").returns<InstrumentRow[]>());

  if (error) {
    throw new Error("Failed to list snapshot instruments.");
  }

  return data.map(mapInstrumentRow);
}

export async function listSnapshotTransactions(snapshotDate: string): Promise<InvestmentTransaction[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await readAllRows(supabase
    .from("transactions")
    .select(transactionSelect)
    .lte("trade_date", snapshotDate)
    .order("trade_date", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .returns<TransactionRow[]>());

  if (error) {
    throw new Error("Failed to list snapshot transactions.");
  }

  return data.map(mapTransactionRow);
}

export async function listSnapshotPrices(snapshotDate: string, instrumentIds: string[] = []): Promise<PriceRecord[]> {
  const supabase = await getSupabaseAdmin();
  const uniqueInstrumentIds = uniqueValues(instrumentIds);
  if (historicalClosureDates.includes(snapshotDate) && uniqueInstrumentIds.length) {
    const result = await readAllRows(supabase.from("instrument_prices")
      .select("id,instrument_id,price_date,close_price::text,currency,provider,source_symbol,is_adjusted,is_estimated,created_at,updated_at")
      .in("instrument_id", uniqueInstrumentIds).lte("price_date", snapshotDate).order("id").returns<PriceRow[]>());
    if (result.error) throw new Error("Failed to load historical snapshot prices.");
    return result.data.map(mapPriceRow);
  }
  const { data, error } = await supabase.rpc("latest_instrument_prices_for_dates", {
    as_of_dates: [snapshotDate],
    instrument_ids: uniqueInstrumentIds.length > 0 ? uniqueInstrumentIds : null
  });

  if (error) {
    throw new Error("Failed to list snapshot prices.");
  }

  return ((data ?? []) as unknown as PriceForDateRow[]).map(mapPriceRow);
}

export async function listSnapshotExchangeRates(
  snapshotDate: string,
  transactionDates: string[] = [],
  fromCurrencies: ExchangeRateRecord["fromCurrency"][] = []
): Promise<ExchangeRateRecord[]> {
  const supabase = await getSupabaseAdmin();
  const asOfDates = uniqueValues([snapshotDate, ...transactionDates]);
  const currencies = uniqueValues(fromCurrencies).filter((currency) => currency !== "USD");
  const { data, error } = await supabase.rpc("latest_valuation_rates_to_usd_for_dates", {
    as_of_dates: asOfDates,
    from_currencies: currencies.length > 0 ? currencies : null
  });

  if (error) {
    throw new Error("Failed to list snapshot exchange rates.");
  }

  return ((data ?? []) as unknown as ExchangeRateForDateRow[]).map(mapExchangeRateRow);
}

export async function upsertPortfolioSnapshot(
  valuation: PortfolioSnapshotValuation, expectedRevision: string
): Promise<UpsertPortfolioSnapshotResult> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase.rpc("upsert_portfolio_snapshot", { valuation, expected_revision: expectedRevision });
  if (error?.code === "40001") throw Object.assign(new Error("Snapshot inputs changed."), { code: "40001" });
  if (error || !data || typeof data.snapshotId !== "string") {
    console.error("Portfolio snapshot write failed", { snapshotDate: valuation.snapshotDate, code: error?.code });
    throw new Error("Failed to atomically write portfolio snapshot.");
  }
  return { snapshotId: data.snapshotId, accountsWritten: valuation.accounts.length };
}

const accountSelect = [
  "id",
  "name",
  "broker",
  "account_type",
  "purpose",
  "base_currency",
  "market_region",
  "notes",
  "trading_info",
  "created_by_user_id",
  "updated_by_user_id",
  "created_at",
  "updated_at"
].join(", ");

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

const transactionSelect = [
  "id",
  "account_id",
  "instrument_id",
  "transaction_type",
  "trade_date",
  "settlement_date",
  "quantity::text",
  "price::text",
  "gross_amount::text",
  "fee::text",
  "tax::text",
  "currency",
  "adjustment_direction",
  "transaction_source", "movement_id", "movement_role",
  "linked_transaction_id",
  "settlement_currency",
  "settlement_amount::text",
  "notes",
  "created_by_user_id",
  "updated_by_user_id",
  "created_at",
  "updated_at"
].join(", ");

function mapAccountRow(row: AccountRow): InvestmentAccount {
  return {
    id: row.id,
    name: row.name,
    broker: row.broker,
    accountType: row.account_type,
    purpose: row.purpose,
    baseCurrency: row.base_currency,
    marketRegion: row.market_region,
    notes: row.notes,
    tradingInfo: row.trading_info,
    createdByUserId: row.created_by_user_id,
    updatedByUserId: row.updated_by_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapInstrumentRow(row: InstrumentRow): Instrument {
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
    underlyingExchange: row.underlying_exchange,
    pricePublicationLag: row.price_publication_lag,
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

function mapTransactionRow(row: TransactionRow): InvestmentTransaction {
  return {
    id: row.id,
    accountId: row.account_id,
    instrumentId: row.instrument_id,
    transactionType: row.transaction_type,
    tradeDate: row.trade_date,
    settlementDate: row.settlement_date,
    quantity: row.quantity,
    price: row.price,
    grossAmount: row.gross_amount,
    fee: row.fee,
    tax: row.tax,
    currency: row.currency,
    adjustmentDirection: row.adjustment_direction,
    transactionSource: row.transaction_source,
    movementId:row.movement_id, movementRole:row.movement_role,
    linkedTransactionId: row.linked_transaction_id,
    settlementCurrency: row.settlement_currency,
    settlementAmount: row.settlement_amount,
    notes: row.notes,
    createdByUserId: row.created_by_user_id,
    updatedByUserId: row.updated_by_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapExchangeRateRow(row: ExchangeRateRow): ExchangeRateRecord {
  return {
    id: row.id,
    rateDate: row.rate_date,
    fromCurrency: row.from_currency,
    toCurrency: row.to_currency,
    rate: row.rate,
    rateType: row.rate_type,
    provider: row.provider,
    providerRateDate: row.provider_rate_date,
    fetchedAt: row.fetched_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapPriceRow(row: PriceRow): PriceRecord {
  return {
    id: row.id,
    instrumentId: row.instrument_id,
    priceDate: row.price_date,
    closePrice: row.close_price,
    currency: row.currency,
    source: row.provider,
    sourceSymbol: row.source_symbol,
    isAdjusted: row.is_adjusted,
    isEstimated: row.is_estimated,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function uniqueValues<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export async function getSnapshotWriteRevision(): Promise<string> {
  const db = await getSupabaseAdmin();
  const {data,error} = await db.rpc("get_ledger_write_revision");
  if (error || typeof data !== "string") throw new Error("Could not read snapshot revision.");
  return data;
}

export async function loadListedEvidence(targetDate: string, instrumentIds: string[], since?: string) {
  if (!instrumentIds.length) return;
  const db = await getSupabaseAdmin();
  const { data, error } = await db.rpc("listed_session_evidence", {
    target_date: targetDate, instrument_ids: instrumentIds, since_date: since ?? null
  });
  if (error) throw new Error("Listed session evidence unavailable.");
  return (data ?? undefined) as import("@family-ledger/shared").ListedEvidence | undefined;
}

export async function loadKernelClosureEvidence(legacy = true) {
  const db = await getSupabaseAdmin();
  const [anchors, states] = await Promise.all([
    legacy ? db.rpc("list_kernel_nta_anchors") : { data: [], error: null },
    db.from("kernel_nta_refresh_state").select(legacy ? "instrument_id,nta_observations,foundation_from,foundation_dirty_from" : "instrument_id,foundation_from,foundation_dirty_from").returns<Record<string, unknown>[]>()
  ]);
  if (anchors.error || states.error || !Array.isArray(anchors.data) || !states.data) {
    throw new Error("Failed to load Kernel closure evidence.");
  }
  return { anchors: anchors.data, states: states.data };
}
