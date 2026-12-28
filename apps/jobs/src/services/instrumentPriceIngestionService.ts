import { runSessionComparison, type SessionComparison } from "./sessionComparison";
import { suppressListedRequest, resolveMarketCalendar, selectLatestPriceRecordsByDistinctDates } from "@family-ledger/shared";
import { loadListedEvidence, listSnapshotPrices } from "../repositories/portfolioSnapshotRepository";
import { applyKernelNtaPlan } from "./kernelNtaRefreshService";
import { foundationEnabled, reconcileFoundation } from "../repositories/kernelNtaRefreshRepository";
import Decimal from "decimal.js";
import type {
  CreateInstrumentPriceInput,
  DataKind,
  DataProviderRun,
  InstrumentPriceRecord,
  JobRun,
  JobTriggerSource,
  PriceSource
} from "@family-ledger/shared";
import { EastMoneyInstrumentPriceProvider } from "../providers/EastMoneyInstrumentPriceProvider";
import { FundRockPieUnitPriceProvider } from "../providers/FundRockPieUnitPriceProvider";
import type {
  IInstrumentPriceProvider,
  InstrumentPriceProviderInstrument,
  InstrumentPriceProviderPrice,
  InstrumentPriceProviderResult,
  SourcePersistenceOutcome
} from "../providers/IInstrumentPriceProvider";
import { YahooFinanceInstrumentPriceProvider } from "../providers/YahooFinanceInstrumentPriceProvider";
import { KernelEstimatedInstrumentPriceProvider } from "../providers/KernelEstimatedInstrumentPriceProvider";
import {
  insertInstrumentPriceIfNotExists as defaultInsertInstrumentPriceIfNotExists,
  listPriceEnabledInstrumentsBySource as defaultListPriceEnabledInstrumentsBySource,
  listExistingFundRockPrices,
  type InsertInstrumentPriceResult,
  type PriceEnabledInstrument
} from "../repositories/instrumentPriceRepository";
import {
  createDataProviderRun as defaultCreateDataProviderRun,
  createJobRun as defaultCreateJobRun,
  finishDataProviderRun as defaultFinishDataProviderRun,
  finishJobRun as defaultFinishJobRun
} from "../repositories/jobRunRepository";
import { FUNDROCK_FOUNDATION_SERIES_FUNDS } from "./fundRockPriceIngestionService";
import { getUnconfirmedMarketCloseReason } from "./marketClosePolicy";

export const UPDATE_PRICES_JOB_NAME = "update-prices";
export const YAHOO_FINANCE_PROVIDER_NAME = "Yahoo Finance";
export const EASTMONEY_PROVIDER_NAME = "Eastmoney";
export type PriceProviderScope = "all" | "standard" | "fundrock";

export function parsePriceProviderScope(value: unknown): PriceProviderScope {
  if (value === undefined) return "all";
  if (value === "all" || value === "standard" || value === "fundrock") return value;
  throw new Error("Invalid price provider scope.");
}

const INSTRUMENT_PRICE_DATA_KIND: DataKind = "instrument_prices";

interface InstrumentPriceRepository {
  foundationEnabled?: typeof foundationEnabled;
  reconcileFoundation?: typeof reconcileFoundation;
  loadListedEvidence?: typeof loadListedEvidence;
  listSnapshotPrices?: typeof listSnapshotPrices;
  listExistingFundRockPrices?(inputs: CreateInstrumentPriceInput[]): Promise<InstrumentPriceRecord[]>;
  listPriceEnabledInstrumentsBySource(input: {
    priceSource: PriceSource;
    sourceSymbols?: string[];
  }): Promise<PriceEnabledInstrument[]>;
  insertInstrumentPriceIfNotExists(input: CreateInstrumentPriceInput): Promise<InsertInstrumentPriceResult>;
}

