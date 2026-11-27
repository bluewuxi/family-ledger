import { calculate, compareStored, type Export, type Row } from "./kernel-nta-repair-model";
import { MARKET_DATA_SOURCE_DEFINITIONS, type PortfolioSnapshotValuation, type SnapshotWarning } from "../packages/shared/src/index";

interface AuditedSnapshotDate {
  date: string; status: string; persistedAvailable: boolean;
  legacyStatus: PortfolioSnapshotValuation["publicationStatus"]; approvedStatus: PortfolioSnapshotValuation["publicationStatus"];
  missing: { instrumentId: string; symbol: unknown; source: unknown; cause: string }[];
  missingFxCurrencies: string[]; fundNavInputs: SnapshotWarning[]; numericMismatches: string[];
  storedHeader: Row | null; storedAccounts: Row[]; before: PortfolioSnapshotValuation; proposed: PortfolioSnapshotValuation; pending: Row | null;
}

/** Pure simulation; no requests, claims, catchup RPCs, or database writes. */
export function prepareFundRockSnapshotAudit(ledger: Export, from: string, through: string) {
  const source = MARKET_DATA_SOURCE_DEFINITIONS.find(row => row.key === "fundrock")!;
  const fundTargets = ledger.instruments.filter(row => row.price_source === source.priceSource && source.sourceSymbols?.includes(String(row.price_source_symbol)));
  // Change only the eligibility identity to reconstruct the previous strict policy.
  const legacy = { ...ledger, instruments: ledger.instruments.map(row => fundTargets.includes(row) ? { ...row, price_source: "yahoo_finance" } : row) };
  const dates: AuditedSnapshotDate[] = [];
  for (let date = from; date <= through;) {
    const before = calculate(legacy, date, ledger.instrument_prices);
    const after = calculate(ledger, date, ledger.instrument_prices);
    const header = ledger.portfolio_snapshot_headers.find(row => row.snapshot_date === date);
    const storedAccounts = ledger.portfolio_account_snapshots.filter(row => row.snapshot_date === date);
    const missing = (after.missingInstrumentIds ?? []).map(id => {
      const instrument = ledger.instruments.find(row => row.id === id);
      return { instrumentId: id, symbol: instrument?.symbol, source: instrument?.price_source,
        cause: fundTargets.some(row => row.id === id) ? "no_eligible_published_nav" : "missing_dated_price_holiday_or_acquisition_unknown" };
    });
    const numericMismatches = header ? compareStored(header, storedAccounts, after).filter(message => !/warning/i.test(message)) : [];
    const provenance = after.warnings.filter(row => row.code === "FUND_NAV_AS_OF");
    const status = after.publicationStatus !== "ready" ? "blocked_inputs"
      : header?.is_available === true && numericMismatches.length === 0 ? "available_values_valid"
      : provenance.length ? "asof_rebuild_candidate_review_required" : "rebuild_candidate";
    dates.push({ date, status, persistedAvailable: header?.is_available === true, legacyStatus: before.publicationStatus,
      approvedStatus: after.publicationStatus, missing, missingFxCurrencies: after.missingFxCurrencies ?? [],
      fundNavInputs: provenance, numericMismatches, storedHeader: header ?? null, storedAccounts,
      before, proposed: after, pending: ledger.snapshot_pending_dates.find(row => row.snapshot_date === date) ?? null });
    const next = new Date(`${date}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1); date = next.toISOString().slice(0,10);
  }
  const counts = Object.fromEntries([...new Set(dates.map(row => row.status))].map(status => [status, dates.filter(row => row.status === status).length]));
  const failedSnapshotRuns = ledger.job_runs.filter(row => row.job_name === "generate-portfolio-snapshots" && row.status === "failed");
  const providerFailures = ledger.data_provider_runs.filter(row => row.provider === "FundRock" && row.status === "failed");
  return { from, through, counts, checkedDates: dates.length,
    newlyEligibleDates: dates.filter(row => row.legacyStatus !== "ready" && row.approvedStatus === "ready").map(row => row.date),
    remainingBlockedDates: dates.filter(row => row.status === "blocked_inputs").map(row => ({ date: row.date, missing: row.missing, fx: row.missingFxCurrencies })),
    failedSnapshotRunCount: failedSnapshotRuns.length,
    failedSnapshotRuns, providerFailures, repairState: ledger.snapshot_repair_state, acquisitionState: ledger.price_acquisition_state,
    fundTargets: fundTargets.map(row => ({ id: row.id, symbol: row.symbol, enabled: row.price_update_enabled,
      latestStoredNav: ledger.instrument_prices.filter(price => price.instrument_id === row.id).sort((a,b) => String(b.price_date).localeCompare(String(a.price_date)))[0] ?? null })),
    limitation: "Computability under the approved as-of rule is not proof that missing official historical NAVs were recovered. All rebuilds and source repairs require separate manifest review. Unknown missing weekdays are not proved holidays.",
    dates };
}
