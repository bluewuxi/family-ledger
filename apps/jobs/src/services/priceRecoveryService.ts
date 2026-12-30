import { loadListedEvidence } from "../repositories/portfolioSnapshotRepository";
import { sessionWindows, suppressListedRequest, historicalListingCandidate, listedClosure, previousCalendarOpen, resolveMarketCalendar, getTimeZoneDateString } from "@family-ledger/shared";
import type { CreateInstrumentPriceInput, CurrencyCode } from "@family-ledger/shared";
import * as acquisitionRepository from "../repositories/priceAcquisitionRepository";
import type { DuePriceGap, PriceAcquisitionLease } from "../repositories/priceAcquisitionRepository";
import { yahooHistoricalRecoveryProvider } from "../providers/YahooFinanceInstrumentPriceProvider";
import { applyHistoryTrial, compareMarketSession, recheckInferred, runSessionComparison, type ComparisonRecord, type SessionComparison } from "./sessionComparison";

// Seed only the observation being saved. This cannot certify absence or change its decision.
function initialPredecessor(row: ComparisonRecord) {
  if (row.predecessor || row.yahoo_outcome !== "bars" || row.eastmoney_outcome !== "bars") return null;
  const day = previousCalendarOpen(row.exchange, row.session_date);
  if (!day || day < row.from_date) return null;
  const agrees = (dates: string[]) => dates.includes(day) &&
    !dates.some(date => date > day && date < row.session_date);
  return agrees(row.yahoo_dates) && agrees(row.eastmoney_dates) ? day : null;
}

/** No operator policy means no scheduled targets. Manual comparison does not publish. */
export async function checkMarkets(date:string,followUp:boolean,budgetMs:number,
  manual?:{actor:string;venue:string},
  repository:Pick<typeof acquisitionRepository,"listMarketChecks"|"hasMarketSession"|"saveSessionRecheck">=acquisitionRepository,
  transport:SessionComparison["transport"]=(url,signal)=>fetch(url,{signal}),
  checkedNow:()=>string=()=>new Date().toISOString()) {
  const deadline = Date.now()+budgetMs;
  const rows = await repository.listMarketChecks(date,manual?.venue ?? "ALL",manual?.actor ?? null,followUp);
  const failures:string[] = [];
  async function check(row:typeof rows[number]) {
    const remaining = deadline-Date.now();
    if (remaining<=0) { failures.push(row.exchange); return; }
    const windowMs = Math.min(4500,remaining);
    const signal = AbortSignal.timeout(windowMs);
    try {
      const historyTrial = !manual && row.rule_version==="comparison-v1";
      // Reserve time for the secondary when the primary stalls. Keep the original venue deadline.
      let first = historyTrial && !row.arca_disputed;
      const result = await compareMarketSession({
        venue:row.exchange,toDate:row.session_date,attempt:row.attempt+1,expectedRevision:row.revision,
        checkedAt:checkedNow(),historyTrial,ruleVersion:row.rule_version,predecessor:row.predecessor ?? undefined,
        arcaDisputed:row.arca_disputed,
        fromDate:row.predecessor ?? new Date(Date.parse(row.session_date)-14*86400000).toISOString().slice(0,10)
      },url=>{
        if (!first) return transport(url,signal);
        first = false;
        return transport(url,AbortSignal.any([signal,AbortSignal.timeout(Math.floor(windowMs/2))]));
      });
      const seed = row.arca_disputed ? null : initialPredecessor(result);
      if (seed && !signal.aborted) {
        const recorded = await repository.hasMarketSession(row.exchange,seed,signal).catch(() => true);
        if (!recorded) result.predecessor = seed;
      }
      if (historyTrial) applyHistoryTrial(result);
      if (Date.now()>=deadline) throw new Error("Check expired.");
      await repository.saveSessionRecheck(result,row.revision);
    } catch { failures.push(row.exchange); }
  }
  for (let i=0;i<rows.length;i+=2) await Promise.all(rows.slice(i,i+2).map(check));
  return failures;
}

