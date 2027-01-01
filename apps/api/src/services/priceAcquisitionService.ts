import { loadListedEvidence } from "../repositories/priceRepository";
import { getAppBusinessDate, getMarketDateForAppBusinessDate, suppressListedRequest, type ListedEvidence, getTimeZoneDateString, resolveMarketCalendar } from "@family-ledger/shared";
import type { DashboardQuoteRecord, HoldingSummary, Instrument, PriceSource, CurrencyCode } from "@family-ledger/shared";
import { listDashboardQuotes, upsertDashboardQuote, upsertDashboardQuotes, saveClaimedDashboardQuote, type UpsertDashboardQuoteInput } from "../repositories/dashboardQuoteRepository";
import { EastMoneyInstrumentQuoteProvider } from "../providers/EastMoneyInstrumentQuoteProvider";
import { YahooFinanceInstrumentQuoteProvider } from "../providers/YahooFinanceInstrumentQuoteProvider";
import type { IInstrumentQuoteProvider, InstrumentQuoteProviderInstrument } from "../providers/IInstrumentQuoteProvider";
import { parseQuoteMode } from "./quoteMode";
import { logError } from "../utils/errorLogging";
import { listPriceAcquisitionDueTimes, ensurePriceAcquisition, claimPriceAcquisition, claimDashboardQuoteBatch, completePriceAcquisition, type PriceAcquisitionLease } from "../repositories/priceAcquisitionRepository";
interface AcquisitionRepository {
  ensurePriceAcquisition: typeof ensurePriceAcquisition;
  claimPriceAcquisition: typeof claimPriceAcquisition;
  completePriceAcquisition: typeof completePriceAcquisition;
  claimDashboardQuoteBatch?: typeof claimDashboardQuoteBatch;
}
const DASHBOARD_QUOTE_CACHE_TTL_MS = 300_000;
interface DashboardQuoteRepository {
 listDashboardQuotes(instrumentIds: string[]): Promise<DashboardQuoteRecord[]>;
 upsertDashboardQuote(input: UpsertDashboardQuoteInput): Promise<DashboardQuoteRecord>;
 upsertDashboardQuotes?(inputs: UpsertDashboardQuoteInput[]): Promise<DashboardQuoteRecord[]>;
 saveClaimedDashboardQuote?(input: UpsertDashboardQuoteInput, leaseToken: string): Promise<DashboardQuoteRecord | null>;
}
export async function getQuotes(input: {
  holdings: HoldingSummary[];
  instruments: Instrument[];
  now: Date;
  quoteMode?: string;
  quoteRefreshWarnings?: string[];
  providers?: Partial<Record<PriceSource, IInstrumentQuoteProvider>>;
  dashboardQuoteRepository?: DashboardQuoteRepository;
  acquisitionRepository?: AcquisitionRepository;
  requestBudgetMs?: number;
}): Promise<DashboardQuoteRecord[]> {
  const quoteInstruments = getDashboardQuoteInstruments(input.holdings, input.instruments);

  if (quoteInstruments.length === 0) {
    return [];
  }

  const dashboardQuoteRepository = input.dashboardQuoteRepository ?? {
    listDashboardQuotes,
    upsertDashboardQuote, upsertDashboardQuotes, saveClaimedDashboardQuote
  };
  const instrumentsById = new Map(quoteInstruments.map(item => [item.id, item]));
  const existingQuotes = (await dashboardQuoteRepository.listDashboardQuotes(quoteInstruments.map((instrument) => instrument.id))).filter(quote => {
    const instrument = instrumentsById.get(quote.instrumentId);
    return instrument && quote.provider === providerNameForPriceSource(instrument.priceSource) &&
      quote.currency === instrument.currency && (!quote.sourceSymbol || quote.sourceSymbol === instrument.priceSourceSymbol);
  });
  const businessDate = getAppBusinessDate(input.now);
  // The TTL controls acquisition. Keep the last observation through the same business day.
  const usableQuotes = existingQuotes.filter(quote => {
    if (!isQuoteStale(quote, input.now)) return true;
    const instrument = instrumentsById.get(quote.instrumentId);
    return instrument && instrument.active !== false && Number.isFinite(Date.parse(quote.fetchedAt)) &&
      quote.quoteDate === getMarketDateForAppBusinessDate(businessDate, instrument.marketRegion);
  });
  if (parseQuoteMode(input.quoteMode) === "cached") return usableQuotes;
  const usableByInstrument = new Map(usableQuotes.map(quote => [quote.instrumentId, quote]));
  const existingQuotesByInstrument = new Map(existingQuotes.map((quote) => [dashboardQuoteKey(quote.instrumentId, quote.provider), quote]));
  const policy = input.dashboardQuoteRepository ? undefined : await quoteSessions(quoteInstruments, input.now);
  const staleInstruments = quoteInstruments.filter((instrument) =>
    instrument.active !== false && !isMarketClosed(instrument, input.now, policy) && isQuoteDue(existingQuotesByInstrument.get(dashboardQuoteKey(instrument.id, providerNameForPriceSource(instrument.priceSource))), input.now, input.quoteMode === "refresh")
  );
  const refreshedQuotes = await fetchAndStoreDashboardQuotes({
    instruments: staleInstruments,
    quoteRefreshWarnings: input.quoteRefreshWarnings,
    fetchedAt: input.now.toISOString(),
    providers: input.providers ?? defaultDashboardQuoteProviders(),
    dashboardQuoteRepository,
    acquisitionRepository: input.acquisitionRepository ?? (input.dashboardQuoteRepository ? undefined : { ensurePriceAcquisition, claimPriceAcquisition, claimDashboardQuoteBatch, completePriceAcquisition }),
    forced: input.quoteMode === "refresh",
    signal: AbortSignal.timeout(Math.max(1, Math.min(input.requestBudgetMs ?? 6000, 6000)))
  });
  const refreshedByInstrument = new Map(refreshedQuotes.map((quote) => [dashboardQuoteKey(quote.instrumentId, quote.provider), quote]));

  return quoteInstruments
    .map((instrument) => {
      const key = dashboardQuoteKey(instrument.id, providerNameForPriceSource(instrument.priceSource));
      const refreshedQuote = refreshedByInstrument.get(key);
      return refreshedQuote ?? usableByInstrument.get(instrument.id) ?? null;
    })
    .filter((quote): quote is DashboardQuoteRecord => quote !== null);
}

