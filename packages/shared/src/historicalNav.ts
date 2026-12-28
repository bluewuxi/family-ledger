import Decimal from "decimal.js";
import { getTimeZoneDateString, type Instrument, type PriceRecord } from "./index";
import { kernelClosureDate, nasdaqFundClosureDate, resolveMarketCalendar } from "./marketCalendar";

type EvidenceRow = Record<string, unknown>;
export interface KernelClosureEvidence {
  anchors: EvidenceRow[];
  states: EvidenceRow[];
}

function positive(value: unknown): value is string {
  return typeof value === "string" && /^\d+(?:\.\d{1,10})?$/.test(value) && new Decimal(value).gt(0);
}

function actual(price: PriceRecord) {
  return price.isAdjusted === false && price.isEstimated === false && positive(price.closePrice);
}

function kernelBlocker(price: PriceRecord, evidence?: KernelClosureEvidence) {
  const id = price.instrumentId;
  const states = evidence?.states.filter(row => row.instrument_id === id);
  const observations = states?.length === 1 ? states[0].nta_observations as Record<string, EvidenceRow> : null;
  const prior = observations?.["v2:2026-10-23"];
  const next = observations?.["v2:2026-10-27"];
  // These are the reviewed title dates, including the reference published after the holiday.
  if (!observations || prior?.announcement_id !== 482416 || next?.announcement_id !== 482489 ||
      !positive(prior.unit_nta) || !positive(next.unit_nta) ||
      !Number.isFinite(Date.parse(String(prior.published_at))) ||
      getTimeZoneDateString(String(prior.published_at), "Pacific/Auckland") !== "2026-10-27" ||
      !(Date.parse(String(next.published_at)) > Date.parse(String(prior.published_at))) ||
      Object.keys(observations).some(key => /^v2:2026-10-2[456]$/.test(key))) return "usf_sequence_changed";
  const anchors = evidence!.anchors.filter(a => a.instrument_id === id);
  const root = anchors.filter(a => a.derived_from_anchor_id === null && String(a.anchor_date) <= kernelClosureDate)
    .sort((a,b) => String(b.anchor_date).localeCompare(String(a.anchor_date)) ||
      String(b.created_at).localeCompare(String(a.created_at)) || String(b.id).localeCompare(String(a.id)))[0];
  if (!root?.id || root.anchor_date !== price.priceDate || root.proxy_symbol !== "USF.NZ" ||
      root.proxy_currency !== "NZD" || !positive(root.kernel_unit_price) ||
      !new Decimal(price.closePrice).eq(root.kernel_unit_price)) return "kernel_actual_root_mismatch";
  const paired = anchors.filter(a => (a.id === root.id || a.derived_from_anchor_id === root.id) &&
    a.nta_mapping_version === 2 && a.proxy_value_type === "nta");
  const reference = paired[0];
  if (root.pairing_status === "pending" || paired.length !== 1 || reference.proxy_symbol !== "USF.NZ" ||
      reference.proxy_currency !== "NZD" || reference.anchor_date !== root.anchor_date ||
      !positive(reference.kernel_unit_price) || !new Decimal(reference.kernel_unit_price).eq(root.kernel_unit_price) ||
      reference.proxy_price_date !== price.priceDate || reference.proxy_announcement_id !== prior.announcement_id ||
      Date.parse(String(reference.proxy_published_at)) !== Date.parse(String(prior.published_at)) ||
      !positive(reference.proxy_close) || !new Decimal(reference.proxy_close).eq(prior.unit_nta)) return "kernel_pairing_unresolved";
  return null;
}

export interface ClosureDecision {
  instrumentId: string;
  venue: string;
  predecessor: string;
  winner?: PriceRecord;
  basis?: PriceRecord;
  blocker?: string;
}

export function historicalNav(date: string, instrument: Instrument, instruments: readonly Instrument[],
  candidates: PriceRecord[], winner?: PriceRecord, evidence?: KernelClosureEvidence,
  effectiveFrom?: string): ClosureDecision | null {
  // The two dated exceptions cannot grant a new entitlement under observed sessions.
  if (effectiveFrom && date >= effectiveFrom) return null;
  const kernel = date === kernelClosureDate && instrument.symbol === "KN_SP500";
  if (!kernel && !(date === nasdaqFundClosureDate && instrument.symbol === "FS_NASDAQ_100")) return null;
  if ((winner?.priceDate === date && actual(winner)) || (!kernel && winner?.priceDate !== date && winner?.source === "FundRock" && instrument.priceUpdateEnabled)) return null;
  const venue = kernel ? "NZX" : "NASDAQ";
  const predecessor = kernel ? "2026-10-23" : "2026-11-25";
  const decision = { instrumentId: instrument.id, venue, predecessor, winner };
  const reject = (blocker: string) => ({ ...decision, blocker });
  const calendar = resolveMarketCalendar(instrument, date);
  const symbol = kernel ? "USF.NZ" : "FS_NASDAQ_100";
  if (winner?.priceDate === date) return reject("invalid_exact_nav");
  if (!instrument.active || !instrument.priceUpdateEnabled || instrument.assetType !== "mutual_fund" ||
      instrument.currency !== "NZD" || instrument.priceSourceSymbol !== symbol ||
      instrument.priceSource !== (kernel ? "kernel_estimate" : "custom") ||
      instrument.underlyingExchange !== (kernel ? "NYSE_ARCA" : "NASDAQ") ||
      instruments.filter(i => i.id === instrument.id || i.symbol === instrument.symbol ||
        i.priceSource === instrument.priceSource && i.priceSourceSymbol === symbol).length !== 1 ||
      !calendar.closures.includes(venue) || calendar.previousOpen !== predecessor) return reject("fund_mapping_or_calendar");
  if (!winner || winner.currency !== "NZD" || winner.priceDate !== predecessor || !actual(winner) ||
      winner.source !== (kernel ? "Kernel Anchor" : "Adminis (growth series)") ||
      winner.sourceSymbol !== (kernel ? "KN_SP500" : "195714")) return reject("ineligible_nav_winner");
  const rows = candidates.filter(p => p.priceDate === predecessor);
  if (rows.filter(p => p.source === winner.source).length !== 1) return reject("ambiguous_nav_winner");
  if (rows.some(p => p !== winner && (kernel || p.source !== "FundRock") && !p.isEstimated)) return reject("conflicting_nav");
  if (kernel) {
    const blocker = kernelBlocker(winner, evidence);
    return blocker ? reject(blocker) : { ...decision, basis: winner };
  }
  const matches = rows.filter(p => p.source === "FundRock");
  const basis = matches[0];
  if (matches.length !== 1 || basis.id === winner.id || !actual(basis) ||
      basis.sourceSymbol !== symbol || !new Decimal(winner.closePrice).eq(basis.closePrice)) return reject("fundrock_corroboration_failed");
  return { ...decision, basis };
}
