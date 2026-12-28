import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { prepareLedgerRestoreRows, type RestoreIdentity, type LedgerBackupPayload } from "../apps/jobs/src/services/ledgerBackupBundle";

import { SESSION_TABLES } from "../apps/jobs/src/repositories/ledgerBackupRepository";
import { RESTORE_ORDER } from "../apps/jobs/src/services/ledgerRestoreOrder";

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

async function main(): Promise<void> {
  const backupFile = parseBackupFile(process.argv.slice(2));
  const payload = readBackupPayload(backupFile);

  const mappingIndex=process.argv.indexOf("--identity-mapping");
  const mappingFile=mappingIndex>=0 ? process.argv[mappingIndex+1] : undefined;
  if(mappingIndex>=0 && !mappingFile) throw new Error("--identity-mapping requires a JSON file.");
  const mapping=mappingFile ? JSON.parse(readFileSync(mappingFile,"utf8")) as RestoreIdentity[] : undefined;
  payload.tables = prepareLedgerRestoreRows(payload,mapping);
  validatePrimaryKeys(payload);
  validateInternalReferences(payload);

  const outputIndex = process.argv.indexOf("--output-tables");
  if (outputIndex >= 0) {
    const output = process.argv[outputIndex + 1];
    if (!output) throw new Error("--output-tables requires a file path.");
    writeFileSync(output, JSON.stringify(payload.tables, null, 2), { flag: "wx" });
  }

  const externalUserIds = collectExternalUserIds(payload);

  console.log("Backup restore dry-run: success");
  console.log(`Environment: ${payload.manifest.environment}`);
  console.log(`Generated at: ${payload.manifest.generatedAt}`);
  console.log(`Total rows: ${payload.manifest.totalRows}`);
  console.log(`Restore order: ${RESTORE_ORDER.join(", ")}`);
  console.log(`Application user ids validated: ${externalUserIds.size}`);
}

function readBackupPayload(path: string): LedgerBackupPayload {
  if (!existsSync(path)) {
    throw new Error(`Backup file does not exist: ${path}`);
  }

  const raw = readFileSync(path);
  const json = path.endsWith(".gz") ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  return JSON.parse(json) as LedgerBackupPayload;
}

function parseBackupFile(args: string[]): string {
  const fileFlagIndex = args.indexOf("--file");
  const value = fileFlagIndex >= 0 ? args[fileFlagIndex + 1] : null;

  if (!value) {
    throw new Error("Usage: corepack pnpm restore:backup:dry-run -- --file <backup.json.gz>");
  }

  return value;
}

function validatePrimaryKeys(payload: LedgerBackupPayload): void {
  for (const name of RESTORE_ORDER) {
    const table = { name };
    const rows = payload.tables[table.name] as Array<Record<string, unknown>>;
    const primaryKey = name === "cash_movement_requests" ? "actor,request_key" : SESSION_TABLES.find(t => t.name === name)?.orderColumn ?? (table.name === "resource_revisions" ? "scope_key" : table.name === "investment_group_members" ? "instrument_id" : table.name === "price_acquisition_state" ? "source,instrument_id,query_kind,target_date" : table.name === "price_acquisition_attempts" ? "lease_token" : table.name === "snapshot_pending_dates" ? "snapshot_date" : table.name === "transaction_create_requests" ? "actor_id,request_key" : table.name === "account_access_policies" ? "user_id" : table.name.endsWith("_grants") ? "user_id,resource_id" : table.name === "kernel_nta_refresh_state" ? "instrument_id" : table.name === "currencies" ? "code" : table.name === "monthly_reviews" ? "month" : "id");
    const fields=primaryKey.split(",");
    const values = rows.filter(row=>fields.every(field=>row[field]!==null && row[field]!==undefined)).map(row=>JSON.stringify(fields.map(field=>row[field])));

    if (values.length !== rows.length) {
      throw new Error(`Restore dry-run failed: ${table.name} has rows without ${primaryKey}.`);
    }

    if (new Set(values).size !== values.length) {
      throw new Error(`Restore dry-run failed: ${table.name} has duplicate ${primaryKey} values.`);
    }
  }
}

