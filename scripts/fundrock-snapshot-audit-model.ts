import { calculate, compareStored, mapPriceRow, type Export, type Row } from "./kernel-nta-repair-model";
import { MARKET_DATA_SOURCE_DEFINITIONS, selectLatestPriceRecordsByDistinctDates, type PortfolioSnapshotValuation, type SnapshotWarning } from "../packages/shared/src/index";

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

// This inventory describes the confirmed cutover only. It never selects production calendars.
const confirmedFunds = ["FS_TOTAL_WORLD", "FS_US_500", "FS_NASDAQ_100", "KN_SP500"];

export function previewFundConfiguration(instruments: Row[]) {
  const rows = instruments.filter(row => row.asset_type === "pie_fund" || row.asset_type === "mutual_fund");
  const pieCount = rows.filter(row => row.asset_type === "pie_fund").length;
  const mutualCount = rows.length - pieCount;
  const missing: string[] = [], duplicates: string[] = [], mismatched: string[] = [];
  const funds = confirmedFunds.flatMap(symbol => {
    const matches = rows.filter(row => row.symbol === symbol);
    if (matches.length !== 1) {
      (matches.length ? duplicates : missing).push(symbol);
      return [];
    }
    const [row] = matches;
    const kernel = symbol === "KN_SP500";
    const sourceMatches = kernel
      ? row.price_source === "kernel_estimate" && row.price_source_symbol === "USF.NZ" &&
        row.exchange === "KERNEL" && row.price_source_exchange === "NZX"
      : row.price_source === "custom" && row.price_source_symbol === symbol && row.exchange === "INVESTNOW" &&
        (row.price_source_exchange ?? row.exchange) === "INVESTNOW";
    if (!sourceMatches || row.currency !== "NZD" || typeof row.id !== "string" || !row.id ||
        instruments.some(other => other !== row && other.id === row.id)) {
      mismatched.push(symbol);
      return [];
    }
    return [{ id: row.id, symbol: row.symbol, previous: row.underlying_exchange ?? null,
      previousLag: row.price_publication_lag ?? 0, proposedLag: kernel ? 2 : 1,
      candidateExchange: row.symbol === "FS_NASDAQ_100" ? "NASDAQ" : "NYSE_ARCA",
      venueBasis: "user_confirmed" }];
  });
  const unexpectedCount = rows.filter(row => !confirmedFunds.some(symbol => row.symbol === symbol)).length;
  const matchesPreMigration = pieCount === confirmedFunds.length && mutualCount === 0 && funds.length === confirmedFunds.length;
  return { funds, inventory: { pieCount, mutualCount, missing, duplicates, mismatched, unexpectedCount, matchesPreMigration } };
}

/** Never submit these comparisons to a writer. The two NAV questions need separate evidence. */
export function previewMarketClosureImpact(ledger: Export) {
  const dates = ["05-25","06-19","07-03","08-31","09-07","09-25","10-01","10-02","10-05","10-06","10-07","10-26","11-26"];
  const { funds, inventory } = previewFundConfiguration(ledger.instruments);
  return { funds, inventory, dates: dates.map(day => {
    const date = "2026-" + day;
    const before = calculate(ledger,date,ledger.instrument_prices);
    const proposed = calculate(ledger,date,ledger.instrument_prices,true);
    const header = ledger.portfolio_snapshot_headers.find(h => h.snapshot_date === date);
    const accounts = ledger.portfolio_account_snapshots.filter(r => r.snapshot_date === date);
    const exceptionalSymbol = day === "10-26" ? "KN_SP500" : day === "11-26" ? "FS_NASDAQ_100" : null;
    const evidence = funds.filter(f => f.symbol === exceptionalSymbol).map(fund => {
      const prices = ledger.instrument_prices.filter(p => p.instrument_id === fund.id && p.currency === "NZD" &&
        String(p.price_date) <= date).map(mapPriceRow);
      const [winner] = selectLatestPriceRecordsByDistinctDates(prices,1);
      const anchors = day === "10-26" ? ledger.kernel_price_anchors.filter(a =>
        a.instrument_id === fund.id && !a.derived_from_anchor_id && String(a.anchor_date) <= date)
        .sort((a,b) => String(b.anchor_date).localeCompare(String(a.anchor_date)) || String(b.created_at).localeCompare(String(a.created_at))) : [];
      return { id:fund.id, winner:winner ?? null, exact:winner?.priceDate === date, latestActual:anchors[0] ?? null,
        requiresIndependentSourceReview:true };
    });
    return { date, before, proposed, evidence, storedMismatches: header ? compareStored(header, accounts, proposed) : null,
      evidenceRequired: day === "10-26" ? "USF_AND_ACTUAL_ANCHOR" : day === "11-26" ? "NAV_WINNER" : null };
  }) };
}