function getDashboardQuoteInstruments(holdings: HoldingSummary[], instruments: Instrument[]): Instrument[] {
  const heldSecurityIds = new Set(
    holdings.filter((holding) => holding.assetType !== "cash").map((holding) => holding.instrumentId)
  );

  return instruments.filter(
    (instrument) =>
      heldSecurityIds.has(instrument.id) &&
      instrument.assetType !== "cash" && instrument.assetType !== "mutual_fund" &&
      instrument.priceUpdateEnabled &&
      instrument.priceSourceSymbol !== null &&
      isSupportedQuoteSource(instrument.priceSource)
  );
}

async function fetchAndStoreDashboardQuotes(input: {
  quoteRefreshWarnings?: string[];
  instruments: Instrument[];
  fetchedAt: string;
  providers: Partial<Record<PriceSource, IInstrumentQuoteProvider>>;
  dashboardQuoteRepository: DashboardQuoteRepository;
  acquisitionRepository?: AcquisitionRepository;
  forced: boolean;
  signal: AbortSignal;
}): Promise<DashboardQuoteRecord[]> {
  const storedQuotes: DashboardQuoteRecord[] = [];
  const instrumentsBySource = groupInstrumentsByPriceSource(input.instruments);

  await Promise.all([...instrumentsBySource].map(async ([priceSource, instruments]) => {
    const provider = input.providers[priceSource];

    if (!provider) {
      return;
    }

    const leases = new Map<string, PriceAcquisitionLease>();
    const acquisition = input.acquisitionRepository;
    try {
      if (acquisition?.claimDashboardQuoteBatch) {
        const claimed = await acquisition.claimDashboardQuoteBatch({ source: priceSource, instrumentIds: instruments.map(instrument => instrument.id), force: input.forced });
        for (const lease of claimed) leases.set(lease.instrumentId, lease);
      } else if (acquisition) {
        for (const instrument of instruments) {
          if (input.signal.aborted) break;
          const identity = { source: priceSource, instrumentId: instrument.id, queryKind: "latest_quote" as const };
          await acquisition.ensurePriceAcquisition(identity);
          const lease = await acquisition.claimPriceAcquisition({ ...identity, force: input.forced, leaseSeconds: 30 });
          if (lease) leases.set(instrument.id, lease);
        }
      }
      const requested = acquisition ? instruments.filter(instrument => leases.has(instrument.id)) : instruments;
      if (!requested.length) return;
      const groups = new Map<string, Instrument[]>();
      for (const instrument of requested) {
        const key = JSON.stringify([instrument.priceSourceSymbol, instrument.priceSourceExchange ?? instrument.exchange, instrument.currency]);
        const group = groups.get(key) ?? [];
        group.push(instrument);
        groups.set(key, group);
      }
      const members = new Map(Array.from(groups.values(), group => [group[0].id, group]));
      const providerResult = await provider.fetchLatestQuotes({
        instruments: Array.from(members.values(), group => toProviderInstrument(group[0])),
        fetchedAt: input.fetchedAt,
        signal: input.signal
      });
      const quotes = providerResult.quotes.flatMap(quote => {
        const group = members.get(quote.instrumentId);
        if (!group) throw new Error("Unknown quote identity.");
        return group.map(member => ({ ...quote, instrumentId: member.id }));
      });
      if (quotes.length < requested.length) input.quoteRefreshWarnings?.push(`${priceSource} 部分行情未能更新`);
      const inputs = toDashboardQuoteInputs(requested, providerResult.provider, providerResult.fetchedAt, quotes);

      const guarded = acquisition && input.dashboardQuoteRepository.saveClaimedDashboardQuote;
      const saved = guarded
        ? (await Promise.all(inputs.map(quote => guarded(quote, leases.get(quote.instrumentId)!.leaseToken)))).filter((quote): quote is DashboardQuoteRecord => quote !== null)
        : input.dashboardQuoteRepository.upsertDashboardQuotes
        ? await input.dashboardQuoteRepository.upsertDashboardQuotes(inputs)
        : await Promise.all(inputs.map(quote => input.dashboardQuoteRepository.upsertDashboardQuote(quote)));
      storedQuotes.push(...saved);
      if (acquisition) {
        const successful = new Set(saved.map(quote => quote.instrumentId));
        const retryAfterSeconds = Math.max(0, ...(providerResult.items ?? []).map(item => item.status === "failed" ? item.retryAfterSeconds ?? 0 : 0));
        for (const lease of leases.values()) {
          if (guarded && successful.has(lease.instrumentId)) continue;
          await acquisition.completePriceAcquisition({ leaseToken: lease.leaseToken, status: successful.has(lease.instrumentId) ? "success" : "failed", reason: successful.has(lease.instrumentId) ? undefined : retryAfterSeconds > 0 ? "SOURCE_COOLDOWN" : "QUOTE_UNAVAILABLE", retryAfterSeconds });
        }
      }
    } catch (error) {
      logError("dashboardService.fetchAndStoreDashboardQuotes", error, "ERROR", { provider: priceSource });
      input.quoteRefreshWarnings?.push(`${priceSource} 行情更新失败`);
      if (acquisition) await Promise.allSettled([...leases.values()].map(lease => acquisition.completePriceAcquisition({ leaseToken: lease.leaseToken, status: "failed", reason: (error as {retryAfterSeconds?: number} | null)?.retryAfterSeconds ? "SOURCE_COOLDOWN" : "ACQUISITION_FAILED", retryAfterSeconds: (error as {retryAfterSeconds?: number} | null)?.retryAfterSeconds })));

    }
  }));

  return storedQuotes;
}

