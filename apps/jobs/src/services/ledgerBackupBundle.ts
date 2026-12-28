import Decimal from "decimal.js";
import { CURRENCY_CODES, movementIntentJson, type CashMovement, marketCalendars } from "@family-ledger/shared";
import { validateFoundationRestore, validateKernelAnchorRestore } from "./kernelAnchorRestore";
import { validateBackupFinancialValues } from "./backupFinancialValues";
import { accountLast4, sanitizeSpendingMetadata } from "@family-ledger/shared";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { LEDGER_BACKUP_TABLES, SESSION_TABLES, type LedgerBackupRows, type LedgerBackupTableName } from "../repositories/ledgerBackupRepository";

export const LEDGER_BACKUP_VERSION = 20;
export const LEDGER_BACKUP_MIGRATION_HIGH_WATER_MARK = "20261228010000_cash_movements";
const HASH_ALGORITHM = "sha256";
const JSON_SERIALIZATION = "stable-json-v1";

export interface LedgerBackupManifestTable {
  name: LedgerBackupTableName | "portfolio_snapshots";
  rowOrder: string;
  rowCount: number;
  checksumSha256: string;
}

export interface LedgerBackupExternalDependencies {
  supabaseAuthUsers: boolean;
  authenticationCredentials?: "external_dynamodb";
  restoreRequiresMatchingAuthUserIdsOrRemap: boolean;
  userIdFields: string[];
}

export interface LedgerBackupManifest {
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | typeof LEDGER_BACKUP_VERSION;
  backupKind: "postgres_public_ledger";
  environment: string;
  generatedAt: string;
  migrationHighWaterMark: string;
  snapshotSemantics: "database_rpc_single_statement_snapshot";
  hashAlgorithm: typeof HASH_ALGORITHM;
  jsonSerialization: typeof JSON_SERIALIZATION;
  tableOrder: Array<LedgerBackupTableName | "portfolio_snapshots">;
  externalDependencies: LedgerBackupExternalDependencies;
  secretsExcluded: true;
  tables: LedgerBackupManifestTable[];
  totalRows: number;
  payloadChecksumSha256: string;
  fileChecksumSha256: string;
}

export interface LedgerBackupPayload {
  manifest: LedgerBackupManifest;
  tables: LedgerBackupRows;
}

export interface LedgerBackupObject {
  key: string;
  body: Buffer;
  payload: LedgerBackupPayload;
  contentSha256: string;
}

