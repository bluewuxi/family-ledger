import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { JobRun } from "@family-ledger/shared";
import { createBackupLedgerDataHandler } from "../apps/jobs/src/handlers/backupLedgerData";
import { LEDGER_BACKUP_TABLES, SESSION_TABLES, normalizeLedgerBackupRows, type LedgerBackupRows } from "../apps/jobs/src/repositories/ledgerBackupRepository";
import {
  backupLedgerData,
  BACKUP_BLOCKED_BY_RUNNING_JOB_CODE,
  BACKUP_LEDGER_JOB_NAME
} from "../apps/jobs/src/services/ledgerBackupService";
import {
  createLedgerBackupObject,
  validateLedgerBackupPayload,
  prepareLedgerRestoreRows,
  stableStringify,
  type LedgerBackupPayload
} from "../apps/jobs/src/services/ledgerBackupBundle";

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

async function main(): Promise<void> {
  const backupFile = parseBackupFile(process.argv.slice(2));

  if (backupFile) {
    validateBackupFile(backupFile);
    console.log("Backup file verification: success");
    return;
  }

  await runSelfTests();
  console.log("Backup verification: success");
}

function restoreRows(payload: LedgerBackupPayload) { return prepareLedgerRestoreRows(payload, []); }

function removeApplicationIdentities(payload: LedgerBackupPayload): void {
 if (payload.manifest.version < 20) {
   for (const name of ["cash_movements","cash_movement_requests"] as const) {
     delete (payload.tables as Partial<LedgerBackupRows>)[name];
     payload.manifest.tables = payload.manifest.tables.filter(t => t.name !== name);
     payload.manifest.tableOrder = payload.manifest.tableOrder.filter(n => n !== name);
   }
 }
 if (payload.manifest.version < 19) {
   for (const t of SESSION_TABLES) delete (payload.tables as Partial<LedgerBackupRows>)[t.name];
   payload.manifest.tables = payload.manifest.tables.filter(t => !SESSION_TABLES.some(s => s.name === t.name));
   payload.manifest.tableOrder = payload.manifest.tableOrder.filter(n => !SESSION_TABLES.some(s => s.name === n));
 }
 if(payload.manifest.version<16){const names=['investment_groups','investment_group_members','resource_revisions'];for(const n of names)delete (payload.tables as unknown as Record<string,unknown>)[n];payload.manifest.tables=payload.manifest.tables.filter(t=>!names.includes(t.name));payload.manifest.tableOrder=payload.manifest.tableOrder.filter(t=>!names.includes(t));}
 if(payload.manifest.version < 13) {
  const names=['price_acquisition_state','price_acquisition_attempts','instrument_price_revisions','snapshot_pending_dates'];
  for(const n of names) delete (payload.tables as unknown as Record<string,unknown>)[n];
  payload.manifest.tables=payload.manifest.tables.filter(t=>!names.includes(t.name));payload.manifest.tableOrder=payload.manifest.tableOrder.filter(t=>!names.includes(t));
 }
 if(payload.manifest.version < 12) {
  const names=['snapshot_repair_state','transaction_create_requests'];
  for(const n of names) delete (payload.tables as unknown as Record<string,unknown>)[n];
  payload.manifest.tables=payload.manifest.tables.filter(t=>!names.includes(t.name));payload.manifest.tableOrder=payload.manifest.tableOrder.filter(t=>!names.includes(t));
 }
 if(payload.manifest.version < 10) {
  const names=['account_access_policies','account_ledger_grants','account_spending_grants','account_education_grants','account_access_audit'];
  for(const n of names) delete (payload.tables as unknown as Record<string,unknown>)[n];
  payload.manifest.tables=payload.manifest.tables.filter(t=>!names.includes(t.name));payload.manifest.tableOrder=payload.manifest.tableOrder.filter(t=>!names.includes(t));
 }
 payload.manifest.totalRows=payload.manifest.tables.reduce((n,t)=>n+t.rowCount,0);
 if(payload.manifest.version >= 9) return;
 delete (payload.tables as Partial<LedgerBackupRows>).app_users;
 payload.manifest.tables=payload.manifest.tables.filter(t=>t.name!=="app_users");
 payload.manifest.tableOrder=payload.manifest.tableOrder.filter(t=>t!=="app_users");
 payload.manifest.externalDependencies={...payload.manifest.externalDependencies,supabaseAuthUsers:true,restoreRequiresMatchingAuthUserIdsOrRemap:true};
 delete payload.manifest.externalDependencies.authenticationCredentials;
}
async function runSelfTests(): Promise<void> {
  const rows = sampleBackupRows();
  const groupRows = {...rows, instruments:[{id:'security',active:true,underlying_exchange:null,price_publication_lag:0,asset_type:'stock'},{id:'cash',active:true,underlying_exchange:null,price_publication_lag:0,asset_type:'cash'}], investment_groups:[{id:'group',name:'科技',name_key:'科技'}], investment_group_members:[{group_id:'group',instrument_id:'security'}],resource_revisions:[{scope_key:'investment_groups',revision:'9007199254740993'}]};
  const grouped=createLedgerBackupObject({environment:'synthetic',generatedAt:'2026-11-06T00:00:00Z',rows:groupRows});
  assert.equal(grouped.payload.manifest.version, 20);
  const groupedRestored=restoreRows(grouped.payload);
  assert.deepEqual(groupedRestored.investment_group_members,groupRows.investment_group_members);
  assert.deepEqual(groupedRestored.resource_revisions,groupRows.resource_revisions);
  for(const resource_revisions of [[],[{scope_key:'ledger',revision:'1'}],[{scope_key:'investment_groups',revision:'-1'}],[{scope_key:'investment_groups',revision:1}],[{scope_key:'investment_groups',revision:'01'}],[...groupRows.resource_revisions,...groupRows.resource_revisions]]) assert.throws(()=>createLedgerBackupObject({environment:'synthetic',generatedAt:'2026-11-06T00:00Z',rows:{...groupRows,resource_revisions}}),/revision/);
  for(const investment_group_members of [[{group_id:'missing',instrument_id:'security'}],[{group_id:'group',instrument_id:'cash'}],[...groupRows.investment_group_members,...groupRows.investment_group_members]])assert.throws(()=>createLedgerBackupObject({environment:'synthetic',generatedAt:'2026-11-06T00:00Z',rows:{...groupRows,investment_group_members}}),/membership/);

  assert.throws(() => createLedgerBackupObject({ environment: "test", generatedAt: "2026-10-31T00:00:00Z", rows: { ...rows, transactions: [{ gross_amount: 12345678901234.123 }] } }), /decimal string/);
  const backupObject = createLedgerBackupObject({
    environment: "test",
    generatedAt: "2026-05-29T01:00:00.000Z",
    rows
  });

  validateLedgerBackupPayload(backupObject.payload);
  const inactive = createLedgerBackupObject({environment:"test", generatedAt:"2026-11-01T00:00:00Z", rows:{...rows,instruments:[{id:"inactive",active:false,asset_type:"mutual_fund",underlying_exchange:"NASDAQ",price_publication_lag:1}]}});
  assert.equal((restoreRows(inactive.payload).instruments[0] as Record<string,unknown>).active,false);
  assert.throws(() => createLedgerBackupObject({environment:"test", generatedAt:"2026-11-01T00:00:00Z",
    rows:{...rows,instruments:[{active:true,underlying_exchange:null,price_publication_lag:null}]}}), /calendar/);
  const legacyActivity = structuredClone(inactive.payload); legacyActivity.manifest.version=10; delete (legacyActivity.tables.instruments[0] as Record<string,unknown>).active;
  // Rebuild checksums through the existing rehash fixture below for historical payloads.

  Object.assign(legacyActivity.tables.instruments[0] as object,{asset_type:'pie_fund'});
  assert.equal(backupObject.payload.manifest.version, 20);
  const exactRows = { ...rows, transactions: [{ gross_amount: "12345678901234.123456", price: "0", tax: null }] };
  const exact = createLedgerBackupObject({ environment: "test", generatedAt: "2026-10-31T00:00:00Z", rows: exactRows });
  assert.equal((restoreRows(JSON.parse(gunzipSync(exact.body).toString("utf8"))).transactions[0] as Record<string, unknown>).gross_amount, "12345678901234.123456");
  const v7 = structuredClone(exact.payload); v7.manifest.version = 7;
  (v7.tables.transactions[0] as Record<string, unknown>).gross_amount = 123.5;
  const rehash = (payload: LedgerBackupPayload) => {
    removeApplicationIdentities(payload);
    payload.manifest.totalRows=payload.manifest.tables.reduce((n,t)=>n+t.rowCount,0);
    const hash = (value: unknown) => createHash("sha256").update(stableStringify(value)).digest("hex");
    for (const table of payload.manifest.tables) table.checksumSha256 = hash(payload.tables[table.name]);
    const { payloadChecksumSha256: _p, fileChecksumSha256: _f, ...manifest } = payload.manifest;
    payload.manifest.payloadChecksumSha256 = hash({ manifest, tables: payload.tables });
    payload.manifest.fileChecksumSha256 = hash({ manifest: { ...manifest, payloadChecksumSha256: payload.manifest.payloadChecksumSha256 }, tables: payload.tables });
  };
  const v19=structuredClone(grouped.payload);
  v19.manifest.version=19;
  v19.manifest.migrationHighWaterMark="20261227030000_market_sessions";
  rehash(v19);
  assert.deepEqual(restoreRows(v19).cash_movements,[]);
  assert.deepEqual(restoreRows(v19).cash_movement_requests,[]);
  const old = structuredClone(grouped.payload);
  old.manifest.version = 18;
  old.manifest.migrationHighWaterMark = "20261226090000_kernel_foundation";
  rehash(old);
  for (const table of SESSION_TABLES) assert.deepEqual(restoreRows(old)[table.name], []);
  const badCurrent=structuredClone(grouped.payload);badCurrent.tables.resource_revisions=[{scope_key:'ledger',revision:'1'}];rehash(badCurrent);assert.throws(()=>validateLedgerBackupPayload(badCurrent),/revision/);
  rehash(legacyActivity);
  assert.deepEqual(restoreRows(legacyActivity).instruments[0], {id:"inactive", active:true, asset_type:"mutual_fund", underlying_exchange:null, price_publication_lag:0});
  assert.equal((restoreRows(legacyActivity).instruments[0] as Record<string,unknown>).active,true);
  const legacyShape = structuredClone(exact.payload);
  legacyShape.manifest.tables = legacyShape.manifest.tables.map(t => t.name === "portfolio_snapshot_headers" ? { ...t, name: "portfolio_snapshots" } : t);
  legacyShape.manifest.tableOrder = legacyShape.manifest.tableOrder.map(t => t === "portfolio_snapshot_headers" ? "portfolio_snapshots" : t);
  legacyShape.tables.portfolio_snapshots = legacyShape.tables.portfolio_snapshot_headers;
  delete (legacyShape.tables as Partial<LedgerBackupRows>).portfolio_snapshot_headers;
  rehash(legacyShape);
  assert.throws(() => validateLedgerBackupPayload(legacyShape), /table list/);
  rehash(v7); validateLedgerBackupPayload(v7);
  assert.throws(()=>prepareLedgerRestoreRows(v7),/explicit application identity mapping/);
  const identityRows={...rows,account_access_policies:[{user_id:"00000000-0000-4000-8000-000000000001",mode:"selected",revision:0}],app_users:[{id:"00000000-0000-4000-8000-000000000001",email:"fixture@example.invalid",created_at:"2026-10-31T00:00:00Z"}],profiles:[{id:"00000000-0000-4000-8000-000000000001"}]};
  const identityBundle=createLedgerBackupObject({environment:"test",generatedAt:"2026-10-31T00:00:00Z",rows:identityRows});
  assert.equal(prepareLedgerRestoreRows(identityBundle.payload).app_users.length,1);
  const pendingRoot = {nta_mapping_version:1,id:"pending-root",instrument_id:"kernel",anchor_date:"2026-11-03",kernel_unit_price:"6.6100000000",
    proxy_symbol:"USF.NZ",proxy_currency:"NZD",proxy_value_type:"pending",proxy_close:null,proxy_price_date:null,
    proxy_fetched_at:null,proxy_announcement_id:null,proxy_published_at:null,derived_from_anchor_id:null,
    created_by_user_id:identityRows.app_users[0].id,created_at:"2026-11-04T00:00:00Z",actual_source:"Kernel chart",actual_price_precision:2};
  const pendingBundle=createLedgerBackupObject({environment:"fixture",generatedAt:"2026-11-04T00:00:00Z",rows:{...identityRows,kernel_price_anchors:[pendingRoot]}});
  assert.equal((prepareLedgerRestoreRows(pendingBundle.payload).kernel_price_anchors[0] as Record<string,unknown>).proxy_close,null);
  const v14=structuredClone(pendingBundle.payload);v14.manifest.version=14;
  delete (v14.tables.kernel_price_anchors[0] as Record<string,unknown>).nta_mapping_version;rehash(v14);
  assert.equal((prepareLedgerRestoreRows(v14).kernel_price_anchors[0] as Record<string,unknown>).nta_mapping_version,1,"Version 14 never becomes active same-date evidence");
  const incomplete=structuredClone(pendingBundle.payload);
  (incomplete.tables.kernel_price_anchors[0] as Record<string,unknown>).proxy_close="0"; rehash(incomplete);
  assert.throws(()=>prepareLedgerRestoreRows(incomplete),/Kernel.*reference/);
  const v13=structuredClone(identityBundle.payload); v13.manifest.version=13; rehash(v13);
  validateLedgerBackupPayload(v13); assert.equal(prepareLedgerRestoreRows(v13).app_users.length,1);
  const oldPaired={...pendingRoot,proxy_value_type:"nta",proxy_close:"24.1234567890",proxy_price_date:"2026-11-04",
    proxy_fetched_at:"2026-11-04T00:00:00Z",proxy_announcement_id:123,proxy_published_at:"2026-11-04T00:00:00Z"} as Record<string,unknown>;
  delete oldPaired.actual_source; delete oldPaired.actual_price_precision;
  const populated13=structuredClone(v13); populated13.tables.kernel_price_anchors=[oldPaired];
  populated13.tables.kernel_nta_refresh_state=[{instrument_id:"kernel",pending_snapshot_from:"2026-11-03",refresh_token:"token"}];
  for(const table of populated13.manifest.tables) table.rowCount=populated13.tables[table.name].length;
  rehash(populated13);
  assert.equal((prepareLedgerRestoreRows(populated13).kernel_price_anchors[0] as Record<string,unknown>).actual_price_precision,null);
  assert.deepEqual((prepareLedgerRestoreRows(populated13).kernel_nta_refresh_state[0] as Record<string,unknown>).nta_observations,{});
  const pairedReference={...oldPaired,nta_mapping_version:1,id:"paired-child",derived_from_anchor_id:pendingRoot.id};
  const appended=createLedgerBackupObject({environment:"fixture",generatedAt:"2026-11-04T00:00:00Z",
    rows:{...identityRows,kernel_price_anchors:[pairedReference,pendingRoot]}});
  assert.equal((prepareLedgerRestoreRows(appended.payload).kernel_price_anchors[0] as Record<string,unknown>).id,pendingRoot.id,"Restore actual roots before paired children");
  const orphan=structuredClone(appended.payload); (orphan.tables.kernel_price_anchors[0] as Record<string,unknown>).derived_from_anchor_id="absent"; rehash(orphan);
  assert.throws(()=>prepareLedgerRestoreRows(orphan),/derived reference root/);
  const legacy9=structuredClone(identityBundle.payload);legacy9.manifest.version=9;rehash(legacy9);
  assert.deepEqual(prepareLedgerRestoreRows(legacy9).account_access_policies,[{user_id:identityRows.app_users[0].id,mode:'selected',revision:0}]);
  const invalidGrants={...identityRows,account_ledger_grants:[{user_id:identityRows.app_users[0].id,resource_id:'missing'}]};
  const invalidBundle=createLedgerBackupObject({environment:'test',generatedAt:'2026-11-01T00:00:00Z',rows:invalidGrants});
  assert.throws(()=>prepareLedgerRestoreRows(invalidBundle.payload),/Invalid account grant/);
  const legacyIdentity=structuredClone(identityBundle.payload);legacyIdentity.manifest.version=8;rehash(legacyIdentity);
  assert.throws(()=>prepareLedgerRestoreRows(legacyIdentity,[]),/unmapped application identity/);
  assert.equal(prepareLedgerRestoreRows(legacyIdentity,identityRows.app_users).app_users.length,1);

  v7.manifest.version = 8; rehash(v7);
  assert.throws(() => validateLedgerBackupPayload(v7), /decimal string/);
  const version5 = structuredClone(backupObject.payload);
  version5.manifest.version = 5;
  const educationTables = ["app_users","education_reserve_funds", "education_reserve_entries", "kernel_nta_refresh_state"];
  version5.manifest.tables = version5.manifest.tables.filter(t => !educationTables.includes(t.name));
  version5.manifest.tableOrder = version5.manifest.tableOrder.filter(t => !educationTables.includes(t));
  for (const name of educationTables) delete (version5.tables as unknown as Record<string, unknown>)[name];
  removeApplicationIdentities(version5);
  const { payloadChecksumSha256: _v5p, fileChecksumSha256: _v5f, ...v5manifest } = version5.manifest;
  const v5hash = (value: unknown) => createHash("sha256").update(stableStringify(value)).digest("hex");
  version5.manifest.payloadChecksumSha256 = v5hash({ manifest: v5manifest, tables: version5.tables });
  version5.manifest.fileChecksumSha256 = v5hash({ manifest: { ...v5manifest, payloadChecksumSha256: version5.manifest.payloadChecksumSha256 }, tables: version5.tables });
  assert.deepEqual(restoreRows(version5).education_reserve_entries, []);
  const privateMetadata = { card_number: "6222333344440001", "信用卡卡号": "6222333344440001" };
  const spendingBackup = createLedgerBackupObject({ environment: "test", generatedAt: "2026-10-01T00:00:00Z", rows: {
    ...rows,
    spending_accounts: [{ id: "credit", source_format: "ccb_credit" }, { id: "bnz", source_format: "bnz" }],
    statement_rows: [{ account_id: "credit", source_metadata: privateMetadata, fingerprint: "unchanged" },
      { account_id: "bnz", source_metadata: { "This Party Account": "02-0000-1234567-001", "Other Party Account": "03-9999-7654321-002" } }],
    account_statements: [{ account_id: "credit", status: "preview", preview_token: "old", parser_version: "bank-csv-1", preview: { rows: [{ source_metadata: privateMetadata }], errors: [] } }]
  } });
  const cleanSpending = restoreRows(spendingBackup.payload);
  assert(!JSON.stringify(cleanSpending).includes("6222333344440001"));
  assert.equal((cleanSpending.statement_rows[0] as Record<string, unknown>).account_number_last4, "0001");
  assert.equal((cleanSpending.statement_rows[0] as Record<string, unknown>).fingerprint, "unchanged");
  assert.equal((cleanSpending.statement_rows[1] as Record<string, unknown>).account_number_last4, "7001");
  assert.equal((cleanSpending.statement_rows[1] as Record<string, unknown>).counterparty_account_last4, "1002");
  assert.equal((cleanSpending.account_statements[0] as Record<string, unknown>).preview_token, null);
  assert.equal((cleanSpending.account_statements[0] as Record<string, unknown>).total_count, 1);
  const previous = structuredClone(backupObject.payload);
  previous.manifest.version = 2;
  const newTables = ["app_users","spending_accounts", "account_statements", "statement_rows", "kernel_price_anchors", "education_reserve_funds", "education_reserve_entries", "kernel_nta_refresh_state"];
  previous.manifest.tables = previous.manifest.tables.filter((table) => !newTables.includes(table.name));
  previous.manifest.tableOrder = previous.manifest.tableOrder.filter((name) => !newTables.includes(name));
  for (const name of newTables) delete (previous.tables as unknown as Record<string, unknown>)[name];
  removeApplicationIdentities(previous);
  const { payloadChecksumSha256: _oldPayload, fileChecksumSha256: _oldFile, ...oldManifest } = previous.manifest;
  const hash = (value: unknown) => createHash("sha256").update(stableStringify(value)).digest("hex");
  previous.manifest.payloadChecksumSha256 = hash({ manifest: oldManifest, tables: previous.tables });
  previous.manifest.fileChecksumSha256 = hash({ manifest: { ...oldManifest, payloadChecksumSha256: previous.manifest.payloadChecksumSha256 }, tables: previous.tables });
  validateLedgerBackupPayload(previous);
  assert.deepEqual(restoreRows(previous).statement_rows, []);
  assert.deepEqual(restoreRows(previous).account_statements, []);
  assert.deepEqual(restoreRows(previous).spending_accounts, []);
  const asVersion3 = (value: LedgerBackupPayload) => {
    const copy = structuredClone(value);
    copy.manifest.version = 3;
    const removed = ["app_users","kernel_price_anchors", "education_reserve_funds", "education_reserve_entries", "kernel_nta_refresh_state"];
    copy.manifest.tables = copy.manifest.tables.filter((table) => !removed.includes(table.name));
    copy.manifest.tableOrder = copy.manifest.tableOrder.filter((name) => !removed.includes(name));
    delete (copy.tables as unknown as Record<string, unknown>).kernel_price_anchors;
    delete (copy.tables as unknown as Record<string, unknown>).kernel_nta_refresh_state;
    delete (copy.tables as unknown as Record<string, unknown>).education_reserve_funds;
    delete (copy.tables as unknown as Record<string, unknown>).education_reserve_entries;
    removeApplicationIdentities(copy);
    const {payloadChecksumSha256: _p, fileChecksumSha256: _f, ...manifest} = copy.manifest;
    copy.manifest.payloadChecksumSha256 = hash({manifest,tables:copy.tables});
    copy.manifest.fileChecksumSha256 = hash({manifest:{...manifest,payloadChecksumSha256:copy.manifest.payloadChecksumSha256},tables:copy.tables});
    return copy;
  };
  assert.deepEqual(restoreRows(asVersion3(backupObject.payload)).statement_rows, []);
  const version4 = structuredClone(backupObject.payload);
  version4.manifest.version = 4;
  removeApplicationIdentities(version4);
  delete (version4.tables as unknown as Record<string, unknown>).kernel_nta_refresh_state;
  version4.manifest.tables = version4.manifest.tables.filter((table) => !["kernel_price_anchors", "education_reserve_funds", "education_reserve_entries", "kernel_nta_refresh_state"].includes(table.name));
  version4.manifest.tableOrder = version4.manifest.tableOrder.filter((name) => !["kernel_price_anchors", "education_reserve_funds", "education_reserve_entries", "kernel_nta_refresh_state"].includes(name));
  delete (version4.tables as unknown as Record<string, unknown>).kernel_price_anchors;
  delete (version4.tables as unknown as Record<string, unknown>).education_reserve_funds;
  delete (version4.tables as unknown as Record<string, unknown>).education_reserve_entries;
  version4.tables.instrument_prices = [{ id: "legacy-price", close_price: "1.23" }];
  const version4Prices = version4.manifest.tables.find((table) => table.name === "instrument_prices");
  assert(version4Prices);
  version4Prices.rowCount = 1;
  version4Prices.checksumSha256 = hash(version4.tables.instrument_prices);
  version4.manifest.totalRows += 1;
  {
    const { payloadChecksumSha256: _p, fileChecksumSha256: _f, ...manifest } = version4.manifest;
    version4.manifest.payloadChecksumSha256 = hash({ manifest, tables: version4.tables });
    version4.manifest.fileChecksumSha256 = hash({
      manifest: { ...manifest, payloadChecksumSha256: version4.manifest.payloadChecksumSha256 },
      tables: version4.tables
    });
  }
  const restoredVersion4 = restoreRows(version4);
  assert.deepEqual(restoredVersion4.kernel_price_anchors, []);
  assert.equal((restoredVersion4.instrument_prices[0] as Record<string, unknown>).is_estimated, false);
  const withLegacySpending = createLedgerBackupObject({environment:"test",generatedAt:"2026-09-26T00:00:00Z",rows:{...rows,spending_accounts:[{id:"old-account"}]}});
  assert.throws(()=>restoreRows(asVersion3(withLegacySpending.payload)),/Legacy spending tables must be empty/);
  const legacySource = { ...rows, portfolio_snapshot_headers: undefined, portfolio_snapshots: [{
    id: "snapshot-id", snapshot_date: "2026-05-29", usd_to_nzd_rate: "1.6", usd_to_cny_rate: "7",
    notes: "preserve", created_at: "2026-05-29T01:00:00Z", updated_at: "2026-05-29T02:00:00Z",
    total_market_value_nzd: "123.456789", total_market_value_usd: "99"
  }] };
  const legacyObject = createLedgerBackupObject({ environment: "test", generatedAt: "2026-05-29T01:00:00Z",
    rows: normalizeLedgerBackupRows(legacySource) });
  validateLedgerBackupPayload(legacyObject.payload);
  assert.equal(legacyObject.payload.manifest.version, 1);
  assert.equal(legacyObject.payload.tables.portfolio_snapshots?.length, 1);
  assert.equal("portfolio_snapshot_headers" in legacyObject.payload.tables, false);
  const restored = restoreRows(legacyObject.payload);
  assert.equal("portfolio_snapshots" in restored, false);
  assert.deepEqual(restored.portfolio_snapshot_headers, [{
    id: "snapshot-id", snapshot_date: "2026-05-29", usd_to_nzd_rate: "1.6", usd_to_cny_rate: "7",
    notes: "preserve", created_at: "2026-05-29T01:00:00Z", updated_at: "2026-05-29T02:00:00Z", is_available: true
  }]);
  assert.equal((restored.investment_accounts[0] as { purpose: string }).purpose, "investment");
  assert.deepEqual(restoreRows(backupObject.payload).portfolio_snapshot_headers, []);
  assert.equal(backupObject.key, "backups/test/2026/05/29/family-ledger-test-2026-05-29T01-00-00-000Z.json.gz");
  assert.equal(backupObject.payload.manifest.secretsExcluded, true);
  assert.equal(backupObject.payload.manifest.totalRows, 3);
  assert.equal(backupObject.payload.tables.investment_accounts.length, 1);

  const tamperedPayload = structuredClone(backupObject.payload);
  tamperedPayload.tables.investment_accounts.push({ id: "unexpected-account" });
  assert.throws(() => validateLedgerBackupPayload(tamperedPayload), /row count/);

  const extraTablePayload = structuredClone(backupObject.payload) as LedgerBackupPayload & {
    tables: LedgerBackupPayload["tables"] & { auth_users: unknown[] };
  };
  extraTablePayload.tables.auth_users = [];
  assert.throws(() => validateLedgerBackupPayload(extraTablePayload), /payload table keys/);

  const successCalls: string[] = [];
  let excludedJobRunId: string | null | undefined;
  const successResult = await backupLedgerData({
    environmentName: "test",
    bucketName: "backup-bucket",
    startedAt: "2026-05-29T01:00:00.000Z",
    now: fixedNow(),
    jobRunRepository: fakeJobRunRepository(successCalls, []),
    ledgerBackupRepository: {
      async exportLedgerTables(input) {
        successCalls.push("export");
        excludedJobRunId = input?.excludedJobRunId;
        return rows;
      }
    },
    ledgerBackupStorage: {
      async putLedgerBackupObject(input) {
        successCalls.push(`s3:${input.bucketName}:${input.key}:${input.manifest.totalRows}`);
      }
    }
  });

  assert.equal(successResult.totalRows, 3);
  assert.equal(excludedJobRunId, "backup-job-run-id");
  assert.ok(successCalls.includes(`job:start:${BACKUP_LEDGER_JOB_NAME}`));
  assert.ok(successCalls.includes("list-started"));
  assert.ok(successCalls.includes("export"));
  assert.ok(successCalls.some((call) => call.startsWith("s3:backup-bucket:backups/test/")));
  assert.ok(successCalls.includes("job:finish:succeeded:3:0"));

  const blockedCalls: string[] = [];
  await assert.rejects(
    backupLedgerData({
      environmentName: "test",
      bucketName: "backup-bucket",
      startedAt: "2026-05-29T01:00:00.000Z",
      now: fixedNow(),
      jobRunRepository: fakeJobRunRepository(blockedCalls, [jobRunRecord("running-job-id", "update-prices", "started")]),
      ledgerBackupRepository: {
        async exportLedgerTables() {
          blockedCalls.push("export");
          return rows;
        }
      },
      ledgerBackupStorage: {
        async putLedgerBackupObject() {
          blockedCalls.push("s3");
        }
      }
    }),
    new RegExp(BACKUP_BLOCKED_BY_RUNNING_JOB_CODE)
  );
  assert.ok(blockedCalls.includes("list-started"));
  assert.ok(blockedCalls.includes(`job:finish:failed:0:0:${BACKUP_BLOCKED_BY_RUNNING_JOB_CODE}: update-prices:running-job-id`));
  assert.equal(blockedCalls.includes("export"), false);
  assert.equal(blockedCalls.includes("s3"), false);

  const staleCalls: string[] = [];
  await withMutedConsole(() =>
    backupLedgerData({
      environmentName: "test",
      bucketName: "backup-bucket",
      startedAt: "2026-05-29T01:00:00.000Z",
      now: fixedNow(),
      jobRunRepository: fakeJobRunRepository(staleCalls, [
        jobRunRecord("stale-job-id", "update-prices", "started", "2026-05-28T23:30:00.000Z")
      ]),
      ledgerBackupRepository: {
        async exportLedgerTables() {
          staleCalls.push("export");
          return rows;
        }
      },
      ledgerBackupStorage: {
        async putLedgerBackupObject() {
          staleCalls.push("s3");
        }
      }
    })
  );
  assert.ok(staleCalls.includes("export"));
  assert.ok(staleCalls.includes("s3"));

  const blockedAfterExportCalls: string[] = [];
  let guardChecks = 0;
  await assert.rejects(
    withMutedConsole(() =>
      backupLedgerData({
        environmentName: "test",
        bucketName: "backup-bucket",
        startedAt: "2026-05-29T01:00:00.000Z",
        now: fixedNow(),
        jobRunRepository: {
          ...fakeJobRunRepository(blockedAfterExportCalls, []),
          async listStartedJobRuns(_jobNames: readonly string[], options: { startedBefore?: string; startedAfter?: string } = {}): Promise<JobRun[]> {
            blockedAfterExportCalls.push("list-started");
            guardChecks += 1;

            if (options.startedBefore) {
              return [];
            }

            return guardChecks === 1 ? [] : [jobRunRecord("late-running-job-id", "generate-portfolio-snapshots", "started")];
          }
        },
        ledgerBackupRepository: {
          async exportLedgerTables() {
            blockedAfterExportCalls.push("export");
            return rows;
          }
        },
        ledgerBackupStorage: {
          async putLedgerBackupObject() {
            blockedAfterExportCalls.push("s3");
          }
        }
      })
    ),
    new RegExp(BACKUP_BLOCKED_BY_RUNNING_JOB_CODE)
  );
  assert.ok(blockedAfterExportCalls.includes("export"));
  assert.equal(blockedAfterExportCalls.includes("s3"), false);

  const handlerCalls: string[] = [];
  const handler = createBackupLedgerDataHandler({
    getLedgerBackupConfig() {
      return { environmentName: "test", bucketName: "backup-bucket" };
    },
    async backupLedgerData(input) {
      handlerCalls.push(`${input.environmentName}:${input.bucketName}:${input.startedAt}`);
      return {
        jobRun: jobRunRecord("handler-job-run-id", BACKUP_LEDGER_JOB_NAME, "succeeded"),
        bucketName: input.bucketName,
        objectKey: "backups/test/2026/05/29/family-ledger-test-2026-05-29T01-00-00-000Z.json.gz",
        generatedAt: input.startedAt ?? "2026-05-29T01:00:00.000Z",
        totalRows: 2,
        contentSha256: "checksum"
      };
    }
  });
  await withMutedConsole(() =>
    handler({
      id: "scheduled-event-id",
      time: "2026-05-29T01:00:00.000Z"
    })
  );
  assert.deepEqual(handlerCalls, ["test:backup-bucket:2026-05-29T01:00:00.000Z"]);
}