interface JobRunRepository {
  createJobRun(input: {
    jobName: string;
    jobStartedAt: string;
    triggerSource?: JobTriggerSource;
    triggeredByUserId?: string | null;
    triggerRequestId?: string | null;
  }): Promise<JobRun>;
  finishJobRun(
    id: string,
    input: {
      status: "succeeded" | "failed";
      finishedAt: string;
      recordsInserted?: number;
      recordsSkipped?: number;
      errorMessage?: string | null;
    }
  ): Promise<JobRun>;
  createDataProviderRun(input: {
    jobRunId: string;
    provider: string;
    dataKind: DataKind;
    providerStartedAt: string;
  }): Promise<DataProviderRun>;
  finishDataProviderRun(
    id: string,
    input: {
      status: "succeeded" | "failed";
      finishedAt: string;
      recordsInserted?: number;
      recordsSkipped?: number;
      errorMessage?: string | null;
    }
  ): Promise<DataProviderRun>;
}

export interface InstrumentPriceProviderConfig {
  derive?: () => Promise<number>;
  priceSource: PriceSource;
  sourceSymbols?: string[];
  provider: IInstrumentPriceProvider;
  providerInstrumentNames?: Record<string, string>;
}

export interface InstrumentPriceProviderRunResult {
  provider: string;
  priceSource: PriceSource;
  dataProviderRun: DataProviderRun;
  fetchedAt: string;
  recordsInserted: number;
  recordsSkipped: number;
  recordsSkippedByClosePolicy: number;
  instrumentPrices: InstrumentPriceRecord[];
}

export interface InstrumentPriceProviderRunFailure {
  provider: string;
  priceSource: PriceSource;
  dataProviderRun: DataProviderRun | null;
  errorMessage: string;
}

export interface InstrumentPriceIngestionResult {
  comparisonFailures?: string[];
  jobRun: JobRun;
  providerRuns: InstrumentPriceProviderRunResult[];
  providerFailures: InstrumentPriceProviderRunFailure[];
  fetchedAt: string;
  recordsInserted: number;
  recordsSkipped: number;
  instrumentPrices: InstrumentPriceRecord[];
}

export interface IngestLatestInstrumentPricesOptions {
  sessionComparison?: SessionComparison;
  scheduledThrough?: string;
  providerScope?: PriceProviderScope;
  fetchedAt?: string;
  now?: () => Date;
  triggerSource?: JobTriggerSource;
  triggeredByUserId?: string | null;
  triggerRequestId?: string | null;
  providerConfigs?: InstrumentPriceProviderConfig[];
  instrumentPriceRepository?: InstrumentPriceRepository;
  jobRunRepository?: JobRunRepository;
}

