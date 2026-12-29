import { compareListedClose, type ListedEvidence } from "./listedSessionPrice";
import { historicalNav, type ClosureDecision, type KernelClosureEvidence } from "./historicalNav";
export type { ClosureDecision, KernelClosureEvidence } from "./historicalNav";
import { closurePolicyStart, kernelClosureDate, nasdaqFundClosureDate, historicalRuleVersion, calendarVersion, historicalListingCandidate, resolveMarketCalendar } from "./marketCalendar";
import { calculatePortfolioSnapshotValuation, MARKET_DATA_SOURCE_DEFINITIONS, selectLatestPriceRecordsByDistinctDates, type HoldingSummary, type Instrument, type PriceRecord, type PortfolioSnapshotValuation, type ExchangeRateRecord, type SnapshotWarning } from "./index";

export function isFundRockPublishedNavInstrument(instrument: Pick<Instrument, "priceSource" | "priceSourceSymbol">): boolean {
  const source = MARKET_DATA_SOURCE_DEFINITIONS.find(row => row.key === "fundrock");
  return instrument.priceSource === source?.priceSource && Boolean(source?.sourceSymbols?.includes(instrument.priceSourceSymbol ?? ""));
}

export interface SnapshotInputAvailability {
  instrumentId: string;
  requiresDailyPrice: boolean;
  priceDate: string | null;
}

export class SnapshotPendingError extends Error {
  readonly code = "SNAPSHOT_PENDING";
  constructor(readonly snapshotDate: string) { super("Snapshot remains pending required historical inputs."); }
}

/** Apply the same publication gate to jobs, transaction plans, and manual repairs. */
interface SnapshotInputs {
  listed?: ListedEvidence;
  evidence?: KernelClosureEvidence;
  holdings: readonly HoldingSummary[]; instruments: readonly Instrument[]; prices: readonly PriceRecord[]; fxRates: readonly ExchangeRateRecord[];
}

type Calculation = Parameters<typeof calculatePortfolioSnapshotValuation>[0] & SnapshotInputs;

export function calculateEligibleSnapshot(input: Calculation) {
  return evaluateInputs(input.snapshotDate, input, "current", [], prices => calculatePortfolioSnapshotValuation({ ...input, prices }));
}

export function compareSnapshotPolicy(input: Calculation, policy: "baseline" | "listed" | "current") {
  const decisions: ClosureDecision[] = [];
  const valuation = evaluateInputs(input.snapshotDate, input, policy, decisions,
    prices => calculatePortfolioSnapshotValuation({ ...input, prices }));
  return { valuation, decisions };
}

export function withSnapshotEligibility(valuation: PortfolioSnapshotValuation, input: SnapshotInputs) {
  return evaluateInputs(valuation.snapshotDate, input, "current", [], () => valuation);
}