function validateInternalReferences(payload: LedgerBackupPayload): void {
  requireKnownValues(payload.tables.kernel_nta_refresh_state, "kernel_nta_refresh_state", "instrument_id", idSet(payload.tables.instruments));
  requireKnownValues(payload.tables.kernel_price_anchors, "kernel_price_anchors", "derived_from_anchor_id", idSet(payload.tables.kernel_price_anchors));
  requireKnownValues(payload.tables.education_reserve_funds, "education_reserve_funds", "legacy_account_id", idSet(payload.tables.investment_accounts));
  requireKnownValues(payload.tables.education_reserve_entries, "education_reserve_entries", "fund_id", idSet(payload.tables.education_reserve_funds));
  requireKnownValues(payload.tables.education_reserve_entries, "education_reserve_entries", "legacy_transaction_id", idSet(payload.tables.transactions));
  requireKnownValues(payload.tables.education_reserve_entries, "education_reserve_entries", "related_expense_id", idSet(payload.tables.education_reserve_entries));
  requireKnownValues(payload.tables.account_statements, "account_statements", "account_id", idSet(payload.tables.spending_accounts));
  requireKnownValues(payload.tables.statement_rows, "statement_rows", "statement_id", idSet(payload.tables.account_statements));
  requireKnownValues(payload.tables.statement_rows, "statement_rows", "account_id", idSet(payload.tables.spending_accounts));
  const accounts = idSet(payload.tables.investment_accounts);
  const instruments = idSet(payload.tables.instruments);
  const transactions = idSet(payload.tables.transactions);
  const snapshots = idSet(payload.tables.portfolio_snapshot_headers);
  const jobRuns = idSet(payload.tables.job_runs);
  const currencies = new Set((payload.tables.currencies as Array<Record<string, unknown>>).map((row) => String(row.code)));

  requireKnownValues(payload.tables.investment_accounts, "investment_accounts", "base_currency", currencies);
  requireKnownValues(payload.tables.instruments, "instruments", "currency", currencies);
  requireKnownValues(payload.tables.transactions, "transactions", "account_id", accounts);
  requireKnownValues(payload.tables.transactions, "transactions", "instrument_id", instruments);
  requireKnownValues(payload.tables.kernel_price_anchors, "kernel_price_anchors", "instrument_id", instruments);
  requireKnownValues(payload.tables.transactions, "transactions", "currency", currencies);
  requireKnownValues(payload.tables.exchange_rates, "exchange_rates", "from_currency", currencies);
  requireKnownValues(payload.tables.exchange_rates, "exchange_rates", "to_currency", currencies);
  requireKnownValues(payload.tables.instrument_prices, "instrument_prices", "instrument_id", instruments);
  for (const table of ["price_acquisition_state", "price_acquisition_attempts", "instrument_price_revisions"] as const) {
    requireKnownValues(payload.tables[table], table, "instrument_id", instruments);
  }
  requireKnownValues(payload.tables.instrument_prices, "instrument_prices", "currency", currencies);
  requireKnownValues(payload.tables.instrument_prices, "instrument_prices", "source_transaction_id", transactions);
  requireKnownValues(payload.tables.portfolio_account_snapshots, "portfolio_account_snapshots", "portfolio_snapshot_id", snapshots);
  requireKnownValues(payload.tables.portfolio_account_snapshots, "portfolio_account_snapshots", "account_id", accounts);
  requireKnownValues(payload.tables.dashboard_instrument_quotes, "dashboard_instrument_quotes", "instrument_id", instruments);
  requireKnownValues(payload.tables.dashboard_instrument_quotes, "dashboard_instrument_quotes", "currency", currencies);
  requireKnownValues(payload.tables.data_provider_runs, "data_provider_runs", "job_run_id", jobRuns);
}


function collectExternalUserIds(payload: LedgerBackupPayload): Set<string> {
  const userIds = new Set<string>();
  for (const table of ["spending_accounts", "account_statements", "statement_rows", "education_reserve_funds", "education_reserve_entries"] as const) {
    collectValues(payload.tables[table], "created_by_user_id", userIds);
    collectValues(payload.tables[table], "updated_by_user_id", userIds);
  }

  collectValues(payload.tables.profiles, "id", userIds);
  collectValues(payload.tables.user_roles, "user_id", userIds);
  collectValues(payload.tables.investment_accounts, "created_by_user_id", userIds);
  collectValues(payload.tables.investment_accounts, "updated_by_user_id", userIds);
  collectValues(payload.tables.instruments, "created_by_user_id", userIds);
  collectValues(payload.tables.instruments, "updated_by_user_id", userIds);
  collectValues(payload.tables.kernel_price_anchors, "created_by_user_id", userIds);
  collectValues(payload.tables.cash_movements, "created_by", userIds);
  collectValues(payload.tables.cash_movements, "updated_by", userIds);
  collectValues(payload.tables.cash_movement_requests, "actor", userIds);
  collectValues(payload.tables.transactions, "created_by_user_id", userIds);
  collectValues(payload.tables.transactions, "updated_by_user_id", userIds);
  collectValues(payload.tables.monthly_reviews, "completed_by_user_id", userIds);
  collectValues(payload.tables.monthly_reviews, "updated_by_user_id", userIds);
  collectValues(payload.tables.job_runs, "triggered_by_user_id", userIds);

  return userIds;
}

function requireKnownValues(rows: unknown[], tableName: string, column: string, allowedValues: Set<string>): void {
  for (const row of rows as Array<Record<string, unknown>>) {
    const value = row[column];

    if (value === null || value === undefined) {
      continue;
    }

    if (!allowedValues.has(String(value))) {
      throw new Error(`Restore dry-run failed: ${tableName}.${column} references missing value ${String(value)}.`);
    }
  }
}

function idSet(rows: unknown[]): Set<string> {
  return new Set((rows as Array<Record<string, unknown>>).map((row) => String(row.id)));
}

function collectValues(rows: unknown[], column: string, output: Set<string>): void {
  for (const row of rows as Array<Record<string, unknown>>) {
    const value = row[column];

    if (value !== null && value !== undefined) {
      output.add(String(value));
    }
  }
}