export function createLedgerBackupObject(input: {
  environment: string;
  generatedAt: string;
  rows: LedgerBackupRows;
}): LedgerBackupObject {
  const legacy = Array.isArray(input.rows.portfolio_snapshots);
  if (!legacy) { validateBackupFinancialValues(input.rows); validateInvestmentGroupBackup(input.rows); validateSessionBackup(input.rows); validateCashMovements(input.rows); }
  const tableDefinitions = LEDGER_BACKUP_TABLES.filter((table) => !legacy || ![
    "cash_movements","cash_movement_requests",
    ...SESSION_TABLES.map(t => t.name),
    "account_access_policies", "account_ledger_grants", "account_spending_grants", "account_education_grants", "account_access_audit",
    "investment_groups", "investment_group_members", "resource_revisions",
    "app_users", "spending_accounts",
    "account_statements",
    "statement_rows",
    "kernel_price_anchors", "education_reserve_funds", "education_reserve_entries", "kernel_nta_refresh_state", "transaction_create_requests", "snapshot_repair_state",
    "price_acquisition_state", "price_acquisition_attempts", "instrument_price_revisions", "snapshot_pending_dates"
  ].includes(table.name)).map((table) =>
    legacy && table.name === "portfolio_snapshot_headers" ? { name: "portfolio_snapshots" as const, orderColumn: "id" } : table);
  if (!legacy) validateInstrumentCalendars(input.rows);
  const payloadRows = Object.fromEntries(tableDefinitions.map((table) => [table.name, input.rows[table.name]])) as LedgerBackupRows;
  const tables = tableDefinitions.map((table) => {
    const rows = input.rows[table.name];
    if (!rows) throw new Error(`Missing backup table ${table.name}.`);

    return {
      name: table.name,
      rowOrder: table.orderColumn,
      rowCount: rows.length,
      checksumSha256: sha256(stableStringify(rows))
    };
  });
  const manifestWithoutChecksums: Omit<LedgerBackupManifest, "payloadChecksumSha256" | "fileChecksumSha256"> = {
    version: legacy ? 1 : LEDGER_BACKUP_VERSION,
    backupKind: "postgres_public_ledger" as const,
    environment: input.environment,
    generatedAt: input.generatedAt,
    migrationHighWaterMark: legacy ? "20260922090000_add_account_purposes_and_snapshot_view" : LEDGER_BACKUP_MIGRATION_HIGH_WATER_MARK,
    snapshotSemantics: "database_rpc_single_statement_snapshot" as const,
    hashAlgorithm: HASH_ALGORITHM,
    jsonSerialization: JSON_SERIALIZATION,
    tableOrder: tableDefinitions.map((table) => table.name),
    externalDependencies: {
      supabaseAuthUsers: legacy,
      ...(legacy ? {} : { authenticationCredentials: "external_dynamodb" as const }),
      restoreRequiresMatchingAuthUserIdsOrRemap: legacy,
      userIdFields: [
        "profiles.id",
        ...["investment_groups", "spending_accounts", "account_statements", "statement_rows", "education_reserve_funds", "education_reserve_entries"].flatMap((table) => [`${table}.created_by_user_id`, `${table}.updated_by_user_id`]),
        "user_roles.user_id",
        "investment_accounts.created_by_user_id",
        "investment_accounts.updated_by_user_id",
        "instruments.created_by_user_id",
        "instruments.updated_by_user_id",
        "kernel_price_anchors.created_by_user_id",
        "cash_movements.created_by","cash_movements.updated_by","cash_movement_requests.actor",
        "transactions.created_by_user_id",
        "transactions.updated_by_user_id",
        "monthly_reviews.completed_by_user_id",
        "monthly_reviews.updated_by_user_id",
        "job_runs.triggered_by_user_id"
      ]
    },
    secretsExcluded: true as const,
    tables,
    totalRows: tables.reduce((total, table) => total + table.rowCount, 0)
  };
  const payloadChecksumSha256 = sha256(
    stableStringify({
      manifest: manifestWithoutChecksums,
      tables: payloadRows
    })
  );
  const payloadWithoutFileChecksum: Omit<LedgerBackupPayload, "manifest"> & {
    manifest: Omit<LedgerBackupManifest, "fileChecksumSha256">;
  } = {
    manifest: {
      ...manifestWithoutChecksums,
      payloadChecksumSha256
    },
    tables: payloadRows
  };
  const fileChecksumSha256 = sha256(stableStringify(payloadWithoutFileChecksum));
  const payload: LedgerBackupPayload = {
    manifest: {
      ...payloadWithoutFileChecksum.manifest,
      fileChecksumSha256
    },
    tables: payloadRows
  };
  const serialized = `${stableStringify(payload)}\n`;
  const body = gzipSync(Buffer.from(serialized, "utf8"));
  const contentSha256 = sha256(serialized);

  return {
    key: backupObjectKey(input.environment, input.generatedAt),
    body,
    payload,
    contentSha256
  };
}