function evaluateInputs(snapshotDate: string, input: SnapshotInputs, policy: "baseline" | "listed" | "current",
  decisions: ClosureDecision[], calculate: (prices: PriceRecord[]) => PortfolioSnapshotValuation): PortfolioSnapshotValuation {
  const replaced = new Set<PriceRecord>();
  const currencies = new Set(["NZD", "CNY", ...input.holdings.map(row => row.currency)]);
  currencies.delete("USD");
  const carried = new Map<string,string>();
  const notices: SnapshotWarning[] = [];
  const evidenceBlockers: Record<string, string> = {};
  const missingPriceDates: Record<string, string> = {};
  const eligibility = evaluateSnapshotEligibility({
    snapshotDate,
    inputs: input.holdings.filter(row => row.assetType !== "cash" && !/^[-+]?0(?:\.0+)?$/.test(row.quantity)).map(row => {
      const instrument = input.instruments.find(item => item.id === row.instrumentId);
      const fundSource = Boolean(instrument?.assetType === "mutual_fund" && isFundRockPublishedNavInstrument(instrument));
      const applyNavPolicy = fundSource && Boolean(instrument?.priceUpdateEnabled);
      const state = instrument?.priceSource === "kernel_estimate" && instrument.priceUpdateEnabled
        ? input.evidence?.states.find(s => s.instrument_id === instrument.id) : undefined;
      const boundary = typeof state?.foundation_from === "string" ? state.foundation_from : undefined;
      const kernel = policy === "current" && boundary && snapshotDate >= boundary && row.currency === "NZD";
      const candidates = input.prices.filter(item => item.instrumentId === row.instrumentId && item.currency === row.currency && item.priceDate <= snapshotDate);
      const venue = instrument?.priceSourceExchange ?? instrument?.exchange;
      const listed = policy === "current" && input.listed && instrument && compareListedClose({
        instrument, prices: input.prices, snapshotDate, effectiveFrom: input.listed.effectiveFrom,
        days: input.listed.days.filter(day => day.instrumentId === row.instrumentId),
        // The common eligibility gate below checks all required snapshot FX.
        fxReady: true
      });
      if (listed) {
        const { basis, trail, conflict, attention, missingSessions } = listed;
        if (!basis) {
          if (!listed.retry) evidenceBlockers[row.instrumentId] = listed.blocker ?? "invalid_basis";
          if ("retryDate" in listed) missingPriceDates[row.instrumentId] = listed.retryDate;
          return { instrumentId: row.instrumentId, priceDate: null, requiresDailyPrice: true };
        }
        if (basis.priceDate < snapshotDate) carried.set(row.instrumentId, basis.priceDate);
        const facts = {
          instrumentId: row.instrumentId, instrumentName: row.instrumentName, instrumentShortName: row.instrumentShortName,
          accountId: row.accountId, accountName: row.accountName, currency: row.currency, snapshotDate,
          venue: venue ?? undefined, priceDate: basis.priceDate, priceSource: basis.source ?? undefined,
          priceKind: "close" as const, basisPriceId: basis.id, ruleVersion: input.listed?.ruleVersion,
          missingSessions, attention
        };
        if (conflict) notices.push({...facts, code:"SESSION_TRADE_CONFLICT", sessionDate:basis.priceDate});
        for (const day of trail) notices.push({...facts, code:day.reason, sessionDate:day.date, sessionRevision:day.revision, gapRevision:day.gapRevision});
        return { instrumentId: row.instrumentId, priceDate: basis.priceDate, requiresDailyPrice: false };
      }
      const priorSession = instrument && instrument.assetType !== "mutual_fund" ? resolveMarketCalendar(instrument, snapshotDate).requiredClose
        ?? (policy !== "baseline" ? historicalListingCandidate(instrument, snapshotDate) : null) : null;
      // A lower-priority unadjusted row cannot authorize a different valuation winner.
      const governed = kernel || applyNavPolicy || Boolean(priorSession) || (policy === "current" && (
        (snapshotDate === kernelClosureDate && instrument?.symbol === "KN_SP500") ||
        (snapshotDate === nasdaqFundClosureDate && instrument?.symbol === "FS_NASDAQ_100")));
      const price = selectLatestPriceRecordsByDistinctDates(governed ? candidates : candidates.filter(item => !item.isAdjusted), 1)[0];
      if (kernel && boundary) {
        if (typeof state?.foundation_dirty_from === "string" && state.foundation_dirty_from <= snapshotDate) {
          throw new Error("Kernel reconciliation outstanding.");
        }
        const actual = price?.source === "Kernel Anchor" && price.isEstimated === false;
        const estimated = price?.isEstimated === true && (price.priceDate < boundary
          ? price.source === "Kernel Estimate (USF NTA)" && price.sourceSymbol === "USF.NZ"
          : price.source === "Kernel Estimate (Foundation US 500)" && price.sourceSymbol === "FS_US_500");
        if (price && price.isAdjusted === false && (actual || estimated)) {
          if (price.priceDate < snapshotDate) notices.push({
            code: "FUND_NAV_AS_OF", priceKind: estimated ? "estimate" : "nav", priceDate: price.priceDate,
            priceSource: price.source ?? undefined, snapshotDate, accountId: row.accountId, accountName: row.accountName,
            instrumentId: row.instrumentId, instrumentName: row.instrumentName, instrumentShortName: row.instrumentShortName,
            currency: row.currency
          });
          return { instrumentId: row.instrumentId, priceDate: price.priceDate, requiresDailyPrice: false };
        }
        if (price?.isEstimated || price?.isAdjusted) {
          return { instrumentId: row.instrumentId, priceDate: null, requiresDailyPrice: true };
        }
      }
      const nav = policy === "current" && instrument ? historicalNav(snapshotDate, instrument, input.instruments, candidates, price, input.evidence, input.listed?.effectiveFrom) : null;
      if (nav) {
        decisions.push(nav);
        if (!nav.basis || !price) {
          evidenceBlockers[row.instrumentId] = nav.blocker ?? "missing_nav_evidence";
          return { instrumentId: row.instrumentId, priceDate: null, requiresDailyPrice: true };
        }
        // Exclude competing rows only for this calculation. Ordinary selection and stored rows stay intact.
        for (const candidate of candidates) {
          if (candidate.priceDate === nav.predecessor && candidate !== nav.basis) replaced.add(candidate);
        }
        notices.push({
          code: "FUND_NAV_AS_OF", priceKind: "nav", priceDate: nav.basis.priceDate, priceSource: nav.basis.source!,
          ordinarySource: price.source!, ordinaryPriceId: price.id, basisPriceId: nav.basis.id,
          venue: nav.venue, snapshotDate, calendarVersion, ruleVersion: historicalRuleVersion,
          accountId: row.accountId, accountName: row.accountName, instrumentId: row.instrumentId,
          instrumentName: row.instrumentName, instrumentShortName: row.instrumentShortName, currency: row.currency
        });
        return { instrumentId: row.instrumentId, priceDate: nav.basis.priceDate, requiresDailyPrice: false };
      }
      if (priorSession && snapshotDate < closurePolicyStart && price?.priceDate === snapshotDate &&
          (price.isAdjusted || price.isEstimated)) {
        evidenceBlockers[row.instrumentId] = "invalid_exact_close";
        decisions.push({ instrumentId: row.instrumentId, venue: venue!, predecessor: priorSession, winner: price, blocker: "invalid_exact_close" });
        return { instrumentId: row.instrumentId, priceDate: null, requiresDailyPrice: true };
      }
      const closed = Boolean(priorSession && price && price.priceDate === priorSession &&
        !price.isAdjusted && !price.isEstimated && price.sourceSymbol === instrument?.priceSourceSymbol &&
        price.source === (instrument?.priceSource === "eastmoney" ? "Eastmoney" : "Yahoo Finance"));
      if (priorSession && price?.priceDate !== snapshotDate) {
        decisions.push({ instrumentId: row.instrumentId, venue: venue!, predecessor: priorSession, winner: price,
          ...(closed ? { basis: price } : { blocker: "missing_or_invalid_predecessor" }) });
      }
      if (closed && priorSession && venue) notices.push({
        code: "MARKET_CLOSED_AS_OF", priceDate: priorSession, snapshotDate, venue,
        calendarVersion, ...(snapshotDate < closurePolicyStart ? { ruleVersion: historicalRuleVersion } : {}), priceKind: "close", priceSource: price.source ?? undefined, accountId: row.accountId, accountName: row.accountName,
        instrumentId: row.instrumentId, instrumentName: row.instrumentName, instrumentShortName: row.instrumentShortName, currency: row.currency
      });
      if (priorSession && !closed && price?.priceDate !== snapshotDate) missingPriceDates[row.instrumentId] = priorSession;
      const conflictingNav = applyNavPolicy && price?.source === "FundRock" && price.sourceSymbol != null &&
        price.sourceSymbol !== instrument?.priceSourceSymbol;
      const publishedNav = Boolean(applyNavPolicy && !conflictingNav && price?.source === "FundRock" && !price.isAdjusted && !price.isEstimated);
      if (publishedNav && price && price.priceDate < snapshotDate) notices.push({
        code: "FUND_NAV_AS_OF", priceKind: "nav", priceSource: price.source ?? undefined, priceDate: price.priceDate, accountId: row.accountId, accountName: row.accountName,
        instrumentId: row.instrumentId, instrumentName: row.instrumentName, instrumentShortName: row.instrumentShortName, currency: row.currency
      });
      return { instrumentId: row.instrumentId, priceDate: conflictingNav || (governed && price?.isAdjusted) ? null : price?.priceDate ?? null, requiresDailyPrice: Boolean(!closed && !publishedNav && instrument?.priceUpdateEnabled && instrument.priceSource !== "manual" && instrument.priceSource !== "investnow_manual") };
    }),
    fxInputs: [...currencies].map(currency => ({ currency, rateDate: input.fxRates.filter(rate => rate.fromCurrency === currency && rate.toCurrency === "USD" && rate.rateType === "valuation" && rate.rateDate <= snapshotDate).map(rate => rate.rateDate).sort().at(-1) ?? null }))
  });
  // Provenance travels through the existing persisted warnings JSON for every writer.
  // A carried NAV contributes today's value but cannot repeat the last observed move.
  const active = input.evidence?.states.some(s => typeof s.foundation_from === "string" && snapshotDate >= s.foundation_from);
  const observed = input.listed && snapshotDate >= input.listed.effectiveFrom;
  if (active || observed) for (const n of notices) {
    if (n.code === "FUND_NAV_AS_OF" && n.priceDate) carried.set(n.instrumentId,n.priceDate);
  }
  const raw = calculate(input.prices.filter(row => !replaced.has(row) &&
    (!carried.has(row.instrumentId) || row.priceDate === carried.get(row.instrumentId))));
  const valuation = { ...raw,
    warnings: [...raw.warnings.filter(isOtherWarning), ...notices],
    accounts: raw.accounts.map(account => ({ ...account, warnings: [...account.warnings.filter(isOtherWarning), ...notices.filter(row => row.accountId === account.accountId)] }))
  };
  if (eligibility.status === "ready" && valuation.marketValueUsd !== null && valuation.accounts.every(a => a.marketValueUsd !== null)) return { ...valuation, publicationStatus: "ready" };
  return { ...valuation, publicationStatus: "pending", ...(Object.keys(evidenceBlockers).length ? { evidenceBlockers } : {}), ...(Object.keys(missingPriceDates).length ? { missingPriceDates } : {}), missingInstrumentIds: eligibility.status === "pending" ? eligibility.missingInstrumentIds : [], missingFxCurrencies: eligibility.status === "pending" ? eligibility.missingFxCurrencies : [] };
}

