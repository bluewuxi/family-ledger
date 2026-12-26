import Decimal from "decimal.js";
import { foundationKernelPrice, getKernelValuationDateForNzxSession, getKernelValuationDateForNta } from "@family-ledger/shared";

type Row = Record<string, unknown>;

export function validateFoundationRestore(state: Row, prices: unknown[], anchors: unknown[]): void {
  const boundary = state.foundation_from;
  const basis = state.foundation_basis as Record<string,Row>;
  const estimates = (prices as Row[]).filter(p => p.instrument_id === state.instrument_id && p.provider === "Kernel Estimate (Foundation US 500)");
  if (!boundary && !estimates.length && !Object.keys(basis).length) return;
  if (typeof boundary !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(boundary)
    || new Date(boundary).toISOString().slice(0,10) !== boundary || estimates.length !== Object.keys(basis).length
    || state.instrument_id === state.foundation_id) throw new Error("Invalid Kernel Foundation boundary.");
  const byId = new Map((prices as Row[]).map(p => [p.id,p]));
  for (const p of estimates) {
    const date = String(p.price_date);
    const b = basis[date];
    const root = (anchors as Row[]).filter(a => !a.derived_from_anchor_id && a.instrument_id === state.instrument_id
      && String(a.anchor_date) <= date).sort((a,b) => String(b.anchor_date).localeCompare(String(a.anchor_date))
        || String(b.created_at).localeCompare(String(a.created_at)) || String(b.id).localeCompare(String(a.id)))[0];
    if (date < boundary || b?.version !== 1 || p.source_symbol !== "FS_US_500" || p.currency !== "NZD"
      || !p.is_estimated || p.is_adjusted || p.source_transaction_id || String(b.anchor_date) >= date
      || !root || root.id !== b.root || root.anchor_date !== b.anchor_date
      || !new Decimal(String(root.kernel_unit_price)).eq(String(b.actual))
      || foundationKernelPrice(String(b.actual),String(b.base_value),String(b.target_value)) !== b.price
      || !new Decimal(String(p.close_price)).eq(String(b.price))) throw new Error("Invalid Foundation estimate evidence.");
    // A dirty interval may contain an already corrected NAV awaiting the evening retry.
    if (state.foundation_dirty_from && date >= String(state.foundation_dirty_from)) continue;
    for (const [key,day] of [["base",b.anchor_date],["target",date]] as const) {
      const nav = byId.get(b[key]);
      if (!nav || nav.instrument_id !== state.foundation_id || nav.provider !== "FundRock" || nav.price_date !== day
        || nav.source_symbol !== "FS_US_500" || nav.currency !== "NZD" || nav.is_adjusted || nav.is_estimated
        || !new Decimal(String(nav.close_price)).eq(String(b[key+"_value"]))) throw new Error("Invalid Foundation NAV reference.");
    }
  }
}

/** Validate reference shape after original-version checksum verification and normalization. */
export function validateKernelAnchorRestore(values: unknown[]): void {
  const anchors = values as Array<Record<string, unknown>>;
  const referenceFields = ["proxy_close", "proxy_price_date", "proxy_fetched_at", "proxy_announcement_id", "proxy_published_at"];
  for (const anchor of anchors) {
    if (![1,2].includes(Number(anchor.nta_mapping_version))) throw new Error("Invalid Kernel NTA mapping version.");
    const price = new Decimal(String(anchor.kernel_unit_price));
    if (!price.isFinite() || price.lte(0)) throw new Error("Invalid Kernel actual price.");
    if (anchor.actual_price_precision !== null && anchor.actual_price_precision !== undefined
      && (!Number.isInteger(anchor.actual_price_precision) || Number(anchor.actual_price_precision) < 0
        || Number(anchor.actual_price_precision) > 10 || price.decimalPlaces() > Number(anchor.actual_price_precision))) {
      throw new Error("Invalid Kernel actual precision.");
    }
    if (anchor.proxy_value_type === "pending") {
      if (referenceFields.some(field => anchor[field] !== null) || anchor.derived_from_anchor_id !== null
        || typeof anchor.actual_source !== "string" || !anchor.actual_source.trim() || anchor.actual_source.length > 200
        || !Number.isInteger(anchor.actual_price_precision)) throw new Error("Invalid Kernel pending reference.");
    } else if (anchor.proxy_value_type === "nta") {
      if (referenceFields.some(field => anchor[field] === null || anchor[field] === undefined)
        || !new Decimal(String(anchor.proxy_close)).isPositive()
        || !Number.isSafeInteger(anchor.proxy_announcement_id) || Number(anchor.proxy_announcement_id) <= 0
        || !Number.isFinite(Date.parse(String(anchor.proxy_published_at)))
        || (anchor.nta_mapping_version === 2 ? getKernelValuationDateForNta : getKernelValuationDateForNzxSession)(String(anchor.proxy_price_date)) !== anchor.anchor_date) {
        throw new Error("Invalid Kernel NTA reference.");
      }
    } else if (anchor.proxy_value_type !== "open") throw new Error("Unknown Kernel reference type.");
    if (anchor.derived_from_anchor_id) {
      const root = anchors.find(row => row.id === anchor.derived_from_anchor_id);
      if (!root || root.derived_from_anchor_id || anchor.proxy_value_type !== "nta"
        || root.instrument_id !== anchor.instrument_id || root.anchor_date !== anchor.anchor_date
        || !new Decimal(String(root.kernel_unit_price)).eq(price) || root.created_by_user_id !== anchor.created_by_user_id) {
        throw new Error("Invalid Kernel derived reference root.");
      }
    }
  }
}