export async function ingestLatestInstrumentPrices(
  options: IngestLatestInstrumentPricesOptions = {}
): Promise<InstrumentPriceIngestionResult> {
  const now = options.now ?? (() => new Date());
  const fetchedAt = options.fetchedAt ?? now().toISOString();
  const scope = parsePriceProviderScope(options.providerScope);
  const instrumentPriceRepository: InstrumentPriceRepository = options.instrumentPriceRepository ?? {
    foundationEnabled, reconcileFoundation,
    loadListedEvidence, listSnapshotPrices,
    listPriceEnabledInstrumentsBySource: defaultListPriceEnabledInstrumentsBySource,
    insertInstrumentPriceIfNotExists: defaultInsertInstrumentPriceIfNotExists,
    listExistingFundRockPrices
  };
  const useFoundation = await instrumentPriceRepository.foundationEnabled?.();
  const providerConfigs = (options.providerConfigs ?? defaultInstrumentPriceProviderConfigs()).filter(config =>
    !(useFoundation && config.priceSource === "kernel_estimate") &&
    (scope === "all" || (config.provider.name === "FundRock") === (scope === "fundrock")));
  // Always retry committed NAVs, including after an unchanged document or a partial source failure.
  if (useFoundation && scope !== "standard") {
    providerConfigs.push({
      priceSource: "kernel_estimate",
      provider: {
        name: "Kernel Estimate (Foundation US 500)",
        async fetchLatestPrices() { throw new Error("Derived provider has no network transport."); }
      },
      derive: instrumentPriceRepository.reconcileFoundation
    });
  }
  const jobRunRepository = options.jobRunRepository ?? {
    createJobRun: defaultCreateJobRun,
    finishJobRun: defaultFinishJobRun,
    createDataProviderRun: defaultCreateDataProviderRun,
    finishDataProviderRun: defaultFinishDataProviderRun
  };

  const jobRun = await jobRunRepository.createJobRun({
    jobName: UPDATE_PRICES_JOB_NAME,
    jobStartedAt: fetchedAt,
    triggerSource: options.triggerSource,
    triggeredByUserId: options.triggeredByUserId,
    triggerRequestId: options.triggerRequestId
  });
  const providerRuns: InstrumentPriceProviderRunResult[] = [];
  const providerFailures: InstrumentPriceProviderRunFailure[] = [];
  const instrumentPrices: InstrumentPriceRecord[] = [];
  let recordsInserted = 0;
  let recordsSkipped = 0;

  for (const providerConfig of providerConfigs) {
    const runResult = await runProvider({
      scheduledThrough: options.triggerSource === "manual" ? undefined : options.scheduledThrough,
      providerConfig,
      jobRunId: jobRun.id,
      fetchedAt,
      now,
      instrumentPriceRepository,
      jobRunRepository
    });

    if (runResult.status === "succeeded" || runResult.result) {
      const completed = runResult.result!;
      providerRuns.push(completed);
      instrumentPrices.push(...runResult.result!.instrumentPrices);
      recordsInserted += runResult.result!.recordsInserted;
      recordsSkipped += runResult.result!.recordsSkipped;
    }
    if (runResult.status === "failed") providerFailures.push(runResult.failure);
  }

  const finishedAt = now().toISOString();
  const finalStatus = providerFailures.length === 0 ? "succeeded" : "failed";
  const errorMessage = providerFailures.length === 0 ? null : summarizeProviderFailures(providerFailures);
  const finishedJobRun = await jobRunRepository.finishJobRun(jobRun.id, {
    status: finalStatus,
    finishedAt,
    recordsInserted,
    recordsSkipped,
    errorMessage
  });
  const result: InstrumentPriceIngestionResult = {
    jobRun: finishedJobRun,
    providerRuns,
    providerFailures,
    fetchedAt,
    recordsInserted,
    recordsSkipped,
    instrumentPrices
  };

  if (providerFailures.length > 0) {
    throw new InstrumentPriceIngestionError(errorMessage ?? "Instrument price ingestion failed.", result);
  }

  if (options.sessionComparison && options.scheduledThrough && options.triggerSource !== "manual" && scope !== "fundrock") {
    result.comparisonFailures = await runSessionComparison(options.sessionComparison, options.scheduledThrough, "initial");
  }
  return result;
}

export function defaultInstrumentPriceProviderConfigs(): InstrumentPriceProviderConfig[] {
  return [
    {
      priceSource: "yahoo_finance",
      provider: new YahooFinanceInstrumentPriceProvider()
    },
    {
      priceSource: "eastmoney",
      provider: new EastMoneyInstrumentPriceProvider()
    },
    {
      priceSource: "custom",
      sourceSymbols: Object.keys(FUNDROCK_FOUNDATION_SERIES_FUNDS),
      provider: new FundRockPieUnitPriceProvider(),
      providerInstrumentNames: FUNDROCK_FOUNDATION_SERIES_FUNDS
    },
    {
      priceSource: "kernel_estimate",
      sourceSymbols: ["USF.NZ"],
      provider: new KernelEstimatedInstrumentPriceProvider()
    }
  ];
}

export function toProviderInstruments(
  instruments: PriceEnabledInstrument[],
  providerInstrumentNames: Record<string, string> = {}
): InstrumentPriceProviderInstrument[] {
  return instruments.map((instrument) => ({
    instrumentId: instrument.id,
    sourceSymbol: instrument.priceSourceSymbol,
    providerInstrumentName: providerInstrumentNames[instrument.priceSourceSymbol] ?? instrument.name,
    currency: instrument.currency,
    sourceExchange: instrument.priceSourceExchange ?? instrument.exchange
  }));
}

