# Backup And Restore

The [cash currency index](../../supabase/migrations/20261228020000_unique_cash_currency.sql) changes no backup fields or format markers. Before loading, confirm at most one cash instrument per currency across all activity states. The target index enforces this rule during restore. A successful format check alone does not verify target constraints.

## Cash movement format 20

Require [paired movements](../../supabase/migrations/20261228010000_cash_movements.sql) and exporter marker _cash_movements=paired-v1. Check bank and brokerage purpose, bank securities, all non-bank cash and settlement history, currency instruments and openings independently in each environment before enforcement. Stop on discrepancies for a separate decision. Keep writes contained until API, web, jobs and recovery tooling support this format. Older exporters omit headers and receipts.

Validate historical checksums before filling absent cash_movements and cash_movement_requests with empty arrays. Restore identities, accounts and instruments first, then headers and receipts before transactions in one deferred transaction. Preserve deleted-operation receipts. Reject incomplete groups and verify exact re-export with the disposable full-restore fixture. After new-format data use a compatible forward fix or authorized recovery.

## Observed sessions format 19

The local format requires [the session migration](../../supabase/migrations/20261227030000_market_sessions.sql) and exporter marker `_market_sessions=revisions-v1`. Restore application identities and instruments before the policy, ordered decision revisions, current pointers and dated gap revisions. Preserve original venue dates, comparison versions, partial activity dates, actor references and pending work. Reject broken revision chains, stale pointers and orphan references. Verify original checksums for older formats, then initialize all four absent tables empty. Never infer a switch or historical decision during restore.

Verify exact re-export with `corepack pnpm verify:backup-restore-db` on disposable loopback PostgreSQL. Require compatible exporters and readers before permitting any session writes. Earlier writers omit the new tables. A code-only downgrade cannot preserve new evidence. No shared schema or cutover is implied.

## Same-date NTA: format 15

