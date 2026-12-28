import Decimal from "decimal.js";
import { selectLatestPriceRecordsByDistinctDates, type Instrument, type PriceRecord } from "./index";
import { historicalListingCandidate, resolveMarketCalendar, calendarVenues, isSessionDate, type SessionVenue } from "./marketCalendar";

/** Current dated evidence for one listing, resolved from the same revision as its prices. */
export interface ListedDay {
  instrumentId: string;
  sourceSymbol: string;
  date: string;
  venue: SessionVenue;
  revision: number;
  gapRevision?: number;
  status: "OPEN" | "CLOSED" | "PENDING" | "ERROR";
  lookup: "missing" | "confirmed" | "failed" | "exhausted" | "unknown";
  unsafe?: boolean;
}

export interface ListedEvidence {
  effectiveFrom: string;
  ruleVersion: string;
  days: ListedDay[];
}

/** Undefined preserves the dated calendar outside this policy. */
export function suppressListedRequest(policy: ListedEvidence | undefined, id: string, date: string) {
  if (!policy || date < policy.effectiveFrom) return;
  const day = policy.days.find(d => d.instrumentId === id && d.date === date);
  return day?.status === "CLOSED" || day?.lookup === "confirmed";
}

interface ListedInput {
  instrument: Pick<Instrument,"id"|"active"|"assetType"|"currency"|"exchange"|"priceUpdateEnabled"|
    "priceSource"|"priceSourceSymbol"|"priceSourceExchange">;
  prices: readonly PriceRecord[];
  days: readonly ListedDay[];
  snapshotDate: string;
  effectiveFrom: string;
  fxReady: boolean;
}

interface Carry {
  date: string;
  revision: number;
  gapRevision?: number;
  reason: "MARKET_CLOSED_AS_OF" | "INSTRUMENT_ASSUMED_SUSPENDED_AS_OF" |
    "INSTRUMENT_SUSPENDED_AS_OF" | "PRICE_SOURCE_UNAVAILABLE_AS_OF";
  retry: boolean;
}

/** Undefined delegates to the legacy policy. A null basis blocks publication. */
export function compareListedClose(input: ListedInput) {
  const {instrument, snapshotDate, effectiveFrom} = input;
  if (!isSessionDate(snapshotDate) || !isSessionDate(effectiveFrom)) throw new Error("Invalid policy date.");
  if (snapshotDate < effectiveFrom || !instrument.active || !["stock","etf"].includes(instrument.assetType)) return;
  const [venue] = calendarVenues(instrument);
  if (!venue) return;
  const blocked = {basis:null,trail:[] as Carry[],missingSessions:0,attention:"review",conflict:true,
    blocker:"invalid_basis_or_evidence",retry:false};
  if (!input.fxReady) return {...blocked,blocker:"missing_fx",retry:true,conflict:false};
  const [basis] = selectLatestPriceRecordsByDistinctDates(input.prices.filter(p =>
    p.instrumentId === instrument.id && p.priceDate <= snapshotDate),1);
  if (basis?.source === "manual" && basis.priceDate === snapshotDate) return;
  if (!basis) return {...blocked,blocker:"missing_price",retry:true,conflict:false};
  if (!isSessionDate(basis.priceDate) || basis.isAdjusted !== false || basis.isEstimated !== false ||
      basis.currency !== instrument.currency || basis.sourceSymbol !== instrument.priceSourceSymbol ||
      basis.source !== (instrument.priceSource === "eastmoney" ? "Eastmoney" : "Yahoo Finance") ||
      !/^\d+(?:\.\d+)?$/.test(basis.closePrice) || !new Decimal(basis.closePrice).gt(0)) return blocked;

  const evidence = new Map<string,ListedDay>();
  for (const day of input.days) {
    if (day.date < basis.priceDate || day.date > snapshotDate) continue;
    if (!isSessionDate(day.date) || day.venue !== venue || day.instrumentId !== instrument.id ||
        day.sourceSymbol !== instrument.priceSourceSymbol || evidence.has(day.date) ||
        !Number.isSafeInteger(day.revision) || day.revision < 1) return blocked;
    evidence.set(day.date,day);
  }
  const exact = evidence.get(basis.priceDate);
  if (exact?.unsafe) return {...blocked,blocker:"unsafe_action"};
  const conflict = exact?.lookup === "confirmed" || exact?.status === "CLOSED";
  const trail: Carry[] = [];
  let missingSessions = 0;
  for (let ms = Date.parse(basis.priceDate)+86400000; ms <= Date.parse(snapshotDate); ms += 86400000) {
    const cursor = new Date(ms);
    const date = cursor.toISOString().slice(0,10);
    const day = evidence.get(date);
    if (day?.unsafe) return {...blocked,blocker:"unsafe_action"};
    if (cursor.getUTCDay() % 6 === 0) {
      if (day && day.status !== "CLOSED") return blocked;
      continue;
    }
    if (date < effectiveFrom) {
      const required = resolveMarketCalendar(instrument,date).requiredClose ?? historicalListingCandidate(instrument,date);
      if (required !== basis.priceDate) return blocked;
      continue;
    }
    if (!day || day.status === "PENDING" || day.status === "ERROR") {
      return {...blocked,blocker:"session_pending",retryDate:date,retry:true,conflict:false};
    }
    const revision = day.revision;
    if (day.status === "CLOSED") {
      trail.push({date,revision,reason:"MARKET_CLOSED_AS_OF",retry:false});
    } else if (day.status !== "OPEN") {
      return blocked;
    } else if (day.lookup === "exhausted") {
      trail.push({date,revision,gapRevision:day.gapRevision,reason:"PRICE_SOURCE_UNAVAILABLE_AS_OF",retry:true});
    } else if (day.lookup === "missing" || day.lookup === "confirmed") {
      missingSessions++;
      const confirmed = day.lookup === "confirmed";
      trail.push({date,revision,gapRevision:day.gapRevision,retry:!confirmed,reason:confirmed ?
        "INSTRUMENT_SUSPENDED_AS_OF" : "INSTRUMENT_ASSUMED_SUSPENDED_AS_OF"});
    } else return {...blocked,retryDate:date,blocker:"lookup_pending",retry:true,conflict:false,attention:"silent"};
  }
  const attention = conflict || missingSessions >= 6 ? "review" : missingSessions >= 3 ? "reminder" : "silent";
  return {basis,trail,missingSessions,attention,conflict,blocker:null,retry:trail.some(day=>day.retry)};
}