export function toInstrumentPriceInputs(
  instruments: PriceEnabledInstrument[],
  providerPrices: InstrumentPriceProviderPrice[],
  provider: string,
  fetchedAt: string,
  skippedSourceSymbols: string[] = []
): CreateInstrumentPriceInput[] {
  const instrumentsBySourceSymbol = new Map(instruments.map((instrument) => [instrument.priceSourceSymbol, instrument]));
  const returnedSourceSymbols = new Set([
    ...providerPrices.map((price) => price.sourceSymbol),
    ...skippedSourceSymbols
  ]);
  for (const sourceSymbol of skippedSourceSymbols) {
    if (!instrumentsBySourceSymbol.has(sourceSymbol)) {
      throw new Error(`${provider} skipped an unknown source symbol ${sourceSymbol}.`);
    }
    if (providerPrices.some((price) => price.sourceSymbol === sourceSymbol)) {
      throw new Error(`${provider} both returned and skipped source symbol ${sourceSymbol}.`);
    }
  }
  const missingSourceSymbols = instruments
    .map((instrument) => instrument.priceSourceSymbol)
    .filter((sourceSymbol) => !returnedSourceSymbols.has(sourceSymbol));

  if (missingSourceSymbols.length > 0) {
    throw new Error(`${provider} did not return prices for ${missingSourceSymbols.join(", ")}.`);
  }

  return providerPrices.flatMap((price) => {
    const instrument = instrumentsBySourceSymbol.get(price.sourceSymbol);

    if (!instrument) {
      throw new Error(`${provider} returned an unknown source symbol ${price.sourceSymbol}.`);
    }

    if (price.currency !== instrument.currency) {
      throw new Error(`${provider} returned ${price.currency} currency for ${price.sourceSymbol}; expected ${instrument.currency}.`);
    }

    const unconfirmedCloseReason = getUnconfirmedMarketCloseReason({
      priceDate: price.priceDate,
      fetchedAt,
      priceSource: instrument.priceSource,
      sourceExchange: instrument.priceSourceExchange ?? instrument.exchange
    });

    if (unconfirmedCloseReason) {
      return [];
    }

    return [
      {
        instrumentId: instrument.id,
        priceDate: price.priceDate,
        closePrice: price.closePrice,
        currency: price.currency,
        provider,
        sourceSymbol: price.sourceSymbol,
        isAdjusted: false,
        isEstimated: price.isEstimated ?? false,
        fetchedAt
      }
    ];
  });
}

export function countUnconfirmedMarketClosePrices(
  instruments: PriceEnabledInstrument[],
  providerPrices: InstrumentPriceProviderPrice[],
  fetchedAt: string
): number {
  const instrumentsBySourceSymbol = new Map(instruments.map((instrument) => [instrument.priceSourceSymbol, instrument]));

  return providerPrices.filter((price) => {
    const instrument = instrumentsBySourceSymbol.get(price.sourceSymbol);
    if (!instrument || price.currency !== instrument.currency) {
      return false;
    }

    return (
      getUnconfirmedMarketCloseReason({
        priceDate: price.priceDate,
        fetchedAt,
        priceSource: instrument.priceSource,
        sourceExchange: instrument.priceSourceExchange ?? instrument.exchange
      }) !== null
    );
  }).length;
}

class InstrumentPriceIngestionError extends Error {
  readonly result: InstrumentPriceIngestionResult;

  constructor(message: string, result: InstrumentPriceIngestionResult) {
    super(message);
    this.name = "InstrumentPriceIngestionError";
    this.result = result;
  }
}

type ProviderRunOutcome =
  | { status: "succeeded"; result: InstrumentPriceProviderRunResult }
  | { status: "failed"; failure: InstrumentPriceProviderRunFailure; result?: InstrumentPriceProviderRunResult };