function isOtherWarning(row: SnapshotWarning) {
  return !row.sessionDate && row.code !== "FUND_NAV_AS_OF" && row.code !== "MARKET_CLOSED_AS_OF";
}

export type SnapshotEligibility =
  | { status: "ready" }
  | { status: "pending"; missingInstrumentIds: string[]; missingFxCurrencies: string[] };

function assertDate(date: string): void {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error("Expected a real YYYY-MM-DD calendar date.");
  }
}

/** The snapshot business date is already resolved by the caller, not viewer-local. */
export function evaluateSnapshotEligibility(input: { snapshotDate: string; inputs: readonly SnapshotInputAvailability[]; fxInputs?: readonly { currency: string; rateDate: string | null }[] }): SnapshotEligibility {
  assertDate(input.snapshotDate);
  const weekday = new Date(`${input.snapshotDate}T00:00:00Z`).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  const missing = input.inputs.filter(item => {
    if (item.priceDate === null) return true;
    assertDate(item.priceDate);
    return item.priceDate > input.snapshotDate || (!weekend && item.requiresDailyPrice && item.priceDate !== input.snapshotDate);
  });
  const missingFxCurrencies = (input.fxInputs ?? []).filter(item => {
    if (item.rateDate === null) return true;
    assertDate(item.rateDate);
    return item.rateDate > input.snapshotDate;
  }).map(item => item.currency);
  return missing.length || missingFxCurrencies.length ? { status: "pending", missingInstrumentIds: [...new Set(missing.map(item => item.instrumentId))], missingFxCurrencies: [...new Set(missingFxCurrencies)] } : { status: "ready" };
}