function validateBackupFile(path: string): void {
  if (!existsSync(path)) {
    throw new Error(`Backup file does not exist: ${path}`);
  }

  const raw = readFileSync(path);
  const json = path.endsWith(".gz") ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  const payload = JSON.parse(json) as LedgerBackupPayload;

  validateLedgerBackupPayload(payload);
}

function parseBackupFile(args: string[]): string | null {
  const fileFlagIndex = args.indexOf("--file");

  if (fileFlagIndex === -1) {
    return null;
  }

  const value = args[fileFlagIndex + 1];

  if (!value) {
    throw new Error("Usage: corepack pnpm verify:backup -- --file <backup.json.gz>");
  }

  return value;
}

function sampleBackupRows(): LedgerBackupRows {
  const entries = LEDGER_BACKUP_TABLES.map((table) => [table.name, []]);
  const rows = Object.fromEntries(entries) as LedgerBackupRows;

  rows.resource_revisions = [{scope_key:"investment_groups",revision:"0"}];
  rows.investment_accounts = [{ id: "account-id", name: "Test Account" }];
  rows.job_runs = [{ id: "job-run-id", job_name: "previous-job", status: "succeeded" }];

  return rows;
}

function fixedNow(): () => Date {
  return () => new Date("2026-05-29T01:05:00.000Z");
}