async function runProvider(input: {
  scheduledThrough?: string;
  providerConfig: InstrumentPriceProviderConfig;
  jobRunId: string;
  fetchedAt: string;
  now: () => Date;
  instrumentPriceRepository: InstrumentPriceRepository;
  jobRunRepository: JobRunRepository;
}): Promise<ProviderRunOutcome> {
  const { providerConfig, fetchedAt, now, instrumentPriceRepository, jobRunRepository } = input;
  let dataProviderRun: DataProviderRun | null = null;
  let observation: InstrumentPriceProviderResult["sourceObservation"];
  let observationFinished = false;
  const persistence: SourcePersistenceOutcome[] = [];

  try {
    dataProviderRun = await jobRunRepository.createDataProviderRun({
      jobRunId: input.jobRunId,
      provider: providerConfig.provider.name,
      dataKind: INSTRUMENT_PRICE_DATA_KIND,
      providerStartedAt: providerConfig.provider.name === "FundRock" ? now().toISOString() : fetchedAt
    });
    if (providerConfig.derive) {
      const changed = await providerConfig.derive();
      const finished = await jobRunRepository.finishDataProviderRun(dataProviderRun.id, {
        status: "succeeded", finishedAt: now().toISOString(), recordsInserted: changed, recordsSkipped: 0
      });
      return { status: "succeeded", result: { provider: providerConfig.provider.name, priceSource: providerConfig.priceSource,
        dataProviderRun: finished, fetchedAt, recordsInserted: changed, recordsSkipped: 0,
        recordsSkippedByClosePolicy: 0, instrumentPrices: [] } };
    }
    let instruments = await instrumentPriceRepository.listPriceEnabledInstrumentsBySource({
      priceSource: providerConfig.priceSource,
      sourceSymbols: providerConfig.sourceSymbols
    });
    const listed = ["yahoo_finance","eastmoney"].includes(providerConfig.priceSource);
    if (listed && input.scheduledThrough && instrumentPriceRepository.listSnapshotPrices) {
      const through = input.scheduledThrough;
      const policy = await instrumentPriceRepository.loadListedEvidence?.(through, instruments.map(i => i.id), through);
      instruments = instruments.filter(i => !suppressListedRequest(policy, i.id, through));
      const prior = new Map<string,string>();
      for (const row of instruments) {
        if (policy && through >= policy.effectiveFrom) continue;
        const required = resolveMarketCalendar({...row, assetType: row.assetType ?? "", priceUpdateEnabled:true}, through).requiredClose;
        if (required) prior.set(row.id, required);
      }
      if (prior.size) {
        const prices = await instrumentPriceRepository.listSnapshotPrices(through, [...prior.keys()]);
        instruments = instruments.filter(row => {
          if (!prior.has(row.id)) return true;
          const [winner] = selectLatestPriceRecordsByDistinctDates(prices.filter(p => p.instrumentId === row.id && p.currency === row.currency), 1);
          return !winner || winner.priceDate !== prior.get(row.id) || winner.isAdjusted || winner.isEstimated ||
            winner.sourceSymbol !== row.priceSourceSymbol || winner.source !== providerConfig.provider.name;
        });
      }
    }
    const groups = new Map<string, PriceEnabledInstrument[]>();
    for (const instrument of instruments) {
      const key = listed ? JSON.stringify([instrument.priceSourceSymbol, instrument.priceSourceExchange ?? instrument.exchange,
        instrument.currency]) : instrument.id;
      const members = groups.get(key) ?? [];
      members.push(instrument);
      groups.set(key, members);
    }
    const requests = Array.from(groups.values(), group => group[0]);
    const providerResult: InstrumentPriceProviderResult = instruments.length === 0
      ? { provider: providerConfig.provider.name, fetchedAt, prices: [] }
      : await providerConfig.provider.fetchLatestPrices({
          instruments: toProviderInstruments(requests, providerConfig.providerInstrumentNames),
          fetchedAt: providerConfig.provider.name === "FundRock" ? now().toISOString() : fetchedAt,
          sourceContext: { jobRunId: input.jobRunId, providerRunId: dataProviderRun.id }
        });
    observation = providerResult.sourceObservation;
    if (providerResult.kernelNtaPlans) {
      let changed = 0;
      for (const plan of providerResult.kernelNtaPlans) changed += await applyKernelNtaPlan(plan);
      const finishedProviderRun = await jobRunRepository.finishDataProviderRun(dataProviderRun.id, {
        status: "succeeded", finishedAt: now().toISOString(), recordsInserted: changed, recordsSkipped: 0
      });
      return { status: "succeeded", result: { provider: providerConfig.provider.name, priceSource: providerConfig.priceSource,
        dataProviderRun: finishedProviderRun, fetchedAt: providerResult.fetchedAt, recordsInserted: changed,
        recordsSkipped: 0, recordsSkippedByClosePolicy: 0, instrumentPrices: [] } };
    }
    const failedIds = new Set(providerResult.items?.filter(item => item.status !== "success").map(item => item.key) ?? []);
    const priceInputs: CreateInstrumentPriceInput[] = [];
    let recordsSkippedByClosePolicy = 0;
    if (providerResult.items) {
      // Match outcomes by request identity even when two exchanges reuse the same symbol.
      for (const members of groups.values()) {
        const item = providerResult.items.find(row => row.key === members[0].id);
        if (item?.status !== "success") {
          for (const member of members) failedIds.add(member.id);
          continue;
        }
        for (const member of members) {
          priceInputs.push(...toInstrumentPriceInputs([member], [item.value], providerResult.provider, providerResult.fetchedAt));
          recordsSkippedByClosePolicy += countUnconfirmedMarketClosePrices([member], [item.value], providerResult.fetchedAt);
        }
      }
    } else {
      if (new Set(instruments.map(i => i.priceSourceSymbol)).size !== instruments.length) {
        throw new Error("Ambiguous prices require per-instrument outcomes.");
      }
      const failed = instruments.filter(i => failedIds.has(i.id)).map(i => i.priceSourceSymbol);
      priceInputs.push(...toInstrumentPriceInputs(instruments, providerResult.prices, providerConfig.provider.name,
        providerResult.fetchedAt, [...(providerResult.skippedSourceSymbols ?? []), ...failed]));
      recordsSkippedByClosePolicy = countUnconfirmedMarketClosePrices(instruments, providerResult.prices, providerResult.fetchedAt);
    }
    persistence.push(...instruments.filter(i => failedIds.has(i.id)).map(i => ({ instrumentId: i.id, status: "failed" as const })));
    const instrumentPrices: InstrumentPriceRecord[] = [];
    let recordsInserted = 0;
    let recordsSkipped = recordsSkippedByClosePolicy + (providerResult.skippedSourceSymbols?.length ?? 0);

    if (recordsSkippedByClosePolicy > 0) {
      console.log("Skipped unconfirmed market close prices.", {
        provider: providerConfig.provider.name,
        priceSource: providerConfig.priceSource,
        recordsSkippedByClosePolicy
      });
    }

    const existingFundPrices = providerConfig.provider.name === "FundRock"
      ? await instrumentPriceRepository.listExistingFundRockPrices?.(priceInputs) ?? [] : [];
    for (const priceInput of priceInputs) {
      let insertResult: InsertInstrumentPriceResult;
      const identical = existingFundPrices.find(row => row.instrumentId === priceInput.instrumentId && row.priceDate === priceInput.priceDate
        && row.currency === priceInput.currency && row.provider === priceInput.provider && !row.isAdjusted && !row.isEstimated
        && new Decimal(row.closePrice).eq(priceInput.closePrice));
      try { insertResult = identical ? { record: identical, inserted: false } : await instrumentPriceRepository.insertInstrumentPriceIfNotExists(priceInput); }
      catch (error) {
        persistence.push({ instrumentId: priceInput.instrumentId, status: "unknown" });
        if (providerConfig.provider.name !== "FundRock") throw error;
        continue;
      }
      instrumentPrices.push(insertResult.record);
      const record = insertResult.record;
      const persistedMatches = providerConfig.provider.name !== "FundRock" || (record.instrumentId === priceInput.instrumentId && record.provider === priceInput.provider
        && record.priceDate === priceInput.priceDate && record.currency === priceInput.currency
        && Boolean(record.isAdjusted) === Boolean(priceInput.isAdjusted) && Boolean(record.isEstimated) === Boolean(priceInput.isEstimated)
        && new Decimal(record.closePrice).eq(priceInput.closePrice));
      persistence.push({ instrumentId: priceInput.instrumentId, status: !persistedMatches ? "deferred_or_different" : insertResult.inserted ? "inserted" : "existing_or_corrected" });

      if (insertResult.inserted) {
        recordsInserted += 1;
      } else {
        recordsSkipped += 1;
      }
    }

    const incomplete = failedIds.size > 0 || persistence.some(row => row.status === "unknown" || row.status === "deferred_or_different");
    if (observation) { await observation.complete(persistence); observationFinished = true; }
    const errorMessage = incomplete ? `Some instrument prices could not be acquired or persisted.${observation ? ` (diagnostic ${observation.diagnosticId}).` : ""}` : null;
    const finishedProviderRun = await jobRunRepository.finishDataProviderRun(dataProviderRun.id, {
      status: incomplete ? "failed" : "succeeded", finishedAt: now().toISOString(), recordsInserted, recordsSkipped, errorMessage
    });
    const result = { provider: providerConfig.provider.name, priceSource: providerConfig.priceSource, dataProviderRun: finishedProviderRun,
      fetchedAt: providerResult.fetchedAt, recordsInserted, recordsSkipped, recordsSkippedByClosePolicy, instrumentPrices };
    return incomplete ? { status: "failed", result, failure: {provider: providerConfig.provider.name, priceSource: providerConfig.priceSource, dataProviderRun: finishedProviderRun, errorMessage: errorMessage!} } : {status: "succeeded", result};

  } catch (error) {
    if (observation && !observationFinished) {
      try { await observation.complete(persistence); }
      catch { console.error("FundRock persistence observation could not be finalized.", { diagnosticId: observation.diagnosticId }); }
    }
    const errorMessage = `${observation ? `Diagnostic ${observation.diagnosticId}: ` : ""}${sanitizeErrorMessage(error)}`.slice(0,500);
    const failedProviderRun =
      dataProviderRun === null
        ? null
        : await markProviderRunFailedBestEffort({
            jobRunRepository,
            dataProviderRunId: dataProviderRun.id,
            finishedAt: now().toISOString(),
            errorMessage
          });

    return {
      status: "failed",
      failure: {
        provider: providerConfig.provider.name,
        priceSource: providerConfig.priceSource,
        dataProviderRun: failedProviderRun,
        errorMessage
      }
    };
  }
}

function summarizeProviderFailures(failures: InstrumentPriceProviderRunFailure[]): string {
  return failures.map((failure) => `${failure.provider}: ${failure.errorMessage}`).join("; ").slice(0, 500);
}

function sanitizeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.slice(0, 500);
  }

  return "Unknown instrument price ingestion error.";
}

async function markProviderRunFailedBestEffort(input: {
  jobRunRepository: JobRunRepository;
  dataProviderRunId: string;
  finishedAt: string;
  errorMessage: string;
}): Promise<DataProviderRun | null> {
  try {
    return await input.jobRunRepository.finishDataProviderRun(input.dataProviderRunId, {
      status: "failed",
      finishedAt: input.finishedAt,
      errorMessage: input.errorMessage
    });
  } catch (failureMarkingError) {
    console.error("Failed to mark instrument price data provider run as failed.", {
      dataProviderRunId: input.dataProviderRunId,
      errorMessage: sanitizeErrorMessage(failureMarkingError)
    });
    return null;
  }
}