export function validateLedgerBackupPayload(payload: LedgerBackupPayload): void {
  if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, LEDGER_BACKUP_VERSION].includes(payload.manifest.version)) {
    throw new Error(`Unsupported backup version: ${String(payload.manifest.version)}.`);
  }

  if (payload.manifest.backupKind !== "postgres_public_ledger") {
    throw new Error("Backup kind is not postgres_public_ledger.");
  }

  if (payload.manifest.secretsExcluded !== true) {
    throw new Error("Backup manifest must explicitly mark secretsExcluded as true.");
  }

  if (payload.manifest.snapshotSemantics !== "database_rpc_single_statement_snapshot") {
    throw new Error("Backup snapshot semantics are unsupported.");
  }

  if (payload.manifest.hashAlgorithm !== HASH_ALGORITHM) {
    throw new Error("Backup hash algorithm is unsupported.");
  }

  if (payload.manifest.jsonSerialization !== JSON_SERIALIZATION) {
    throw new Error("Backup JSON serialization is unsupported.");
  }

  const currentTableNames = LEDGER_BACKUP_TABLES.map((table) => table.name)
    .filter(name => payload.manifest.version >= 20 || !["cash_movements","cash_movement_requests"].includes(name))
    .filter(name => payload.manifest.version >= 19 || !SESSION_TABLES.some(t => t.name === name))
    .filter(name => payload.manifest.version >= 16 || !["investment_groups", "investment_group_members", "resource_revisions"].includes(name))
    .filter(name => payload.manifest.version >= 13 || !["price_acquisition_state", "price_acquisition_attempts", "instrument_price_revisions", "snapshot_pending_dates"].includes(name))
    .filter(name => payload.manifest.version >= 12 || !["transaction_create_requests", "snapshot_repair_state"].includes(name))
    .filter(name => payload.manifest.version >= 10 || !["account_access_policies", "account_ledger_grants", "account_spending_grants", "account_education_grants", "account_access_audit"].includes(name))
    .filter((name) => payload.manifest.version >= 9 || name !== "app_users")
    .filter((name) => payload.manifest.version >= 3 || !["spending_accounts", "account_statements", "statement_rows"].includes(name))
    .filter((name) => payload.manifest.version >= 5 || name !== "kernel_price_anchors")
    .filter((name) => payload.manifest.version >= 7 || name !== "kernel_nta_refresh_state")
    .filter((name) => payload.manifest.version >= 6 || !["education_reserve_funds", "education_reserve_entries"].includes(name));
  const manifestTableNames = payload.manifest.tables.map((table) => table.name);
  const legacyTableNames = currentTableNames.map((name) => name === "portfolio_snapshot_headers" ? "portfolio_snapshots" : name);
  const acceptsLegacySnapshots = payload.manifest.version < 8 && JSON.stringify(manifestTableNames) === JSON.stringify(legacyTableNames);
  const expectedTableNames = acceptsLegacySnapshots ? legacyTableNames : currentTableNames;
  const payloadTableNames = Object.keys(payload.tables).sort();
  const sortedExpectedTableNames = [...expectedTableNames].sort();

  if (JSON.stringify(manifestTableNames) !== JSON.stringify(expectedTableNames)) {
    throw new Error("Backup table list does not match the expected ledger tables.");
  }

  if (JSON.stringify(payloadTableNames) !== JSON.stringify(sortedExpectedTableNames)) {
    throw new Error("Backup payload table keys do not match the expected ledger tables.");
  }

  if (JSON.stringify(payload.manifest.tableOrder) !== JSON.stringify(expectedTableNames)) {
    throw new Error("Backup table order does not match the expected ledger tables.");
  }

  if (payload.manifest.version >= 8) validateBackupFinancialValues(payload.tables);
  let totalRows = 0;

  for (const table of payload.manifest.tables) {
    const rows = payload.tables[table.name];
    const expectedTable = String(table.name) === "portfolio_snapshots" && acceptsLegacySnapshots
      ? { name: "portfolio_snapshots", orderColumn: "id" }
      : LEDGER_BACKUP_TABLES.find((candidate) => candidate.name === table.name);

    if (!Array.isArray(rows)) {
      throw new Error(`Backup table ${table.name} is missing or invalid.`);
    }

    if (!expectedTable || table.rowOrder !== expectedTable.orderColumn) {
      throw new Error(`Backup table ${table.name} row order does not match the expected order.`);
    }

    if (rows.length !== table.rowCount) {
      throw new Error(`Backup table ${table.name} row count does not match the manifest.`);
    }

    if (sha256(stableStringify(rows)) !== table.checksumSha256) {
      throw new Error(`Backup table ${table.name} checksum does not match the manifest.`);
    }

    totalRows += rows.length;
  }

  if (payload.manifest.totalRows !== totalRows) {
    throw new Error("Backup total row count does not match the manifest.");
  }

  if (payload.manifest.version < 9 && payload.manifest.externalDependencies.supabaseAuthUsers !== true) {
    throw new Error("Backup must declare Supabase Auth users as external dependencies.");
  }

  if (payload.manifest.version >= 9 && (payload.manifest.externalDependencies.supabaseAuthUsers !== false || payload.manifest.externalDependencies.authenticationCredentials !== "external_dynamodb" || payload.manifest.externalDependencies.restoreRequiresMatchingAuthUserIdsOrRemap !== false)) throw new Error("Backup must declare external DynamoDB credentials and internal application identities.");

  const {
    payloadChecksumSha256: _payloadChecksumSha256,
    fileChecksumSha256: _fileChecksumSha256,
    ...manifestWithoutChecksums
  } = payload.manifest;
  const expectedPayloadChecksum = sha256(
    stableStringify({
      manifest: manifestWithoutChecksums,
      tables: payload.tables
    })
  );

  if (payload.manifest.payloadChecksumSha256 !== expectedPayloadChecksum) {
    throw new Error("Backup payload checksum does not match the manifest.");
  }

  const expectedFileChecksum = sha256(
    stableStringify({
      manifest: {
        ...manifestWithoutChecksums,
        payloadChecksumSha256: payload.manifest.payloadChecksumSha256
      },
      tables: payload.tables
    })
  );

  if (payload.manifest.fileChecksumSha256 !== expectedFileChecksum) {
    throw new Error("Backup file checksum does not match the manifest.");
  }
  if (payload.manifest.version >= 20) validateCashMovements(payload.tables);
  if (payload.manifest.version >= 19) validateSessionBackup(payload.tables);
  if (payload.manifest.version >= 17) validateInstrumentCalendars(payload.tables);
  if (payload.manifest.version >= 16) validateInvestmentGroupBackup(payload.tables);
}

