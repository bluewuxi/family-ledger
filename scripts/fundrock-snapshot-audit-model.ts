import Decimal from "decimal.js";
import { auditCalculation, calculate, compareStored, type Export, type Row } from "./kernel-nta-repair-model";
import { MARKET_DATA_SOURCE_DEFINITIONS, historicalClosureDates, historicalRuleVersion, type PortfolioSnapshotValuation, type SnapshotWarning } from "../packages/shared/src/index";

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


const Amount = Decimal.clone({ precision: 50 });
function differences(stored: Row | undefined, value: PortfolioSnapshotValuation | PortfolioSnapshotValuation["accounts"][number]) {
  const delta = (old: unknown, current: string | null) => old == null || current == null ? null :
    new Amount(current).minus(String(old)).toFixed(6);
  return {
    marketValueUsd: delta(stored?.market_value_usd, value.marketValueUsd),
    costUsd: delta(stored?.cost_usd, value.costUsd),
    unrealizedGainUsd: delta(stored?.unrealized_gain_usd, value.unrealizedGainUsd),
    dailyChangeUsd: delta(stored?.daily_change_usd, value.dailyChangeUsd)
  };
}

/** Pure comparison against one exported revision. Missing stored values are never zero. */
export function previewMarketClosureImpact(ledger: Export, revision: string) {
  const { funds, inventory } = previewFundConfiguration(ledger.instruments);
  const controls = new Set<string>();
  const dates = historicalClosureDates.map(date => {
    const day = new Date(date + "T00:00:00Z");
    for (const offset of [-1,1]) controls.add(new Date(day.getTime() + offset * 86400000).toISOString().slice(0,10));
    for (const offset of [0,1]) controls.add(new Date(Date.UTC(2026,day.getUTCMonth()+offset,0)).toISOString().slice(0,10));
    const before = auditCalculation(ledger,date,ledger.instrument_prices,"baseline").valuation;
    const listed = auditCalculation(ledger,date,ledger.instrument_prices,"listed").valuation;
    const { valuation: proposed, decisions } = auditCalculation(ledger,date,ledger.instrument_prices,"current");
    const header = ledger.portfolio_snapshot_headers.find(h => h.snapshot_date === date);
    const accounts = ledger.portfolio_account_snapshots.filter(r => r.snapshot_date === date);
    const accountDeltas = proposed.accounts.map(a => ({ accountId: a.accountId,
      ...differences(accounts.find(r => r.account_id === a.accountId), a) }));
    const comparable = header?.is_available === true && proposed.publicationStatus === "ready" &&
      accounts.length === proposed.accounts.length && proposed.accounts.every(a => accounts.filter(r => r.account_id === a.accountId).length === 1);
    const sum = (field: keyof ReturnType<typeof differences>) => comparable && accountDeltas.length && accountDeltas.every(a => a[field] != null)
      ? Amount.sum(...accountDeltas.map(a => a[field]!)).toFixed(6) : null;
    return { date, before, listed, proposed, decisions, header: header ?? null, accounts, accountDeltas,
      familyDelta: { marketValueUsd: sum("marketValueUsd"), costUsd: sum("costUsd"),
        unrealizedGainUsd: sum("unrealizedGainUsd"), dailyChangeUsd: sum("dailyChangeUsd") },
      storedMismatches: header ? compareStored(header, accounts, proposed) : null };
  });
  return { revision, ruleVersion: historicalRuleVersion, funds, inventory, dates,
    controls: [...controls].sort().filter(date => !historicalClosureDates.includes(date)).map(date => ({
      date, stored: ledger.portfolio_snapshot_headers.find(h => h.snapshot_date === date) ?? null,
      accounts: ledger.portfolio_account_snapshots.filter(r => r.snapshot_date === date),
      proposed: calculate(ledger,date,ledger.instrument_prices)
    })) };
}