export interface SnapshotResolution<T> {
  requestedDate: string;
  actualSnapshotDate: string | null;
  isFallback: boolean;
  reason: "EXACT" | "PREVIOUS_SNAPSHOT" | "NO_SNAPSHOT";
  value: T | null;
}

/** Callers supply history already restricted to the authorized account/purpose scope. */
export function resolveSnapshotAtOrBefore<T extends { snapshotDate: string }>(
  history: readonly T[], requestedDate: string, valid: (snapshot: T) => boolean = () => true
): SnapshotResolution<T> {
  assertDate(requestedDate);
  let value: T | null = null;
  for (const snapshot of history) {
    assertDate(snapshot.snapshotDate);
    if (snapshot.snapshotDate <= requestedDate && valid(snapshot) && (!value || snapshot.snapshotDate > value.snapshotDate)) value = snapshot;
  }
  return snapshotResolution(requestedDate, value);
}

/** Resolve distinct dates in chronological order over already scoped, possibly cached history. */
export function resolveSnapshotDates<T extends { snapshotDate: string }>(
  history: readonly T[], requestedDates: readonly string[], valid: (snapshot: T) => boolean
): SnapshotResolution<T>[] {
  for (const row of history) assertDate(row.snapshotDate);
  const rows = [...history].sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  let cursor = 0;
  let value: T | null = null;
  return [...new Set(requestedDates)].sort().map(requestedDate => {
    assertDate(requestedDate);
    while (cursor < rows.length && rows[cursor].snapshotDate <= requestedDate) {
      const row = rows[cursor++];
      // Stable sorting and a strict advance preserve the first valid row on ties.
      if (valid(row) && (!value || row.snapshotDate > value.snapshotDate)) value = row;
    }
    return snapshotResolution(requestedDate, value);
  });
}

function snapshotResolution<T extends { snapshotDate: string }>(requestedDate: string, value: T | null): SnapshotResolution<T> {
  const isFallback = value !== null && value.snapshotDate !== requestedDate;
  return { requestedDate, actualSnapshotDate: value?.snapshotDate ?? null, isFallback, reason: !value ? "NO_SNAPSHOT" : isFallback ? "PREVIOUS_SNAPSHOT" : "EXACT", value };
}
