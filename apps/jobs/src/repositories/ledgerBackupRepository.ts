import { getSupabaseAdmin } from "../db/supabaseServer";

export const SESSION_TABLES = [
  { name: "market_session_policy", orderColumn: "id" },
  { name: "market_session_revisions", orderColumn: "exchange,session_date,revision" },
  { name: "market_sessions", orderColumn: "exchange,session_date" },
  { name: "instrument_session_gaps", orderColumn: "instrument_id,session_date,revision" }
] as const;

export const LEDGER_BACKUP_TABLES = [
  ...SESSION_TABLES,
  { name: "app_users", orderColumn: "id" },
  { name: "spending_accounts", orderColumn: "id" },
  { name: "account_statements", orderColumn: "id" },
  { name: "statement_rows", orderColumn: "id" },
  { name: "profiles", orderColumn: "id" },
  { name: "user_roles", orderColumn: "id" },
  { name: "currencies", orderColumn: "code" },
  { name: "investment_accounts", orderColumn: "id" },
  { name: "instruments", orderColumn: "id" },
  { name: "investment_groups", orderColumn: "id" },
  { name: "investment_group_members", orderColumn: "instrument_id" },
  { name: "resource_revisions", orderColumn: "scope_key" },
  { name: "kernel_price_anchors", orderColumn: "id" },
  { name: "kernel_nta_refresh_state", orderColumn: "instrument_id" },
  { name: "cash_movements", orderColumn: "id" },
  { name: "cash_movement_requests", orderColumn: "actor,request_key" },
  { name: "transactions", orderColumn: "id" },
  { name: "transaction_create_requests", orderColumn: "actor_id,request_key" },
  { name: "snapshot_repair_state", orderColumn: "id" },
  { name: "education_reserve_funds", orderColumn: "id" },
  { name: "education_reserve_entries", orderColumn: "id" },
  { name: "exchange_rates", orderColumn: "id" },
  { name: "instrument_prices", orderColumn: "id" },
  { name: "price_acquisition_state", orderColumn: "source,instrument_id,query_kind,target_date" },
  { name: "price_acquisition_attempts", orderColumn: "lease_token" },
  { name: "instrument_price_revisions", orderColumn: "id" },
  { name: "snapshot_pending_dates", orderColumn: "snapshot_date" },
  { name: "portfolio_snapshot_headers", orderColumn: "id" },
  { name: "portfolio_account_snapshots", orderColumn: "id" },
  { name: "dashboard_instrument_quotes", orderColumn: "id" },
  { name: "monthly_reviews", orderColumn: "month" },
  { name: "job_runs", orderColumn: "id" },
  { name: "data_provider_runs", orderColumn: "id" },
  { name: "account_access_policies", orderColumn: "user_id" },
  { name: "account_ledger_grants", orderColumn: "user_id,resource_id" },
  { name: "account_spending_grants", orderColumn: "user_id,resource_id" },
  { name: "account_education_grants", orderColumn: "user_id,resource_id" },
  { name: "account_access_audit", orderColumn: "id" }
] as const;

export type LedgerBackupTableName = (typeof LEDGER_BACKUP_TABLES)[number]["name"];
export type LedgerBackupRows = Record<LedgerBackupTableName, unknown[]> & { portfolio_snapshots?: unknown[] };

export async function exportLedgerTables(input: { excludedJobRunId?: string | null } = {}): Promise<LedgerBackupRows> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .rpc("export_ledger_backup", { excluded_job_run_id: input.excludedJobRunId ?? null })
    .single<Partial<LedgerBackupRows>>();

  if (error || !data) {
    throw new Error("Failed to export ledger backup snapshot.");
  }

  if ((data as Record<string, unknown>).__account_access_encoding !== "typed-grants-v1") throw new Error("Backup exporter requires account access migration.");
  if ((data as Record<string, unknown>).__price_acquisition_encoding !== "leases-reset-v1") throw new Error("Backup exporter requires acquisition recovery migration.");
  if ((data as Record<string, unknown>).__financial_numeric_encoding !== "decimal-strings-v1") {
    throw new Error("Backup exporter requires the lossless decimal migration.");
  }
  if ((data as Record<string, unknown>)._kernel_anchor_schema !== "independent-actual-v1") throw new Error("Backup exporter requires independent Kernel actual anchors migration.");
  if ((data as Record<string, unknown>)._kernel_nta_mapping !== "same-date-v2") throw new Error("Backup exporter requires same-date Kernel NTA migration.");
  if ((data as Record<string, unknown>).__investment_groups_encoding !== "purpose-revisions-v1") throw new Error("Backup exporter requires investment groups migration.");
  if ((data as Record<string, unknown>)._kernel_foundation !== "dated-v1") throw new Error("Backup exporter requires dated Kernel references.");
  if ((data as Record<string, unknown>)._market_sessions !== "revisions-v1") throw new Error("Backup exporter requires session revisions.");
  if ((data as Record<string, unknown>)._cash_movements !== "paired-v1") throw new Error("Backup exporter requires paired movements.");
  return normalizeLedgerBackupRows(data);
}

export function normalizeLedgerBackupRows(data: Partial<LedgerBackupRows>): LedgerBackupRows {
  const rows = {} as LedgerBackupRows;

  for (const table of LEDGER_BACKUP_TABLES) {
    const tableRows = data[table.name] ?? (table.name === "portfolio_snapshot_headers" ? data.portfolio_snapshots : undefined);

    if (!Array.isArray(tableRows)) {
      throw new Error(`Ledger backup snapshot is missing ${table.name}.`);
    }

    rows[table.name] = tableRows;
  }

  // Keep the original aggregate rows (including NZD history) in pre-cutover backups.
  // The bundle selects the v1 table list until the database export switches to headers.
  if (!data.portfolio_snapshot_headers && data.portfolio_snapshots) rows.portfolio_snapshots = data.portfolio_snapshots;

  return rows;
}