function fakeJobRunRepository(calls: string[], startedRuns: JobRun[]) {
  return {
    async createJobRun(input: { jobName: string; jobStartedAt: string }): Promise<JobRun> {
      calls.push(`job:start:${input.jobName}`);
      return jobRunRecord("backup-job-run-id", input.jobName, "started", input.jobStartedAt);
    },
    async finishJobRun(
      _id: string,
      input: {
        status: "succeeded" | "failed";
        finishedAt: string;
        recordsInserted?: number;
        recordsSkipped?: number;
        errorMessage?: string | null;
      }
    ): Promise<JobRun> {
      calls.push(
        `job:finish:${input.status}:${input.recordsInserted ?? 0}:${input.recordsSkipped ?? 0}${
          input.errorMessage ? `:${input.errorMessage}` : ""
        }`
      );
      return {
        ...jobRunRecord("backup-job-run-id", BACKUP_LEDGER_JOB_NAME, input.status),
        jobFinishedAt: input.finishedAt,
        recordsInserted: input.recordsInserted ?? 0,
        recordsSkipped: input.recordsSkipped ?? 0,
        errorMessage: input.errorMessage ?? null
      };
    },
    async listStartedJobRuns(_jobNames: readonly string[], options: { startedBefore?: string; startedAfter?: string } = {}): Promise<JobRun[]> {
      calls.push("list-started");
      return startedRuns.filter((run) => {
        if (options.startedAfter && run.jobStartedAt < options.startedAfter) {
          return false;
        }

        if (options.startedBefore && run.jobStartedAt >= options.startedBefore) {
          return false;
        }

        return true;
      });
    }
  };
}

function jobRunRecord(id: string, jobName: string, status: JobRun["status"], startedAt = "2026-05-29T01:00:00.000Z"): JobRun {
  return {
    id,
    jobName,
    status,
    triggerSource: "schedule",
    triggeredByUserId: null,
    triggerRequestId: null,
    jobStartedAt: startedAt,
    jobFinishedAt: status === "started" ? null : "2026-05-29T01:05:00.000Z",
    recordsInserted: 0,
    recordsSkipped: 0,
    errorMessage: null,
    createdAt: startedAt,
    updatedAt: startedAt
  };
}

async function withMutedConsole(action: () => Promise<unknown>): Promise<void> {
  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;
  console.log = () => undefined;
  console.error = () => undefined;
  console.warn = () => undefined;

  try {
    await action();
  } finally {
    console.log = originalLog;
    console.error = originalError;
    console.warn = originalWarn;
  }
}