function backupObjectKey(environment: string, generatedAt: string): string {
  const date = new Date(generatedAt);

  if (Number.isNaN(date.valueOf())) {
    throw new Error("Backup generatedAt must be a valid ISO timestamp.");
  }

  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const safeTimestamp = generatedAt.replace(/[:.]/gu, "-");

  return `backups/${environment}/${year}/${month}/${day}/family-ledger-${environment}-${safeTimestamp}.json.gz`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();

  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(",")}}`;
}

/** Validate the original checksums first, then map stored data for the current schema. */
export interface RestoreIdentity { id: string; email: string; created_at: string; }

export function prepareLedgerRestoreRows(payload: LedgerBackupPayload, identityMapping?: RestoreIdentity[]): LedgerBackupRows {
  validateLedgerBackupPayload(payload);
  const source = payload.tables as unknown as Record<string, unknown[]>;
  if (payload.manifest.version < 4 && ["spending_accounts", "account_statements", "statement_rows"].some(name => (source[name]?.length ?? 0) > 0)) {
    throw new Error("Legacy spending tables must be empty; spending data conversion is not supported.");
  }
  const rows = {} as LedgerBackupRows;
  for (const table of LEDGER_BACKUP_TABLES) {
    if (table.name === "portfolio_snapshot_headers" && !source[table.name]) {
      rows[table.name] = source.portfolio_snapshots.map((value) => {
        const snapshot = value as Record<string, unknown>;
        return Object.fromEntries(["id", "snapshot_date", "usd_to_nzd_rate", "usd_to_cny_rate", "notes", "created_at", "updated_at"]
          .map((key) => [key, snapshot[key]]));
      });
    } else {
      rows[table.name] = structuredClone(source[table.name] ?? []);
    }
  }
  if (payload.manifest.version < 16) rows.resource_revisions = [{scope_key:"investment_groups",revision:"0"}];
  validateInvestmentGroupBackup(rows);
  if (payload.manifest.version < 9) {
    if (!identityMapping) throw new Error("Legacy backups require an explicit application identity mapping.");
    rows.app_users = structuredClone(identityMapping);
  }
  const identities = new Set<string>();
  const emails = new Set<string>();
  for (const value of rows.app_users) {
    const user = value as Record<string, unknown>;
    if (typeof user.id !== "string" || !/^[0-9a-f-]{36}$/i.test(user.id) || typeof user.email !== "string" || user.email !== user.email.trim().toLowerCase() || !user.email || typeof user.created_at !== "string" || !Number.isFinite(Date.parse(user.created_at))) throw new Error("Invalid application identity mapping.");
    if (identities.has(user.id) || emails.has(user.email)) throw new Error("Duplicate application identity mapping.");
    identities.add(user.id); emails.add(user.email);
  }
  for (const [table, values] of Object.entries(rows)) for (const value of values ?? []) {
    const row = value as Record<string, unknown>;
    for (const [field, userId] of Object.entries(row)) {
      if ((field.endsWith("_by_user_id") || (table === "transaction_create_requests" && field === "actor_id") || (table === "profiles" && field === "id") || (table === "user_roles" && field === "user_id")) && userId !== null && userId !== undefined && !identities.has(String(userId))) throw new Error("Backup references an unmapped application identity.");
    }
  }
  if (payload.manifest.version < 10) rows.account_access_policies = rows.app_users.map(value => {
    const user=value as Record<string, unknown>;
    return {user_id:user.id,mode:rows.user_roles.some(r => (r as Record<string,unknown>).user_id===user.id && (r as Record<string,unknown>).role==='admin') ? 'all' : 'selected',revision:0};
  });
  rows.instruments = rows.instruments.map(value => {
    const row = value as Record<string, unknown>;
    const active = row.active === undefined && payload.manifest.version < 11 ? true : row.active;
    if (typeof active !== "boolean") throw new Error("Invalid instrument activity in backup.");
    if (payload.manifest.version < 17) return {
      ...row, active, asset_type: row.asset_type === "pie_fund" ? "mutual_fund" : row.asset_type,
      underlying_exchange: null, price_publication_lag: 0
    };
    return { ...row, active };
  });
  validateAccountAccessRestore(rows);
  rows.user_roles = rows.user_roles.map(value => ({ ...(value as Record<string, unknown>), access_revision: (value as Record<string, unknown>).access_revision ?? 0 }));
  rows.kernel_price_anchors = rows.kernel_price_anchors.map(value => {
    const a = value as Record<string, unknown>;
    return { ...a, proxy_value_type: a.proxy_value_type ?? "open", proxy_announcement_id: a.proxy_announcement_id ?? null, proxy_published_at: a.proxy_published_at ?? null, derived_from_anchor_id: a.derived_from_anchor_id ?? null };
  }).sort((a,b) => Number(Boolean(a.derived_from_anchor_id)) - Number(Boolean(b.derived_from_anchor_id)));
  if (payload.manifest.version < 14) rows.kernel_price_anchors = rows.kernel_price_anchors.map(value => ({
    ...(value as Record<string, unknown>), actual_source: null, actual_price_precision: null
  }));
  if (payload.manifest.version < 15) rows.kernel_price_anchors = rows.kernel_price_anchors.map(value => ({
    ...(value as Record<string, unknown>), nta_mapping_version: 1
  }));
  validateKernelAnchorRestore(rows.kernel_price_anchors);
  for (const p of rows.instrument_prices as Record<string,unknown>[]) {
    if (p.provider === "Kernel Estimate (Foundation US 500)" && (payload.manifest.version < 18 ||
      (rows.kernel_nta_refresh_state as Record<string,unknown>[]).filter(s =>
        s.instrument_id === p.instrument_id && s.foundation_from).length !== 1)) {
      throw new Error("Missing or ambiguous Kernel Foundation state.");
    }
  }
  rows.kernel_nta_refresh_state = rows.kernel_nta_refresh_state.map(value => {
    const state = value as Record<string, unknown>;
    if (payload.manifest.version < 18) {
      Object.assign(state, { foundation_from: null, foundation_id: null, foundation_dirty_from: null, foundation_basis: {} });
    }
    if (!state.foundation_basis || typeof state.foundation_basis !== "object" || Array.isArray(state.foundation_basis)
      || Boolean(state.foundation_from) !== Boolean(state.foundation_id)) throw new Error("Invalid Kernel Foundation state.");
    validateFoundationRestore(state,rows.instrument_prices,rows.kernel_price_anchors);
    if (payload.manifest.version < 14) return { ...state, nta_observations: {} };
    if (!state.nta_observations || typeof state.nta_observations !== "object" || Array.isArray(state.nta_observations)) {
      throw new Error("Invalid Kernel NTA observations.");
    }
    for (const [date, value] of Object.entries(state.nta_observations)) {
      const observation = value as Record<string, unknown>;
      if (!/^(?:v2:)?\d{4}-\d{2}-\d{2}$/.test(date) || !observation || typeof observation.unit_nta !== "string"
        || !/^\d+(?:\.\d{1,10})?$/.test(observation.unit_nta) || !/[1-9]/.test(observation.unit_nta)
        || !Number.isSafeInteger(observation.announcement_id) || Number(observation.announcement_id) <= 0
        || !Number.isFinite(Date.parse(String(observation.published_at)))) throw new Error("Invalid Kernel NTA observation reference.");
    }
    return state;
  });
  rows.investment_accounts = rows.investment_accounts.map((value) => {
    const account = value as Record<string, unknown>;
    const purpose = account.purpose ?? "investment";
    if (!["investment", "daily_expense", "education"].includes(String(purpose))) throw new Error("Invalid account purpose in backup.");
    return { ...account, purpose };
  });
  rows.instrument_prices = rows.instrument_prices.map((value) => {
    const price = value as Record<string, unknown>;
    return { ...price, is_estimated: price.is_estimated ?? false };
  });
  rows.price_acquisition_state = rows.price_acquisition_state.map(value => ({ ...(value as Record<string, unknown>), lease_token: null, lease_expires_at: null }));
  rows.portfolio_snapshot_headers = rows.portfolio_snapshot_headers.map(value => {
    const row = value as Record<string, unknown>;
    return { ...row, is_available: row.is_available ?? true };
  });
  const accounts = new Map(rows.spending_accounts.map(value => {
    const account = value as Record<string, unknown>;
    return [account.id, account] as const;
  }));
  const sanitizeRow = (value: unknown, account: Record<string, unknown> | undefined) => {
    const row = value as Record<string, unknown>;
    const metadata = (row.source_metadata ?? {}) as Record<string, string | string[]>;
    const own = account?.source_format === "ccb_credit" ? accountLast4(metadata.card_number) ?? accountLast4(metadata["信用卡卡号"])
      : account?.source_format === "bnz" ? accountLast4(metadata["This Party Account"])
      : account?.source_format === "ccb_debit" ? accountLast4(account.identity_suffix) : null;
    const other = account?.source_format === "ccb_debit" ? accountLast4(metadata["对方账号"])
      : account?.source_format === "bnz" ? accountLast4(metadata["Other Party Account"]) : null;
    return { ...row, account_number_last4: accountLast4(row.account_number_last4) ?? own,
      counterparty_account_last4: accountLast4(row.counterparty_account_last4) ?? other,
      counterparty_name: row.counterparty_name ?? (account?.source_format === "ccb_debit" && typeof metadata["对方户名"] === "string" ? metadata["对方户名"].trim() || null : null),
      source_metadata: sanitizeSpendingMetadata(metadata) };
  };
  rows.statement_rows = rows.statement_rows.map(value => {
    const row = value as Record<string, unknown>;
    return sanitizeRow(row, accounts.get(row.account_id));
  });
  rows.account_statements = rows.account_statements.map(value => {
    const batch = value as Record<string, unknown>;
    const preview = batch.preview as { rows: unknown[]; errors: unknown[] } | null;
    const oldPreview = preview && (batch.parser_version !== "bank-csv-2");
    return { ...batch, cancelled_at: batch.cancelled_at ?? null,
      total_count: batch.total_count ?? (preview ? preview.rows.length + preview.errors.length : ["committed", "undone"].includes(String(batch.status)) ? Number(batch.imported_count ?? 0) + Number(batch.skipped_count ?? 0) + Number(batch.rejected_count ?? 0) : null),
      ...(oldPreview && ["draft", "preview"].includes(String(batch.status)) ? { preview_token: null, decisions: null } : {}),
      preview: preview ? { ...preview, rows: preview.rows.map(row => sanitizeRow(row, accounts.get(batch.account_id))) } : null };
  });
  return rows;
}

function validateAccountAccessRestore(rows: LedgerBackupRows): void {
 const ids=(name:keyof LedgerBackupRows,field='id')=>new Set((rows[name]??[]).map(v=>(v as Record<string,unknown>)[field]));
 const users=ids('app_users'); const policies=new Set<unknown>();
 for(const v of rows.account_access_policies){const p=v as Record<string,unknown>;
  if(!users.has(p.user_id)||policies.has(p.user_id)||!['all','selected'].includes(String(p.mode))||!Number.isSafeInteger(p.revision)||Number(p.revision)<0)throw new Error('Invalid account access policy in backup.');policies.add(p.user_id);
 }
 if(policies.size!==users.size)throw new Error('Missing account access policy in backup.');
 for(const [table,target] of [['account_ledger_grants','investment_accounts'],['account_spending_grants','spending_accounts'],['account_education_grants','education_reserve_funds']] as const){
  const resources=ids(target),seen=new Set<string>();
  for(const v of rows[table]){const r=v as Record<string,unknown>;const key=String(r.user_id)+':'+String(r.resource_id);
   if(!policies.has(r.user_id)||!resources.has(r.resource_id)||seen.has(key))throw new Error('Invalid account grant in backup.');seen.add(key);
  }
 }
 for(const v of rows.account_access_audit){const r=v as Record<string,unknown>;if(!users.has(r.actor_id)||!users.has(r.target_id))throw new Error('Unmapped account access audit identity.');}
}

function validateSessionBackup(rows: LedgerBackupRows) {
  const invalid = new Error("Invalid market session revision chain.");
  const policies = rows.market_session_policy as {id:boolean}[];
  if (policies.length > 1 || policies.some(p => p.id !== true)) throw invalid;
  type Version = {exchange:string; session_date:string; revision:number};
  const key = (r: Version) => JSON.stringify([r.exchange,r.session_date]);
  const users = new Set((rows.app_users as {id:string}[]).map(r => r.id));
  const instruments = new Set((rows.instruments as {id:string}[]).map(r => r.id));
  for (const table of [rows.market_session_revisions, rows.instrument_session_gaps]) {
    for (const r of table as {actor_id:string|null}[]) if (r.actor_id !== null && !users.has(r.actor_id)) throw invalid;
  }
  const latest = new Map<string, number>();
  const gaps = new Map<string, number>();
  function advance(map: Map<string,number>, id: string, revision: number) {
    if (revision !== (map.get(id) ?? 0) + 1) throw invalid;
    map.set(id,revision);
  }
  for (const row of rows.market_session_revisions as Version[]) advance(latest,key(row),row.revision);
  for (const gap of rows.instrument_session_gaps as (Version & {instrument_id:string; session_revision:number})[]) {
    if (!instruments.has(gap.instrument_id) || !Number.isInteger(gap.session_revision) || gap.session_revision < 1 ||
        gap.session_revision > (latest.get(key(gap)) ?? 0)) throw invalid;
    advance(gaps,JSON.stringify([gap.instrument_id,gap.session_date]),gap.revision);
  }
  for (const row of rows.market_sessions as Version[]) {
    if (latest.get(key(row)) !== row.revision || !latest.delete(key(row))) throw invalid;
  }
  if (latest.size) throw invalid;
}

function validateInvestmentGroupBackup(rows: LedgerBackupRows): void {
  const revisions=rows.resource_revisions as Record<string,unknown>[];
  if (!Array.isArray(revisions)||revisions.length!==1||revisions[0].scope_key!=='investment_groups'||typeof revisions[0].revision!=='string'||!/^(0|[1-9][0-9]*)$/.test(revisions[0].revision)||revisions[0].revision.length>19||BigInt(revisions[0].revision)>9223372036854775807n) throw new Error('Invalid investment group revision.');
  const groups=new Set<string>(),names=new Set<string>();
  for(const value of rows.investment_groups) {
    const row=value as Record<string,unknown>;
    if(typeof row.id!=='string'||groups.has(row.id)||typeof row.name!=='string'||row.name!==row.name.trim()||![...row.name].length||[...row.name].length>32||typeof row.name_key!=='string'||names.has(row.name_key))throw new Error('Invalid investment group name or identity.');
    groups.add(row.id);names.add(row.name_key);
  }
  const instruments=new Map(rows.instruments.map(value=>{const row=value as Record<string,unknown>;return [row.id,row.asset_type] as const;})),members=new Set<unknown>();
  for(const value of rows.investment_group_members) {
    const row=value as Record<string,unknown>;
    if(!groups.has(String(row.group_id))||!instruments.has(row.instrument_id)||instruments.get(row.instrument_id)==='cash'||members.has(row.instrument_id))throw new Error('Invalid investment group membership.');
    members.add(row.instrument_id);
  }
}

function validateInstrumentCalendars(rows: LedgerBackupRows) {
  for (const value of rows.instruments) {
    const { asset_type, underlying_exchange, price_publication_lag: lag } = value as Record<string, unknown>;
    if (asset_type === "pie_fund" || typeof lag !== "number" || !Number.isInteger(lag) || lag < 0 || lag > 32767 ||
        (underlying_exchange !== null && (asset_type !== "mutual_fund" || typeof underlying_exchange !== "string" ||
          !marketCalendars.has(underlying_exchange)))) throw new Error("Invalid instrument calendar in backup.");
  }
}

function validateCashMovements(rows: LedgerBackupRows) {
  type Row = Record<string, unknown>;
  const headers = rows.cash_movements as Row[];
  const receipts = new Map<string, string>();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  for (const request of rows.cash_movement_requests as Array<{
    actor: string; request_key: string; fingerprint: string; result: CashMovement & { createdAt: string }
  }>) {
    const r = request.result;
    const date = new Date(r.tradeDate);
    if (![request.actor, request.request_key, r.id, r.sourceAccountId, r.destinationAccountId].every(id => typeof id === "string" && uuid.test(id))
      || request.request_key[14] !== "4" || receipts.has(r.id) || r.version !== 1
      || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== r.tradeDate
      || typeof r.createdAt !== "string" || !Number.isFinite(Date.parse(r.createdAt))
      || (r.notes != null && (typeof r.notes !== "string" || r.notes.length>2000))
      || !CURRENCY_CODES.includes(r.sourceCurrency) || !CURRENCY_CODES.includes(r.destinationCurrency)
      || !new Decimal(r.amount).gt(0) || !new Decimal(r.receipt).gt(0)
      || new Decimal(r.receipt).div(r.amount).toFixed() !== r.rate
      || (r.kind === "transfer" ? r.sourceAccountId === r.destinationAccountId || r.amount !== r.receipt || r.sourceCurrency !== r.destinationCurrency
        : r.kind !== "exchange" || r.sourceAccountId !== r.destinationAccountId || r.sourceCurrency === r.destinationCurrency)
      || createHash("sha256").update(movementIntentJson(r)).digest("hex") !== request.fingerprint) {
      throw new Error("Invalid cash movement receipt.");
    }
    receipts.set(r.id, request.actor);
  }
  const legs = (rows.transactions as Row[]).filter(t => t.transaction_source === "movement" || t.movement_id != null || t.movement_role != null);
  const invalid = () => { throw new Error("Invalid cash movement group."); };
  if (new Set(headers.map(h => h.id)).size !== headers.length ||
    legs.some(t => t.transaction_source !== "movement" || !headers.some(h => h.id === t.movement_id))) invalid();
  for (const h of headers) {
    const group = legs.filter(t => t.movement_id === h.id);
    if (typeof h.id !== "string" || receipts.get(h.id) !== h.created_by || !Number.isSafeInteger(h.version) || Number(h.version)<1) invalid();
    const [d, c, f] = ["debit", "credit", "fee"].map(role => group.find(t => t.movement_role === role));
    if (!d || !c || group.length !== (f ? 3 : 2) || d.transaction_type !== "withdrawal" || c.transaction_type !== "deposit" ||
      group.some(t => t.quantity != null || t.price != null || t.settlement_currency != null || t.settlement_amount != null ||
        t.adjustment_direction != null || t.notes != null || !/^0(?:\.0+)?$/.test(String(t.tax)) ||
        (t === f ? t.gross_amount != null : !/^0(?:\.0+)?$/.test(String(t.fee))) || t.trade_date !== h.trade_date || t.created_at !== h.created_at || t.linked_transaction_id != null ||
        !(rows.instruments as Row[]).some(i => i.id === t.instrument_id && i.asset_type === "cash" && i.currency === t.currency) ||
        !(rows.investment_accounts as Row[]).some(a => a.id === t.account_id && a.purpose !== "education" &&
          (a.account_type === "bank" || (h.kind === "transfer" && a.base_currency === t.currency)))) ||
      ![d.gross_amount, c.gross_amount, ...(f ? [f.fee] : [])].every(n => typeof n === "string" && /^\d{1,22}(?:\.\d{1,6})?$/.test(n) && /[1-9]/.test(n)) ||
      (f && (f.transaction_type !== "fee" || f.account_id !== d.account_id || f.instrument_id !== d.instrument_id)) ||
      (h.kind === "transfer" ? d.account_id === c.account_id || d.instrument_id !== c.instrument_id || d.gross_amount !== c.gross_amount :
        h.kind !== "exchange" || d.account_id !== c.account_id || d.currency === c.currency)) invalid();
  }
}