function defaultDashboardQuoteProviders(): Partial<Record<PriceSource, IInstrumentQuoteProvider>> {
  return {
    yahoo_finance: new YahooFinanceInstrumentQuoteProvider(),
    eastmoney: new EastMoneyInstrumentQuoteProvider()
  };
}

function toProviderInstrument(instrument: Instrument): InstrumentQuoteProviderInstrument {
  if (!instrument.priceSourceSymbol) {
    throw new Error(`Instrument ${instrument.id} is missing price source symbol.`);
  }

  return {
    instrumentId: instrument.id,
    sourceSymbol: instrument.priceSourceSymbol,
    currency: instrument.currency,
    sourceExchange: instrument.priceSourceExchange ?? instrument.exchange
  };
}

function toDashboardQuoteInputs(
  instruments: Instrument[],
  provider: string,
  fetchedAt: string,
  quotes: Array<{
    instrumentId: string;
    sourceSymbol: string;
    quoteDate: string;
    quoteAt?: string;
    quotePrice: string;
    currency: CurrencyCode;
  }>
): UpsertDashboardQuoteInput[] {
  const instrumentsById = new Map(instruments.map((instrument) => [instrument.id, instrument]));

  return quotes.map((quote) => {
    const instrument = instrumentsById.get(quote.instrumentId);

    if (!instrument) {
      throw new Error(`${provider} returned an unknown dashboard quote instrument ${quote.instrumentId}.`);
    }

    if (quote.sourceSymbol !== instrument.priceSourceSymbol) throw new Error("Quote source identity mismatch.");
    if (quote.currency !== instrument.currency) {
      throw new Error(`${provider} returned ${quote.currency} currency for ${quote.sourceSymbol}; expected ${instrument.currency}.`);
    }

    return {
      instrumentId: quote.instrumentId,
      quoteDate: quote.quoteDate,
      quoteAt: quote.quoteAt,
      quotePrice: quote.quotePrice,
      currency: quote.currency,
      provider,
      sourceSymbol: quote.sourceSymbol,
      fetchedAt
    };
  });
}