export interface HistoricalRecoveryProvider {
  source: string;
  fetchHistory(input: { sessionRevision?: number; instrumentId: string; sourceSymbol: string; currency: CurrencyCode; sourceExchange: string | null; fromDate: string; toDate: string; fetchedAt: string; signal: AbortSignal }): Promise<CreateInstrumentPriceInput[]>;
}
export interface PriceRecoveryRepository {
  loadFundSessions?: typeof acquisitionRepository.loadFundSessions;
  loadListedEvidence?: typeof loadListedEvidence;
  listDuePriceGaps: typeof acquisitionRepository.listDuePriceGaps;
  claimPriceAcquisition: typeof acquisitionRepository.claimPriceAcquisition;
  completePriceAcquisition: typeof acquisitionRepository.completePriceAcquisition;
  countUnresolvedPriceGaps?: typeof acquisitionRepository.countUnresolvedPriceGaps;
}
export interface PriceRecoveryResult { comparisonFailures?: string[]; attempted: number; resolved: number; pending: number; needsAttention: number; incomplete: boolean; }

/** Missing historical coverage is durable work, independent of a successful Lambda execution. */
export async function recoverHistoricalPrices(input: {
  sessionComparison?: SessionComparison;
  manual?: boolean; throughDate: string; budgetMs: number; limit?: number; repository?: PriceRecoveryRepository;
  providers?: HistoricalRecoveryProvider[]; now?: () => number;
}): Promise<PriceRecoveryResult> {
  const repository = input.repository ?? acquisitionRepository;
  const providers = input.providers ?? [yahooHistoricalRecoveryProvider];
  const now = input.now ?? Date.now;
  const deadline = now() + Math.max(0, input.budgetMs);
  const limit = input.limit ?? 100;
  const asOf = new Date(now()).toISOString();
  const failures: string[] = [];
  if (!input.repository && !input.manual && now() < deadline) {
    const rechecks = await acquisitionRepository.listSessionRechecks(input.throughDate);
    const stop = Math.min(deadline,now()+10000);
    for (const row of rechecks) {
      if (now() >= stop) { failures.push(row.exchange); break; }
      const signal = AbortSignal.timeout(Math.max(1,Math.floor(stop-now())));
      try {
        const observation = await recheckInferred(row,input.throughDate,asOf,url=>fetch(url,{signal}));
        if (signal.aborted) throw new Error("Expired recheck.");
        await acquisitionRepository.saveSessionRecheck(observation,row.revision);
        if (observation.recheck_status==="RETRY") failures.push(row.exchange);
      } catch { failures.push(row.exchange); }
    }
  }
  let fundSessions: ReturnType<typeof acquisitionRepository.loadFundSessions> | undefined;
  const gaps: DuePriceGap[] = [];
  const pageSize = 500;
  for (let offset = 0; gaps.length < limit && now() < deadline; offset += pageSize) {
    const page = await repository.listDuePriceGaps({throughDate:input.throughDate, asOf, offset, limit:pageSize});
    const policy = await (input.repository ? input.repository.loadListedEvidence : loadListedEvidence)?.(
      input.throughDate, [...new Set(page.rows.map(row => row.instrumentId))], page.rows.map(row => row.targetDate).sort()[0]);
    if (!input.manual && page.rows.some(gap => gap.source === "fundrock")) {
      fundSessions ??= (input.repository ? input.repository.loadFundSessions : acquisitionRepository.loadFundSessions)?.();
    }
    const funds = await fundSessions;
    for (const gap of page.rows) {
      const rule = gap.calendarTarget && resolveMarketCalendar(gap.calendarTarget, gap.targetDate, funds);
      const suppressed = suppressListedRequest(policy, gap.instrumentId, gap.targetDate);
      if (suppressed ?? (gap.calendarTarget && historicalListingCandidate(gap.calendarTarget, gap.targetDate) ||
          (rule ? rule.requiredClose : listedClosure(gap.source, gap.sourceExchange, gap.targetDate)))) continue;
      // Only defer redundant direct NAV work. The daily document and USF run independently.
      const publication = rule?.expectedPublication;
      if (!input.manual && gap.source === "fundrock" && publication?.date && publication.time) {
        const local = getTimeZoneDateString(asOf, publication.zone);
        const hour = new Intl.DateTimeFormat("en-GB", { timeZone: publication.zone, hour: "2-digit", hourCycle: "h23" }).format(new Date(asOf));
        if (local < publication.date || (local === publication.date && hour < publication.time.slice(0, 2))) continue;
      }
      const observed = policy?.days.find(d => d.date === gap.targetDate && d.instrumentId === gap.instrumentId);
      const governed = suppressed !== undefined && Object.hasOwn(sessionWindows, gap.sourceExchange ?? "") &&
        ["eastmoney","yahoo_finance"].includes(gap.source);
      gaps.push(governed ? {...gap,sessionRevision:observed?.revision ?? 0} : gap);
      if (gaps.length >= limit) break;
    }
    if (!page.hasMore) break;
  }
  const result: PriceRecoveryResult = { attempted: 0, resolved: 0, pending: 0, needsAttention: 0, incomplete: false };
  const groups = groupConsecutiveGaps(gaps);
  for (const group of groups) {
    if (now() >= deadline) { result.incomplete = true; break; }
    const claimed: Array<{ gap: DuePriceGap; lease: PriceAcquisitionLease }> = [];
    for (const gap of group) {
      if (now() >= deadline) { result.incomplete = true; break; }
      const lease = await repository.claimPriceAcquisition({ ...gap, leaseSeconds: Math.min(300, Math.max(1, Math.ceil((deadline - now()) / 1000) + 5)) });
      if (lease) claimed.push({ gap, lease });
    }
    if (!claimed.length) continue;
    result.attempted += claimed.length;
    const provider = providers.find(p => p.source === group[0].source);
    let prices: CreateInstrumentPriceInput[] = [];
    let failed = false;
    let retryAfterSeconds: number | undefined;
    if (provider) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        prices = await Promise.race([
          provider.fetchHistory({ ...group[0], fromDate: claimed[0].gap.targetDate, toDate: claimed[claimed.length - 1].gap.targetDate, fetchedAt: new Date(now()).toISOString(), signal: controller.signal }),
          new Promise<never>((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error("Historical acquisition deadline exceeded.")); }, Math.max(1, deadline - now())); })
        ]);
      } catch (error) { failed = true; retryAfterSeconds = (error as {retryAfterSeconds?: number}).retryAfterSeconds; }
      finally { if (timer) clearTimeout(timer); }
    }
    for (const { gap, lease } of claimed) {
      const ownPrices = prices.filter(p => p.instrumentId === gap.instrumentId && p.priceDate === gap.targetDate && p.currency === gap.currency);
      const status = !provider ? "unsupported" : failed ? "failed" : ownPrices.length ? "success" : "unavailable";
      const saved = await repository.completePriceAcquisition({ leaseToken: lease.leaseToken, status,
        ...(gap.sessionRevision !== undefined ? {listing:gap} : {}),
        reason: status === "success" ? undefined : status === "unsupported" ? "HISTORY_UNSUPPORTED" : status === "unavailable" ? "DATE_NOT_PUBLISHED" : retryAfterSeconds ? "SOURCE_COOLDOWN" : "ACQUISITION_FAILED",
        prices: status === "success" ? ownPrices : [], retryAfterSeconds });
      if (saved && status === "success") result.resolved++;
      else if (status === "unsupported") result.needsAttention++;
      else result.pending++;
    }
  }
  if (repository.countUnresolvedPriceGaps) {
    const outstanding = await repository.countUnresolvedPriceGaps({ throughDate: input.throughDate });
    result.pending = outstanding.pending;
    result.needsAttention = outstanding.needsAttention;
  }
  result.incomplete ||= result.pending > 0 || result.needsAttention > 0 || result.attempted < gaps.length;
  if (input.sessionComparison && !input.manual) {
    result.comparisonFailures = await runSessionComparison(input.sessionComparison,input.throughDate,"followup",deadline-now());
  }
  if (failures.length) {
    result.comparisonFailures = [...(result.comparisonFailures ?? []), ...failures];
    result.incomplete = true;
  }
  return result;
}

function groupConsecutiveGaps(gaps: DuePriceGap[]): DuePriceGap[][] {
  const sorted = [...gaps].sort((a, b) => a.source.localeCompare(b.source) || a.instrumentId.localeCompare(b.instrumentId) || a.targetDate.localeCompare(b.targetDate));
  const groups: DuePriceGap[][] = [];
  for (const gap of sorted) {
    const current = groups[groups.length - 1];
    const previous = current?.[current.length - 1];
    if (previous && (previous.sessionRevision === undefined) === (gap.sessionRevision === undefined) && previous.source === gap.source && previous.instrumentId === gap.instrumentId
      && previous.sourceExchange === gap.sourceExchange && previous.sourceSymbol === gap.sourceSymbol && previous.currency === gap.currency
      && Date.parse(gap.targetDate) - Date.parse(previous.targetDate) === 86_400_000) current.push(gap);
    else groups.push([gap]);
  }
  return groups;
}
