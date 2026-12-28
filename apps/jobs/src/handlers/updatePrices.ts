import type { Context, ScheduledEvent } from "aws-lambda";
import { checkMarkets, recoverHistoricalPrices } from "../services/priceRecoveryService";
import { isSessionDate, sessionBenchmarks, type MarketCheck } from "@family-ledger/shared";
import { retryHistoricalPriceGaps } from "../repositories/priceAcquisitionRepository";
import { completedSnapshotDate } from "../services/snapshotRepairService";
import {
  ingestLatestInstrumentPrices,
  UPDATE_PRICES_JOB_NAME,
  parsePriceProviderScope,
  type IngestLatestInstrumentPricesOptions,
  type InstrumentPriceIngestionResult
} from "../services/instrumentPriceIngestionService";
import { logScheduledJob, sanitizeScheduledJobError } from "../utils/scheduledJobLogging";

interface MarketDataJobEvent extends Partial<ScheduledEvent> {
  marketCheck?: MarketCheck;
  detail?: { providerScope?: unknown };
  triggerSource?: IngestLatestInstrumentPricesOptions["triggerSource"];
  triggeredByUserId?: string | null;
  triggerRequestId?: string | null;
}

export interface UpdatePricesHandlerDependencies {
  checkMarkets?:typeof checkMarkets;
  ingestLatestInstrumentPrices: (options?: IngestLatestInstrumentPricesOptions) => Promise<InstrumentPriceIngestionResult>;
  recoverHistoricalPrices?: typeof recoverHistoricalPrices;
  retryHistoricalPriceGaps?: typeof retryHistoricalPriceGaps;
}

export function createUpdatePricesHandler(
  dependencies: UpdatePricesHandlerDependencies = { ingestLatestInstrumentPrices, recoverHistoricalPrices, retryHistoricalPriceGaps, checkMarkets }
): (event?: MarketDataJobEvent, context?: Pick<Context, "getRemainingTimeInMillis">) => Promise<void> {
  return async (event: MarketDataJobEvent = {}, context?: Pick<Context, "getRemainingTimeInMillis">): Promise<void> => {
    const providerScope = parsePriceProviderScope(event.detail?.providerScope);
    const eventId = event.id ?? event.triggerRequestId ?? "manual";
    const eventTime = event.time ?? new Date().toISOString();

    logScheduledJob({
      jobName: UPDATE_PRICES_JOB_NAME,
      eventId,
      eventTime,
      status: "started"
    });

    try {
      if ("marketCheck" in event) {
        const check = event.marketCheck;
        if (!check || !event.triggeredByUserId || event.triggerSource!=="manual" || !dependencies.checkMarkets ||
            !isSessionDate(check.date) || check.date>completedSnapshotDate(new Date().toISOString()) ||
            !(check.venue==="ALL" || Object.hasOwn(sessionBenchmarks,check.venue))) throw new Error("Invalid market check.");
        const failed = await dependencies.checkMarkets(check.date,false,18000,{actor:event.triggeredByUserId,venue:check.venue});
        if (failed.length) throw new Error("Market checks incomplete.");
        logScheduledJob({jobName:UPDATE_PRICES_JOB_NAME,eventId,eventTime,status:"succeeded"});
        return;
      }
      if (dependencies.checkMarkets && event.time && event.triggerSource!=="manual" && providerScope!=="fundrock") {
        const failed = await dependencies.checkMarkets(completedSnapshotDate(eventTime),false,15000).catch(()=>["batch"]);
        if (failed.length) console.warn("Market checks incomplete.",failed);
      }
      const acquisition = await Promise.allSettled([dependencies.ingestLatestInstrumentPrices({
        providerScope,
        scheduledThrough: event.time && event.triggerSource !== "manual" ? completedSnapshotDate(eventTime) : undefined,
        triggerSource: event.triggerSource,
        triggeredByUserId: event.triggeredByUserId,
        triggerRequestId: event.triggerRequestId
      })]);
      if (providerScope !== "fundrock" && event.triggerSource === "manual") await dependencies.retryHistoricalPriceGaps?.();
      const coverage = providerScope === "fundrock" ? undefined : await dependencies.recoverHistoricalPrices?.({ manual: event.triggerSource === "manual", throughDate: completedSnapshotDate(eventTime),
        budgetMs: Math.max(0, Math.min(30000, (context?.getRemainingTimeInMillis() ?? 40000) - 10000)) });
      if (coverage) console.log("Historical price recovery coverage.", coverage);
      if (acquisition[0].status === "rejected") throw acquisition[0].reason;
      const result = acquisition[0].value;
      logScheduledJob({
        jobName: UPDATE_PRICES_JOB_NAME,
        eventId,
        eventTime,
        status: "succeeded",
        jobRunId: result.jobRun.id,
        recordsInserted: result.recordsInserted,
        recordsSkipped: result.recordsSkipped
      });
    } catch (error) {
      logScheduledJob({
        jobName: UPDATE_PRICES_JOB_NAME,
        eventId,
        eventTime,
        status: "failed",
        errorMessage: sanitizeScheduledJobError(error)
      });
      throw error;
    }
  };
}

export const handler = createUpdatePricesHandler();
