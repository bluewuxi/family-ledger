import { logDependencyError, logError } from "../utils/errorLogging";
import Decimal from "decimal.js";
import { readAllRows } from "./readAllRows";
import {
  selectPreferredExchangeRateRecord,
  type CreateExchangeRateInput,
  type CurrencyCode,
  type ExchangeRateRecord,
  type FxRateRecord
} from "@family-ledger/shared";
import { getSupabaseAdmin } from "../db/supabaseServer";

interface FxRateRow {
  id: string;
  from_currency: FxRateRecord["fromCurrency"];
  to_currency: FxRateRecord["toCurrency"];
  rate_date: string;
  rate: string;
  rate_type: ExchangeRateRecord["rateType"];
  provider: string;
  provider_rate_date: string | null;
  fetched_at: string | null;
  created_at: string;
  updated_at: string;
}

interface FxRateForDateRow extends FxRateRow {
  as_of_date: string;
}

export async function listLatestFxRates(fromCurrencies: CurrencyCode[]): Promise<FxRateRecord[]> {
  if (fromCurrencies.length === 0) {
    return [];
  }

  const nzdRateToUsd = await findLatestValuationRateToUsd("NZD");

  if (!nzdRateToUsd) {
    return [];
  }

  const results = await Promise.all(
    fromCurrencies.map(async (fromCurrency) => {
      const sourceRateToUsd =
        fromCurrency === "USD" ? usdSelfRate(nzdRateToUsd) : await findLatestValuationRateToUsd(fromCurrency);

      if (!sourceRateToUsd) {
        return null;
      }

      return mapUsdRateToLegacyNzdRate(sourceRateToUsd, nzdRateToUsd);
    })
  );

  return results.filter((rate): rate is FxRateRecord => rate !== null);
}

export async function listLatestValuationRatesToUsd(fromCurrencies: CurrencyCode[]): Promise<ExchangeRateRecord[]> {
  const uniqueCurrencies = [...new Set(fromCurrencies)].filter((currency) => currency !== "USD");

  if (uniqueCurrencies.length === 0) {
    return [];
  }

  const results = await Promise.all(uniqueCurrencies.map((currency) => findLatestValuationRateToUsd(currency)));
  return results.filter((rate): rate is ExchangeRateRecord => rate !== null);
}

export async function findValuationRateToUsdOnDate(
  fromCurrency: CurrencyCode,
  rateDate: string
): Promise<ExchangeRateRecord | null> {
  if (fromCurrency === "USD") {
    return {
      id: `USD:${rateDate}`,
      rateDate,
      fromCurrency: "USD",
      toCurrency: "USD",
      rate: "1",
      rateType: "valuation",
      provider: "system",
      providerRateDate: rateDate,
      fetchedAt: null,
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString()
    };
  }

  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("exchange_rates")
    .select(fxRateSelect)
    .eq("from_currency", fromCurrency)
    .eq("to_currency", "USD")
    .eq("rate_type", "valuation")
    .lte("rate_date", rateDate)
    .order("rate_date", { ascending: false })
    .limit(20)
    .returns<FxRateRow[]>();

  if (error) {
    logDependencyError("fxRateRepository.findValuationRateToUsdOnDate", error, []);
    throw new Error("Failed to find settlement FX rate.");
  }

  const rates = selectLatestExchangeRateRecordsByDistinctDates(data.map(mapExchangeRateRow), 1);
  return rates[0] ?? null;
}

export async function listHistoricalValuationRates(from: string, to: string, currencies: CurrencyCode[]): Promise<ExchangeRateRecord[]> {
  const db = await getSupabaseAdmin();
  const [opening, {data, error}] = await Promise.all([
    listValuationRatesToUsdForDates([from], currencies),
    readAllRows(db.from("exchange_rates").select(fxRateSelect.replace(", rate,", ", rate::text,"))
    .eq("rate_type", "valuation").eq("to_currency", "USD").in("from_currency", currencies)
    .gt("rate_date", from).lte("rate_date", to).order("id").returns<FxRateRow[]>())
  ]);
  if (error) throw new Error("Failed to read historical valuation rates.");
  return opening.concat(data.map(mapExchangeRateRow));
}

export async function listValuationRatesToUsdUntil(snapshotDate: string): Promise<ExchangeRateRecord[]> {
  return listValuationRatesToUsdForDates([snapshotDate]);
}

export async function listValuationRatesToUsdForDates(
  asOfDates: string[],
  fromCurrencies: CurrencyCode[] = []
): Promise<ExchangeRateRecord[]> {
  const uniqueDates = uniqueValues(asOfDates);

  if (uniqueDates.length === 0) {
    return [];
  }

  const supabase = await getSupabaseAdmin();
  const uniqueCurrencies = uniqueValues(fromCurrencies).filter((currency) => currency !== "USD");
  const { data, error } = await supabase.rpc("latest_valuation_rates_to_usd_for_dates", {
    as_of_dates: uniqueDates,
    ...(uniqueCurrencies.length > 0 ? { from_currencies: uniqueCurrencies } : {})
  }, { get: true });

  if (error) {
    logDependencyError("fxRateRepository.listValuationRatesToUsdForDates", error, []);
    throw new Error("Failed to list snapshot FX rates.");
  }

  return ((data ?? []) as unknown as FxRateForDateRow[]).map(mapExchangeRateRow);
}

