import { ingestLatestInstrumentPrices } from "./instrumentPriceIngestionService";
import type {
  CreateInstrumentPriceInput,
  CurrencyCode,
  DataKind,
  DataProviderRun,
  InstrumentPriceRecord,
  JobRun,
  JobTriggerSource
} from "@family-ledger/shared";
import { FundRockPieUnitPriceProvider } from "../providers/FundRockPieUnitPriceProvider";
import type { IInstrumentPriceProvider, InstrumentPriceProviderInstrument } from "../providers/IInstrumentPriceProvider";
import {
  type InsertInstrumentPriceResult,
  type PriceEnabledInstrument
} from "../repositories/instrumentPriceRepository";

export const FUNDROCK_PROVIDER_NAME = "FundRock";
export const FUNDROCK_PRICE_JOB_NAME = "update-prices";

export const FUNDROCK_FOUNDATION_SERIES_FUNDS: Record<string, string> = {
  FS_NASDAQ_100: "Foundation Series Nasdaq-100 Fund",
  FS_TOTAL_WORLD: "Foundation Series Total World Fund",
  FS_US_500: "Foundation Series US 500 Fund"
};

interface InstrumentPriceRepository {
  listPriceEnabledInstrumentsBySource(input: {
    priceSource: "custom";
    sourceSymbols: string[];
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

export interface FundRockPriceIngestionResult {
  jobRun: JobRun;
  dataProviderRun: DataProviderRun;
  fetchedAt: string;
  provider: string;
  recordsInserted: number;
  recordsSkipped: number;
  instrumentPrices: InstrumentPriceRecord[];
}

export interface IngestLatestFundRockPieUnitPricesOptions {
  fetchedAt?: string;
  now?: () => Date;
  triggerSource?: JobTriggerSource;
  triggeredByUserId?: string | null;
  triggerRequestId?: string | null;
  provider?: IInstrumentPriceProvider;
  instrumentPriceRepository?: InstrumentPriceRepository;
  jobRunRepository?: JobRunRepository;
}

export async function ingestLatestFundRockPieUnitPrices(
  options: IngestLatestFundRockPieUnitPricesOptions = {}
): Promise<FundRockPriceIngestionResult> {
  const repository = options.instrumentPriceRepository;
  const result = await ingestLatestInstrumentPrices({ ...options,
    providerConfigs: [{ priceSource: "custom", provider: options.provider ?? new FundRockPieUnitPriceProvider(),
      sourceSymbols: Object.keys(FUNDROCK_FOUNDATION_SERIES_FUNDS), providerInstrumentNames: FUNDROCK_FOUNDATION_SERIES_FUNDS }],
    instrumentPriceRepository: repository ? {
      listPriceEnabledInstrumentsBySource: () => repository.listPriceEnabledInstrumentsBySource({ priceSource: "custom", sourceSymbols: Object.keys(FUNDROCK_FOUNDATION_SERIES_FUNDS) }),
      insertInstrumentPriceIfNotExists: input => repository.insertInstrumentPriceIfNotExists(input)
    } : undefined
  });
  const run = result.providerRuns[0];
  return { jobRun: result.jobRun, dataProviderRun: run.dataProviderRun, fetchedAt: run.fetchedAt,
    provider: run.provider, recordsInserted: run.recordsInserted, recordsSkipped: run.recordsSkipped, instrumentPrices: run.instrumentPrices };
}

export function toProviderInstruments(instruments: PriceEnabledInstrument[]): InstrumentPriceProviderInstrument[] {
  return instruments.map(instrument => {
    const providerInstrumentName = FUNDROCK_FOUNDATION_SERIES_FUNDS[instrument.priceSourceSymbol];
    if (!providerInstrumentName) throw new Error("Unsupported FundRock source symbol.");
    if (instrument.currency !== "NZD") throw new Error("FundRock instruments must use NZD currency.");
    return { instrumentId: instrument.id, sourceSymbol: instrument.priceSourceSymbol, providerInstrumentName, currency: instrument.currency };
  });
}

export function toInstrumentPriceInputs(
  instruments: PriceEnabledInstrument[],
  providerPrices: Array<{ sourceSymbol: string; priceDate: string; closePrice: string; currency: CurrencyCode }>,
  provider: string,
  fetchedAt: string
): CreateInstrumentPriceInput[] {
  const instrumentsBySourceSymbol = new Map(instruments.map((instrument) => [instrument.priceSourceSymbol, instrument]));

  return providerPrices.map((price) => {
    const instrument = instrumentsBySourceSymbol.get(price.sourceSymbol);

    if (!instrument) {
      throw new Error(`FundRock provider returned an unknown source symbol ${price.sourceSymbol}.`);
    }

    if (price.currency !== "NZD") {
      throw new Error(`FundRock provider returned non-NZD currency for ${price.sourceSymbol}.`);
    }

    return {
      instrumentId: instrument.id,
      priceDate: price.priceDate,
      closePrice: price.closePrice,
      currency: price.currency,
      provider,
      sourceSymbol: price.sourceSymbol,
      isAdjusted: false,
      fetchedAt
    };
  });
}