function groupInstrumentsByPriceSource(instruments: Instrument[]): Map<PriceSource, Instrument[]> {
  const grouped = new Map<PriceSource, Instrument[]>();

  for (const instrument of instruments) {
    const current = grouped.get(instrument.priceSource) ?? [];
    current.push(instrument);
    grouped.set(instrument.priceSource, current);
  }

  return grouped;
}

function isSupportedQuoteSource(priceSource: PriceSource): boolean {
  return priceSource === "yahoo_finance" || priceSource === "eastmoney";
}

function providerNameForPriceSource(priceSource: PriceSource): string {
  if (priceSource === "yahoo_finance") {
    return "Yahoo Finance";
  }

  if (priceSource === "eastmoney") {
    return "Eastmoney";
  }

  return priceSource;
}

function dashboardQuoteKey(instrumentId: string, provider: string): string {
  return `${instrumentId}:${provider}`;
}

function isQuoteStale(quote: DashboardQuoteRecord | undefined, now: Date): boolean {
  if (!quote) {
    return true;
  }

  const fetchedAt = new Date(quote.fetchedAt);
  if (Number.isNaN(fetchedAt.getTime())) {
    return true;
  }

  return now.getTime() - fetchedAt.getTime() >= DASHBOARD_QUOTE_CACHE_TTL_MS;
}
function isQuoteDue(quote: DashboardQuoteRecord | undefined, now: Date, forced: boolean): boolean {
  return !quote || now.getTime() - Date.parse(quote.fetchedAt) >= (forced ? 60_000 : DASHBOARD_QUOTE_CACHE_TTL_MS) || !Number.isFinite(Date.parse(quote.fetchedAt));
}