export async function listExactValuationRatesToUsdForDates(
  rateDates: string[],
  fromCurrencies: CurrencyCode[] = []
): Promise<ExchangeRateRecord[]> {
  const uniqueDates = uniqueValues(rateDates);
  const uniqueCurrencies = uniqueValues(fromCurrencies).filter((currency) => currency !== "USD");

  if (uniqueDates.length === 0 || uniqueCurrencies.length === 0) {
    return [];
  }

  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("exchange_rates")
    .select(fxRateSelect)
    .in("rate_date", uniqueDates)
    .in("from_currency", uniqueCurrencies)
    .eq("to_currency", "USD")
    .eq("rate_type", "valuation")
    .returns<FxRateRow[]>();

  if (error) {
    logDependencyError("fxRateRepository.listExactValuationRatesToUsdForDates", error, []);
    throw new Error("Failed to list exact valuation FX rates.");
  }

  const grouped = new Map<string, ExchangeRateRecord[]>();

  for (const rate of data.map(mapExchangeRateRow)) {
    const key = exactRateKey(rate.fromCurrency, rate.rateDate);
    const rates = grouped.get(key) ?? [];
    rates.push(rate);
    grouped.set(key, rates);
  }

  return [...grouped.values()].map(selectPreferredExchangeRateRecord);
}

export async function insertExchangeRateIfNotExists(
  input: CreateExchangeRateInput
): Promise<ExchangeRateRecord> {
  const supabase = await getSupabaseAdmin();
  const row = toExchangeRateInsertRow(input);
  const { data, error } = await supabase
    .from("exchange_rates")
    .insert(row)
    .select(fxRateSelect)
    .single<FxRateRow>();

  if (!error) {
    return mapExchangeRateRow(data);
  }

  if (error.code !== "23505") {
    logDependencyError("fxRateRepository.insertExchangeRateIfNotExists", error);
    throw new Error("Failed to insert exchange rate.");
  }
  logError("fxRateRepository.insertExchangeRateIfNotExists.existing", error, "INFO");

  const { data: existing, error: existingError } = await supabase
    .from("exchange_rates")
    .select(fxRateSelect)
    .eq("from_currency", row.from_currency)
    .eq("to_currency", row.to_currency)
    .eq("rate_type", row.rate_type)
    .eq("provider", row.provider)
    .eq("rate_date", row.rate_date)
    .maybeSingle<FxRateRow>();

  if (existingError || !existing) {
    logDependencyError("fxRateRepository.insertExchangeRateIfNotExists", existingError, []);
    throw new Error("Failed to find existing exchange rate.");
  }

  return mapExchangeRateRow(existing);
}

const fxRateSelect = [
  "id",
  "from_currency",
  "to_currency",
  "rate_date",
  "rate",
  "rate_type",
  "provider",
  "provider_rate_date",
  "fetched_at",
  "created_at",
  "updated_at"
].join(", ");

async function findLatestValuationRateToUsd(fromCurrency: CurrencyCode): Promise<ExchangeRateRecord | null> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from("exchange_rates")
    .select(fxRateSelect)
    .eq("from_currency", fromCurrency)
    .eq("to_currency", "USD")
    .eq("rate_type", "valuation")
    .order("rate_date", { ascending: false })
    .limit(20)
    .returns<FxRateRow[]>();

  if (error) {
    logDependencyError("fxRateRepository.findLatestValuationRateToUsd", error, []);
    throw new Error("Failed to list latest FX rates.");
  }

  const rates = selectLatestExchangeRateRecordsByDistinctDates(data.map(mapExchangeRateRow), 1);
  return rates[0] ?? null;
}

function selectLatestExchangeRateRecordsByDistinctDates(
  records: ExchangeRateRecord[],
  maxDates: number
): ExchangeRateRecord[] {
  const recordsByDate = new Map<string, ExchangeRateRecord[]>();

  for (const record of records) {
    const recordsForDate = recordsByDate.get(record.rateDate) ?? [];
    recordsForDate.push(record);
    recordsByDate.set(record.rateDate, recordsForDate);
  }

  return [...recordsByDate.entries()]
    .sort(([leftDate], [rightDate]) => rightDate.localeCompare(leftDate))
    .slice(0, maxDates)
    .map(([, recordsForDate]) => selectPreferredExchangeRateRecord(recordsForDate));
}

function mapUsdRateToLegacyNzdRate(
  sourceRateToUsd: ExchangeRateRecord,
  nzdRateToUsd: ExchangeRateRecord
): FxRateRecord {
  return {
    id: sourceRateToUsd.id,
    fromCurrency: sourceRateToUsd.fromCurrency,
    toCurrency: "NZD",
    rateDate: sourceRateToUsd.rateDate,
    rate: new Decimal(sourceRateToUsd.rate).dividedBy(nzdRateToUsd.rate).toFixed(10),
    source: sourceRateToUsd.provider,
    createdAt: sourceRateToUsd.createdAt,
    updatedAt: sourceRateToUsd.updatedAt
  };
}

function usdSelfRate(nzdRateToUsd: ExchangeRateRecord): ExchangeRateRecord {
  return {
    ...nzdRateToUsd,
    fromCurrency: "USD",
    rate: "1"
  };
}

function mapExchangeRateRow(row: FxRateRow): ExchangeRateRecord {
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

function toExchangeRateInsertRow(input: CreateExchangeRateInput) {
  return {
    rate_date: input.rateDate,
    from_currency: input.fromCurrency,
    to_currency: input.toCurrency ?? "USD",
    rate: input.rate,
    rate_type: input.rateType ?? "valuation",
    provider: input.provider,
    provider_rate_date: input.providerRateDate ?? null,
    fetched_at: input.fetchedAt ?? null
  };
}

function uniqueValues<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function exactRateKey(currency: CurrencyCode, rateDate: string): string {
  return `${currency}:${rateDate}`;
}