Local format 15 requires migration `20261106090000_kernel_nta_same_date.sql` and exporter marker `_kernel_nta_mapping=same-date-v2`; the TEST migration and actual format-15 backup/file restore preflight passed in the [same-date repair](../releases/2026-11-06-kernel-nta-same-date-test.md); compatible automatic application delivery also passed there. It preserves `nta_mapping_version` on all anchor rows, both legacy and same-date references, and namespaced `v2:YYYY-MM-DD` observation keys. Formats 2–14 validate original checksums before normalizing absent mapping metadata to version 1; old evidence never becomes version 2 implicitly. A version-14 reader must reject format 15. Roots still restore before children. Schema rollback requires a compatible code/data plan, not a code-only revert. See [same-date repair](kernel-nta-repair.md#same-date-repair).

## Independent actual anchors: format 14

The TEST migration and actual-export file/restore preflight are verified in the [Kernel rollout](../releases/2026-11-04-kernel-independent-anchors-test.md); compatible application delivery also passed. No real scheduled format-14 cloud backup job is claimed. Format 14 requires `20261104110000_kernel_pending_actual_anchors.sql` and exporter marker `_kernel_anchor_schema=independent-actual-v1`. It preserves actual source/observed precision, explicit pending roots with null reference fields, complete appended NTA references, and exact dated NTA observations in refresh state. Restore roots before children; validate reference/root integrity and decimal strings. Formats 2–13 validate original checksums first, then initialize unknown actual metadata to null and absent observations to `{}`. No unknown old precision is invented. An old format reader must reject version 14. Migration application and rollback across incompatible application/schema versions require separately authorized operator review. No shared restore was performed for this change.

## Acquisition recovery: format 13

Format 13 adds acquisition state/attempts, source price revisions and pending snapshot dates; restore excludes active lease ownership. Its TEST delivery/file-preflight evidence is in the [2026-11-04 release](../releases/2026-11-04-market-data-recovery-test.md).


## Reliability state backup version 12

Backup format 12 adds `transaction_create_requests` and `snapshot_repair_state`. Restore retained creation requests after application identities and transactions, and restore pending repair state last so source-row triggers cannot overwrite the saved pending date/token. Older formats initialize these tables empty. Creation tombstones retain their original responses even when the source transaction no longer exists. Migration high-water mark is `20261102130000_transaction_idempotency`.

## Instrument activity backup version 11

Version 11 introduced preservation of instrument `active`. Version 10 and older supported payloads default an absent activity field to true after original checksum validation. An explicit false remains false. The additive migration `20261101100000_instrument_active.sql` was applied and verified on TEST on 2026-11-01; version-11 application deployment and real scheduled-backup acceptance remain pending. The disposable local database backup/restore fixture passed; no shared TEST restore was performed. The existing SQL exporter serializes complete instrument rows and therefore includes the new column after migration.

## Account authorization backup version 10

The prior implementation emits version 10 and requires the typed-grants-v1 exporter marker. TEST publication and one actual backup/file restore preflight passed under #121; see [delivery evidence](../releases/2026-11-01-account-visibility-validation.md). It adds scope policies, three typed grant tables, and scope audit records. Restore validates original checksums before normalization. Version 9 and older backups normalize every viewer to empty selected scope; administrators retain effective all access. Missing policies in a current-format backup and malformed/duplicate/orphan grants are rejected. Credentials and sessions remain external and excluded.

Restore accounts/users/funds before grants. app_users insertion initializes an empty policy row: restore account_access_policies with ON CONFLICT(user_id) DO UPDATE SET mode=excluded.mode,revision=excluded.revision inside the same restore transaction, before inserting grants and audit rows. Never disable authorization triggers globally to work around this. Restore does not reuse administrator-demotion defaults for legacy viewers. Live restoration, mappings, migration application, and initial grants require separate authorization.

Ledger backup is an operator-controlled safety mechanism for the small family ledger. It is not a user-facing export. The local implementation emits format version 17. Environment acceptance remains separate. TEST format 15 schema, real file preflight and application delivery are verified in the same-date release; format 14 migration, application delivery and real-export file preflight were verified on TEST; format 13 delivery and local actual-export file verification were confirmed on TEST on 2026-11-04, as defined by `LEDGER_BACKUP_VERSION` in `apps/jobs/src/services/ledgerBackupBundle.ts`. Historical TEST releases verified version 5 on 2026-10-02 and version 6 on 2026-10-04; these are release-specific observations, not statements about the latest live backup. Verify an actual backup manifest when assessing an environment. Isolated PROD runtime and automatic code publication are recorded in [current deployment](../deployment.md#current-isolated-deployments); that acceptance does not establish a scheduled format-16 PROD backup.

Version history:

- Version 9 includes stable `app_users` identities; credentials/sessions/rate counters remain external in DynamoDB. Older formats require an explicit reviewed identity JSON mapping for restore (`--identity-mapping`), even when profiles contain emails.

- Version 2 introduced snapshot headers and account rows after the 2026-09-23 snapshot cutover.
- Version 3 added spending tables.
- Version 4 introduced the redesigned spending-import schema and exact string serialization for spending amounts.
- Version 5 adds `kernel_price_anchors` and `instrument_prices.is_estimated`.
- Version 6 adds `education_reserve_funds` and `education_reserve_entries`.
- Version 8 serializes every top-level PostgreSQL numeric column in allowlisted tables as decimal text before client decoding. Its writer requires the new exporter marker; versions 2–7 retain original validation/checksum semantics.
- Version 7 adds Kernel NTA metadata and `kernel_nta_refresh_state` for pending snapshot refreshes.

Restore validation checks a backup with the rules for its original version before adding defaults for newer schema fields. Version 2 through version 4 checksums therefore remain valid. Older backups normalize to an empty `kernel_price_anchors` table and `is_estimated = false` only after their original checksums pass. Version-1 restore compatibility remains outside the supported operational scope.

## Backup Scope

The current data backup/recovery boundary is databases: relational ledger data (RDB/Postgres) and authentication storage (DDB/DynamoDB). These have separate recovery paths, not one synchronized application bundle: the scheduled relational bundle below contains only allowlisted RDB tables; DDB uses its own point-in-time recovery and the [authentication recovery procedure](auth-recovery.md). An isolated environment preserves stable SQL identities and starts with a fresh auth table and no imported sessions/rate counters. Credentials may be freshly provisioned or, under the separately authorized [live current-verifier transfer](auth-recovery.md#current-verifier-transfer-into-an-isolated-environment), selected enabled users may retain their existing passwords without restoring historical auth data. A file recovery task itself never changes credentials.

SSM parameters and S3 source-file bytes/version history are external environment dependencies, outside database backup/recovery. For the small, one-time new TEST preparation, an explicitly authorized operator may copy required trading-password parameters (including the extra-password gate) and retained CSV/PDF objects from the serving environment, then reconcile only the new environment's references. This does not add automatic secret/file backup or a general recovery engine. Source access is read-only; secrets stay in operator memory and encrypted SSM, never local backups or logs. Pin source object versions, verify destination bytes and preserve a private old-to-new version mapping before changing SQL references. Missing source bytes cannot be reconstructed from DB metadata. See the [new TEST dependency procedure](fl-test-rebuild.md#one-time-external-dependency-copy).

The scheduled backup exports only the explicit public-table allowlist used by `public.export_ledger_backup()` and `LEDGER_BACKUP_TABLES`:

- Profiles, roles, accounts, instruments, transactions, currencies, prices, FX rates, Kernel price anchors and NTA refresh state, education reserve funds and entries, snapshot headers and account rows, dashboard quote cache, monthly review notes/status, spending tables, and job audit tables.
- Supabase Auth internals, sessions, password hashes, frontend assets, SSM parameters, service keys, Kernel credentials or cookies, statement file bytes, and decrypted trading account passwords are excluded.

Version-9 manifests declare DynamoDB credentials as external and include `app_users` before dependent ledger rows. Restoring SQL does not restore passwords or sessions. Versions 1–8 retain their original Supabase dependency declaration for checksum validation; normalization requires an explicit reviewed mapping of stable UUID, normalized email and creation timestamp. Missing or duplicate identity mappings fail closed. See [authentication recovery](auth-recovery.md) and [cutover](auth-cutover.md).

## Consistency

The backup Lambda calls `public.export_ledger_backup()`. PostgreSQL evaluates the function call as one SQL statement, so every exported table is read from one statement snapshot. The RPC orders each table by its stable key before returning JSON.

The Lambda checks for active batch jobs before export and again before S3 write. It blocks recent `started` runs for known market-data and snapshot jobs and ignores stale rows older than one hour while logging them for investigation.

## Exact Numeric Values

Version 4 serializes spending amounts as strings. Version 5 also serializes Kernel anchor prices and proxy values as strings. Version 7 adds NTA metadata and pending Kernel snapshot refresh state. The compatibility `proxy_close` value is interpreted using `proxy_value_type`: published NTA for `nta`, historical open for `open`. Older backups restore absent metadata as `open`; restore actual anchor roots before derived references. These values must stay strings throughout verification and restore so JavaScript cannot truncate PostgreSQL `numeric` precision. Existing numeric values from older tables retain their established backup representation, including JSON numbers for several investment fields. Formats through version 7 are not uniformly lossless: ordinary JavaScript numeric parsing may change high-significance decimals before checksums are generated. Converting an already-parsed number to a string cannot recover lost precision. The exact-decimal exporter and compatible version-10 jobs are verified on TEST under #121. Other environments still require separately authorized schema application and delivery; historical precision cannot be repaired by this change. See G1 in the [remediation plan](../plans/2026-10-30-rules-review-and-remediation.md#g1--lossless-backup-serialization-open-p1); no affected live backup has been established by this review.

## Storage

Backups are written as gzipped JSON:

```text
backups/{env}/YYYY/MM/DD/family-ledger-{env}-{timestamp}.json.gz
```

The backup bucket uses SSE-S3 (`AES256`), blocks public access, enables versioning, expires current and noncurrent backup versions after 30 days, and removes expired delete markers.

Lambda IAM is limited to `s3:PutObject` for `backups/{env}/*`. Local operators who run manual backup or restore checks need their own AWS permissions for the relevant S3 object operations and CloudFormation stack output lookup.

## Checksums

Backup JSON uses stable serialization:

- Tables appear in allowlist order.
- Rows appear in database RPC order.
- Object keys are sorted before hashing and file serialization.
- SHA-256 protects every table, the combined payload, and the S3 content-checksum metadata.

Use:

```powershell
corepack pnpm verify:backup -- --file <backup.json.gz>
```

The verifier validates the manifest version, original table list, row counts, per-table checksums, payload checksum, migration high-water mark, and version-specific numeric representations before any normalization.

## Restore Dry Run

Before any real restore, run:

```powershell
corepack pnpm restore:backup:dry-run -- --file <backup.json.gz>
```

The dry run validates a file and can produce normalized output; it does not connect to or load a destination database or prove a successful restore. It validates checksums, table presence, duplicate primary keys, internal foreign-key relationships, restore order, and complete application identity coverage. Legacy backups require `--identity-mapping <reviewed-identities.json>` containing an array of `{id,email,created_at}` objects; original checksums are verified before mappings are applied. Missing identities fail closed. Kernel anchors restore after instruments and before prices.

## Restore Procedure

For an empty isolated rehearsal database, retain the original backup unchanged. Record source format and target schema/code revisions before loading. `migrationHighWaterMark` is a code-defined format compatibility floor, not a complete source migration attestation; deployment approval uses the full manifest. Never replay migrations against a populated live database.

For an empty target, an independently reviewed final schema artifact generated from the complete migration manifest in disposable local PostgreSQL can avoid replaying historical destructive/data operations remotely. Record the source manifest and actual schema artifact hash; do not represent this as executing each migration file on the target. Rehearse that exact artifact and backup before applying them.

1. Apply all Supabase migrations through at least the manifest's `migrationHighWaterMark`. Version 5 introduced `20261002090000_add_kernel_price_estimation.sql`; version 6 requires the education schema, and version 7 requires the Kernel NTA schema and target-configuration compatibility migration through `20261007130000_kernel_nta_target_configuration.sql`. Historical proxy-session alignment alone does not establish current-schema readiness.
2. Restore version-9 `app_users` first; for older backups supply an explicit reviewed identity mapping covering every profile, role and audit reference. Reprovision credentials separately; never restore old sessions/passwords.
3. Run `verify:backup` and `restore:backup:dry-run` against the untouched backup file.
4. Generate normalized rows with `restore:backup:dry-run -- --file <backup.json.gz> --output-tables <normalized-file.json>` and load them in the reported dependency order in one transaction with required deferred/self-reference checks. Explicitly resolve schema-created singleton/seed rows and Auth mappings first; abort on unexpected conflicts rather than skipping rows. Restore snapshot headers and account rows; never insert into the derived `portfolio_snapshots` view.

   Initialize control rows excluded from the backup, including `ledger_write_state`, from reviewed migration defaults and validate the revision reader and local advancement/rollback behavior. Preserve a serialized JSON `null` in a non-null `jsonb` field as `'null'::jsonb`: generic record population otherwise converts it to SQL NULL. Reject missing required fields rather than using this conversion to invent values; retain all constraints and compare the resulting exported rows exactly.
5. Preserve or remap retained statement S3 object versions separately. Database backups contain metadata, not PDF or CSV bytes.
6. Recreate or reset SSM trading-password parameters separately; backups do not contain decrypted values.
7. Compare row identities/counts and exact financial values against a trustworthy source, verify foreign keys/roles, linked cash legs, snapshot structure, pending Kernel state, and expected holdings/valuation. A legacy numeric-only backup cannot prove source precision that was already lost. Run applicable focused checks and typecheck/build when validating changed restore code; these checks alone do not compare restored data. Preserve rehearsal evidence separately from a file dry-run.

The test environment contains real family data. Rehearse restores only in an isolated database. Applying migrations or restoring data to test or production requires a separate authorized deployment operation.

## Spending Compatibility

Pre-version-4 backups are validated as originally saved. They restore only when legacy spending tables are empty; nonempty legacy records fail explicitly instead of being silently converted or discarded. Version-4 through version-7 spending rows use the redesigned schema, including nullable `statement_id` for manual rows and exact string amounts.

CSV and PDF metadata includes exact retained S3 versions. Pending upload versions expire after seven days and are not permanent backup sources. Retained source copies survive undo and unlink, but the source bytes remain outside the ledger bundle.

## Recovery evidence and operator cadence

Single-statement consistency, checksums, original numeric fidelity, and successful restoration are separate guarantees. Earlier cutover rehearsals establish only their recorded schema/format scope; current-format synthetic version-9 recovery is now verified locally as described below; external/live-environment dependencies remain outside that evidence. Reuse compatible evidence before scheduling a new exercise. No live backup was inspected by this documentation work.

Check backup status before authorized destructive repairs. Investigate when there has been no successful backup in 48 hours. Rehearse recovery at least quarterly and after format changes, using isolated targets and protected source files. This operator policy adds no automation or recovery-time guarantee and does not change 30-day retention. Real-backup access and live migration/restore operations require their applicable explicit scope.

## Format 8 verification

Run `corepack pnpm verify:backup` and `corepack pnpm verify:backup-precision-db`. The latter creates an isolated loopback PostgreSQL cluster, applies the new exporter migration to a synthetic predecessor fixture, parses real RPC JSON, and restores numeric values for exact equality. It checks maximum-significance values, negative/zero/null values, row order and service-only execution. It does not establish a full current-ledger restore rehearsal (G3). Format 8 rejects numeric JSON financial fields and legacy aggregate snapshot table shapes; a new writer with an old exporter fails closed, including empty backups. Preserve the migration approval gate before any later TEST release.

## Current-format isolated recovery evidence (2026-10-31)

Run `corepack pnpm verify:backup-restore-db` on Windows with PostgreSQL 17 installed under Program Files. The script creates its own loopback cluster without project credentials, replays all 44 current migrations (including the unapplied local G1 migration), and clones that schema into a second database before inserting source fixtures. It does not apply SQL to TEST or production.

The real exporter produces a version-9 gzip bundle; the actual restore dry-run CLI validates and normalizes it, and the shared restore-order constant drives transactional loading into the second database. All 22 allowlisted tables contain synthetic records, including trading cash links, snapshot header/account rows, exact numeric extremes, spending/document-version metadata, education, actual/derived Kernel anchors, pending Kernel refresh state, profiles/roles, quotes, monthly notes and job/provider audit records. Re-export comparison checks every value and identity in every table. Independent checks verify expected cash/quantity/snapshot totals and RPC access restrictions. Corrupted checksums, missing application identities and late load failures are rejected; failed loads leave no partial ledger rows. Schema-created singleton and seed rows are explicitly cleared only in the disposable target before loading.

Evidence reconciliation: the September snapshot-cutover archive rehearsal covered its historical schema; versions 3–6 release records primarily establish checksum/file dry-run validation; G1 proved the numeric wrapper with a synthetic predecessor. This test adds the current full-schema/full-table bundle restore path. Independent review found empty-table coverage and an unrealistic pending-state reference; both were corrected and the full check rerun successfully.

This is a synthetic local recovery rehearsal, not recovery of the live environment. Synthetic retained object key/version metadata is preserved, but real S3 byte availability, live Auth UUID remapping/provider setup, SSM password recovery and operational recovery time were not tested. Those external prerequisites still require an authorized operator check before a real restore. No fixture contains real financial data, credentials, or personal statements. Historical numeric precision already lost remains unrecoverable.

## Acquisition recovery format 13 (local)

Format 13 adds acquisition logical state/attempts, source-price revision audit, and pending snapshot dates. Durable unresolved/cooldown/intervention state must survive restore; active leases are reset so a missing worker cannot hold work indefinitely. Legacy snapshot headers normalize `is_available=true`, preserving the original evidence without certifying the new stricter weekday policy. Source-price decimal provenance remains text in revision JSON. Rehearse all migrations and exact current-format re-export in a disposable cluster before separately authorized TEST operations. See [the recovery contract](../specs/market-data-and-snapshot-recovery.md).

## Kernel Foundation reference format 18

Require `20261226090000_kernel_foundation.sql` and exporter marker `_kernel_foundation=dated-v1` before deploying the new backup writer. Format 18 preserves the cutover, target identity, pending reference work and exact calculation evidence. Validate original checksums before normalizing older refresh states to no Foundation reference. Restore prices before refresh state to avoid replaying source triggers against an active mapping. Check exact re-export including historical estimates, revisions and dirty intervals before enabling writers. Local verification uses `corepack pnpm verify:backup-restore-db`.

## Fund calendars: format 17

Require [the fund conversion](../../supabase/migrations/20261223090000_fund_calendars.sql) and compatible writers before enabling new exports. Full instrument rows must include the nullable underlying exchange and a valid smallint lag. Reject legacy types in new bundles. Validate immutable originals before normalizing old PIE rows to mutual funds with no underlying exchange and zero lag. Preserve older mutual fund IDs, decimal strings, anchors and memberships. Retain a private pre-change ID manifest and exact backup. On failure roll back the transaction. After commit contain writers and reconcile newer activity before a separately reviewed restore or targeted reversal. Never reverse all mutual funds.

## Investment groups: format 16

Format 16 requires migration 20261106120000_investment_groups.sql and exporter marker __investment_groups_encoding=purpose-revisions-v1. It includes groups, mutually exclusive non-cash memberships and exactly the investment_groups resource revision as a decimal string. Original checksums are validated before formats 2–15 normalize to empty classification and revision zero. Restore users/instruments and groups before memberships; upsert resource_revisions on scope_key after classification activity. The [TEST schema-first application](../releases/2026-11-06-investment-groups-test-schema.md), registration and [compatible API/web/jobs delivery](../releases/2026-11-06-investment-groups-test-delivery.md) are verified. Local actual-export/file preflight and isolated restore passed; a real scheduled format-16 cloud backup run is not claimed. Inspect its manifest when accepting scheduled backup coverage.

Before reopening a live restored system, the separately authorized operator procedure must invalidate all pre-restore authentication sessions and force editors to reload configuration. Restored numeric revisions may repeat; a pre-restore editor must never remain valid. The isolated restore fixture proves payload consistency, not live session invalidation.