/** Only instruments with an existing live endpoint request automatic refresh. */
export async function getNextQuoteRefreshAt(
 holdings: HoldingSummary[], instruments: Instrument[], quotes: DashboardQuoteRecord[], now: Date,
 reads = { quoteSessions, listPriceAcquisitionDueTimes }
): Promise<string | null> {
 const targets = getDashboardQuoteInstruments(holdings, instruments).filter(instrument => instrument.active !== false);
 if (!targets.length) return null;
 const policy = await reads.quoteSessions(targets, now);
 const states = new Map<string, {nextAttemptAt: string | null; status: string}>();
 const sources = [...groupInstrumentsByPriceSource(targets)];
 const concurrency = 2;
 for (let offset = 0; offset < sources.length; offset += concurrency) {
  // Drain both reads before propagating errors in the original source order.
  const results = await Promise.allSettled(sources.slice(offset, offset + concurrency).map(async ([source, members]) =>
   reads.listPriceAcquisitionDueTimes({ source, instrumentIds: members.map(instrument => instrument.id), queryKind: "latest_quote" })
  ));
  for (const result of results) {
   if (result.status === "rejected") throw result.reason;
   for (const row of result.value) states.set(row.instrumentId, row);
  }
 }
 const times = targets.flatMap(instrument => {
  const state = states.get(instrument.id);
  if (state && ["unsupported", "needs_attention"].includes(state.status)) return [];
  const quote = quotes.find(row => row.instrumentId === instrument.id && row.provider === providerNameForPriceSource(instrument.priceSource));
  const due = state?.nextAttemptAt ? Date.parse(state.nextAttemptAt) :
    quote ? Date.parse(quote.fetchedAt) + DASHBOARD_QUOTE_CACHE_TTL_MS : now.getTime();
  return [nextQuoteWindow(instrument, Math.max(now.getTime(), due), policy)];
 });
 return times.length ? new Date(Math.min(...times)).toISOString() : null;
}

function quoteSessions(targets: Instrument[], now: Date) {
  const date = (offset: number) => new Date(now.getTime() + offset * 86400000).toISOString().slice(0,10);
  return loadListedEvidence(date(1), targets.map(i => i.id), date(-1));
}

export function nextQuoteWindow(instrument: Instrument, due: number, policy?: ListedEvidence) {
  if (!isMarketClosed(instrument, new Date(due), policy)) return due;
  // Find the local day boundary without assuming a 24-hour DST transition day.
  let end = due;
  do { end += 6 * 3600000; } while (isMarketClosed(instrument, new Date(end), policy));
  let start = end - 6 * 3600000;
  while (end - start > 1) {
    const mid = Math.floor((start + end) / 2);
    if (isMarketClosed(instrument, new Date(mid), policy)) start = mid;
    else end = mid;
  }
  return end;
}

function isMarketClosed(instrument: Instrument, now: Date, policy?: ListedEvidence): boolean {
 const zone = instrument.priceSource === "eastmoney" ? "Asia/Shanghai" : (instrument.priceSourceExchange ?? instrument.exchange) === "LSE" ? "Europe/London" : (instrument.priceSourceExchange ?? instrument.exchange) === "NZX" ? "Pacific/Auckland" : instrument.currency === "HKD" ? "Asia/Hong_Kong" : "America/New_York";
 const date = getTimeZoneDateString(now.toISOString(), zone);
 const day = new Date(date + "T00:00:00Z").getUTCDay();
 return day === 0 || day === 6 || (suppressListedRequest(policy, instrument.id, date) ?? resolveMarketCalendar(instrument, date).closures.length > 0);
}
