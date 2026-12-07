# Deployment

## Isolated feature lineage

On `codex/fl-test-rebuild`, the [new TEST runbook](operations/fl-test-rebuild.md#application-preparation-and-execution-checklist) owns the rebuild route. The authorized R4 operational scope is complete as of 2026-12-07 (Pacific/Auckland): the restored database is bound, runtime is enabled, fresh authentication is initialized, and schedules were held during R4; all five are now enabled, with the first backup passed and four first runs pending as recorded in the plan. The user reported successful manual login and acceptance of the main pages on 2026-12-07; see the [scoped acceptance record](releases/2026-12-07-fl-test-user-acceptance.md). The separately authorized one-time trading-password and retained-file copy is complete: 12 SSM parameters, seven S3 versions and two CSV reference updates passed acceptance; current password verifiers for the two enabled users are also transferred, without source sessions or rate counters. Existing TEST, GitHub, domains and Git refs remain unchanged; no commit/push or normal release registration occurred. Historical legacy commands remain fail-closed in this lineage.

## Launch and database lifecycle

The project has not formally launched. The current database connected to the `test` branch / TEST environment contains real family records. Formal launch will promote this existing TEST database directly to PROD and create a separate new TEST database. This direction does not authorize the cutover now; promotion, provisioning, configuration changes and any data operations require their separately approved operator procedure. Continue using isolated local fixtures for acceptance until then.

The selected [PROD dependency handoff](specs/2026-12-04-aws-project-environment-isolation-design.md#prod-database-and-external-dependency-handoff) and [R8 checklist](plans/2026-12-04-aws-project-environment-isolation.md#r8-prod-dependency-migration-and-handover) retain that original RDB, provision new `fl-prod` AWS resources, transfer enabled users' current verifiers without source sessions/rate counters, create `/fl/prod/` secrets and copy retained files with verified version mappings. Final source capture and original-RDB reference updates require old-writer/file-route containment; new TEST data is never a PROD source. The selected [independent creation preparation](operations/fl-test-rebuild.md#independent-prod-creation-preparation) splits this into R8a generated-domain, database-unbound resources with runtime/schedules off, followed by separately authorized R8b binding/dependency/traffic handover. R7 may integrate the complete baseline into `main` before R6 ref takeover; CI validation does not provision PROD. New TEST's five schedules keep running and pending first runs do not block preparation. The explicit `deploy:fl-prod-prepare` operator entry is implemented for disconnected preparation only; PROD bound/runtime/release paths remain rejected. Local implementation and fixtures do not establish live creation, IAM qualification or data readiness. Local main integration is recorded in the [source receipt](releases/2026-12-07-prod-preparation-main-integration.md); main-only push/CI acceptance is tracked under issue #149. No cloud or data-operation authority is granted.

## Automatic TEST delivery

Routine `test` pushes are validated and deployed by GitHub Actions. See [TEST automatic deployment](test-auto-deployment.md) for OIDC bootstrap, full-manifest migration approvals, code-only change sets, independent changes, failure recovery and deployment verification. Do not duplicate a running workflow with a local deployment. Historical release evidence and one-time procedures are maintained in [historical TEST releases](releases/test-release-history.md); they do not bypass the automatic release gates. Production remains operator-run.

## Frontend

- Build `apps/web` as a static Vite app.
- Write public runtime configuration containing only `apiBaseUrl` to `apps/web/dist/config.json` during `deploy:web:<env>`. Browser authentication uses the API; Supabase configuration stays server-side.
- Host static files from a private S3 bucket behind CloudFront.
- Configure SPA routing fallback to `index.html`.
- Use CloudFront for TLS, caching, custom domains, and HTTPS redirects.

## API

- Deploy `apps/api` as Lambda functions behind API Gateway.
- Keep handlers thin and route to services.
- Configure server-side secrets outside Git.
- Use API Gateway Regional custom domains for HTTPS API endpoints.
- Expose `x-account-scope` in API Gateway CORS and the local adapter so browser clients can invalidate private views after authorization revisions. TEST infrastructure application and deployed-browser verification passed under #121; other environments require separately authorized infrastructure application before release.
- The API Lambda may asynchronously invoke the FX and price job Lambdas for admin-triggered data maintenance retrieval of market data.

## Authentication infrastructure

The API owns an environment-specific on-demand DynamoDB authentication table with encryption, point-in-time recovery, TTL cleanup and retention on deletion/replacement. Only the API execution role can access authentication items; jobs use the existing separate role. Password/session expiry is checked in code rather than relying on TTL deletion. Login, password change and administrator reset routes have API Gateway limits of 5 requests/second and burst 10, in addition to application rate budgets.

This migration adds resources, IAM and runtime settings and requires separately authorized independent infrastructure verification and registration; it cannot pass the code-only automatic deployment gate. No signing-key SSM parameter is needed. Follow the [authentication cutover](operations/auth-cutover.md) and [recovery](operations/auth-recovery.md) runbooks.

## Jobs

- Deploy `apps/jobs` handlers as Lambda functions.
- Trigger scheduled jobs with EventBridge Scheduler.
- Current handlers include price updates, FX updates, portfolio snapshots, and ledger backups.
- Rebuild stacks default to `EnableScheduledJobs=false` and `EnableRuntime=false`. Database binding, runtime activation and scheduled activation are separate operator gates; preserve all schedule expressions, timezones, retry settings and event context below.

## Domains

```text
test web: https://test-fund.kidrawer.com
test API: https://test-fund-api.kidrawer.com
prod web: https://fund.kidrawer.com
prod API: https://fund-api.kidrawer.com
```

Route 53 hosts DNS for `kidrawer.com`. The CloudFront certificate stack must be deployed in `us-east-1`; the main application stack is deployed in the app region and creates the Regional API certificate there.

## Infrastructure Commands

Validate and build:

```bash
corepack pnpm sam:validate
corepack pnpm sam:build
```

Operator-only TEST bootstrap/recovery sequence (requires separate authorization; routine pushes use automatic delivery and must not substitute these commands for blocked/failed automation):

```bash
corepack pnpm deploy:certs:test
corepack pnpm deploy:change-set:test
corepack pnpm deploy:infra:test
corepack pnpm deploy:web:test
```

Production uses the same sequence with the `:prod` suffix after creating a local `infra/aws/parameters.prod.json` from `parameters.prod.example.json`.

## Scheduled Jobs

This section documents configured default schedules and retry policy; production remains operator-run and has not been verified by this document.

Scheduled jobs use EventBridge Scheduler, not EventBridge Rules, so cron expressions are evaluated in the configured timezone instead of being hand-converted to UTC. The default timezone is `Asia/Shanghai`. Shared instant/calendar/business-date conventions are maintained in the [time policy](time-policy.md).

Configure the FX update Lambda handler exported as `updateFxRates` from `apps/jobs` with:

```text
ScheduleExpressionTimezone: Asia/Shanghai
ScheduleExpression: cron(5 6 ? * TUE-SAT *)
FlexibleTimeWindow: OFF
```

Configure the price update Lambda handler exported as `updatePrices` with:

```text
ScheduleExpressionTimezone: Asia/Shanghai
ScheduleExpression: cron(10 6 ? * TUE-SAT *)
FlexibleTimeWindow: OFF
```

Configure the portfolio snapshot Lambda handler exported as `generatePortfolioSnapshots` after the FX and price jobs have normally completed:

```text
ScheduleExpressionTimezone: Asia/Shanghai
ScheduleExpression: cron(30 6 * * ? *)
FlexibleTimeWindow: OFF
```

Configure the ledger backup Lambda handler exported as `backupLedgerData` after the batch jobs have normally completed:

```text
ScheduleExpressionTimezone: Asia/Shanghai
ScheduleExpression: cron(0 7 * * ? *)
FlexibleTimeWindow: OFF
```

These defaults run shortly after the app's `06:00 Asia/Shanghai` business-day cutoff and before China/Hong Kong markets open. Price/FX ingestion retains its Tuesday-Saturday Beijing post-US-close cadence. The local reliability change prepares daily snapshot maintenance, including weekends and month ends, using the latest available stored close or unit price. Applying this schedule change is separately authorized operator work. Duplicate provider dates on holidays are handled by idempotent inserts/skips.

The main cadence prioritizes US/global market data. Non-listed FundRock funds share one daily-at-most NAV file; publication may be absent or report a prior valuation date. Observations include approximately 18:00-19:00 Pacific/Auckland without a guaranteed deadline; [earlier clarification](releases/2026-11-06-kernel-nta-same-date-test.md#subsequent-publication-clarification) records 18:00. The local template now prepares a daily 20:00 Auckland `fundrock`-scope check using the existing price Lambda and gives the main batch `standard` scope. Missing scope preserves manual/legacy `all` behavior. Other FX/price/snapshot/backup times remain unchanged. New bucket/IAM/environment/schedule settings require independent application and registration before code-only delivery; [current evidence](releases/2026-11-27-fundrock-nav-and-source-archive.md) makes no live-activation claim.

Each Scheduler target must pass the Scheduler context payload into Lambda, including `<aws.scheduler.scheduled-time>` as `time` and `<aws.scheduler.execution-id>` as `id`. The snapshot job derives the completed snapshot date from the scheduled time so retries and delayed starts do not drift across the cutoff. For the default `06:30 Asia/Shanghai` daily run, this writes the just-finished business date, for example the `2026-06-16 06:30 Asia/Shanghai` run writes snapshot date `2026-06-15`.

Recommended Scheduler target settings:

- Maximum retry attempts: `2`
- Maximum event age: `1 hour`
- Dead-letter queue: optional before production, recommended before relying on unattended operation

The Lambda handler must throw on failed ingestion so Scheduler can retry. Duplicate retries are handled by database uniqueness constraints and repository insert-if-not-exists behavior. Each attempt creates a `job_runs` row and provider-level `data_provider_runs` row; successful duplicate attempts should record skipped rows instead of duplicate market-data records.

The price job uses the source registry for Yahoo Finance, Eastmoney, FundRock, and Kernel; Frankfurter remains the FX source. Yahoo/Eastmoney use public endpoints and FundRock its public Foundation Series page, without a provider key. Yahoo uses raw closes, exchange-local dates, and confirmation cutoffs; Kernel uses published USF NTA without market-session cutoffs. FundRock snapshots use eligible as-of published NAVs and preserve actual dates. Raw FundRock responses use a private unversioned SSE-S3 archive, mandatory before persistence, with rolling 90-day body/observation expiration. Only the jobs role receives source-scoped read/write permissions, with `MARKET_DATA_SOURCE_ARCHIVE_BUCKET_NAME`/`ENVIRONMENT_NAME` supplied to the price Lambda. See [source evidence operations](operations/market-data-source-archive.md); these resource/configuration changes are prepared locally, not independently applied yet.

The Kernel estimator requires no provider secret. Actual Kernel dates map to following-date USF published NTA through shared weekday helpers. The first actual anchor enables updates; later refreshes preserve disabled state. Keep the global schedules unchanged; delayed announcements are read on the next refresh. Apply the Kernel NTA schema, deploy API/jobs/web, and repair all test history using [the NTA cutover procedure](operations/kernel-nta-repair.md). Production is excluded. No Kernel credentials, cookies or authenticated responses are stored. The NZX website JSON endpoint is publicly accessible but has no confirmed external stability commitment or data-use licence.

The web Data Maintenance page can manually trigger the FX and price jobs. CloudFormation wires the job function names into the API Lambda through `UPDATE_FX_RATES_FUNCTION_NAME` and `UPDATE_PRICES_FUNCTION_NAME`, and grants `lambda:InvokeFunction` only for those two job functions. Manual invocations pass trigger metadata into the job payload and return before ingestion completes; completion status is read from `job_runs` and `data_provider_runs`.

Because only the test environment exists and production has not started, the data maintenance API surface was renamed directly without a production compatibility window. Deploy API and web together in the same test rollout so the test frontend does not temporarily call removed legacy endpoints.

The snapshot handler uses `event.detail.snapshotDate` when present for manual backfills; otherwise it derives the most recently completed snapshot date from the `06:00 Asia/Shanghai` business-day cutoff. Retries are idempotent through the stored `portfolio_snapshot_headers(snapshot_date)` and `portfolio_account_snapshots(snapshot_date, account_id)` uniqueness constraints. `portfolio_snapshots` is a read-only aggregate view.

The ledger backup handler writes a gzipped JSON object to the private backup S3 bucket under:

```text
backups/{env}/YYYY/MM/DD/family-ledger-{env}-{timestamp}.json.gz
```

Backup objects use SSE-S3 encryption, public access is blocked, bucket versioning is enabled, and lifecycle rules expire current and noncurrent backup objects plus expired delete markers after 30 days. The backup manifest records table row counts, deterministic SHA-256 checksums, the backup version, the environment, the database RPC snapshot semantics, external Auth dependencies, and `secretsExcluded=true`. The export includes public app tables only and deliberately excludes Supabase Auth internals, frontend assets, SSM parameters, service keys, and decrypted trading account passwords.

Before exporting, and again before writing the S3 object, the backup job checks for unfinished recent `started` runs from `ingest-frankfurter-fx-rates`, `update-prices`, and `generate-portfolio-snapshots`. If any are still running within the one-hour freshness window, it marks the backup job failed with `BACKUP_BLOCKED_BY_RUNNING_JOB` and throws so EventBridge Scheduler can retry. Older stale `started` rows are logged and ignored so a crashed Lambda does not block backups forever.

Manual backup and verification commands:

```powershell
corepack pnpm backup:ledger:test
corepack pnpm verify:backup -- --file <downloaded-backup.json.gz>
corepack pnpm restore:backup:dry-run -- --file <downloaded-backup.json.gz>
```

Restore is intentionally operator-run in V1. Restore current-format app_users identities before dependent records and account scope/grants after their owning resources. Legacy identity mappings and viewer-scope normalization follow [`operations/backup-restore.md`](operations/backup-restore.md); auth credentials are provisioned independently.

Historical price repair is dry-run by default:

```powershell
corepack pnpm repair:market-close-history -- --env test
```

After reviewing the suspect rows, apply the repair with:

```powershell
corepack pnpm repair:market-close-history -- --env test --apply
```

The repair writes a local JSON backup under `tmp/market-close-repair/`, deletes only unconfirmed same-day close rows, and then recalculates affected snapshots using the remaining confirmed prices. If recalculation is interrupted after deletion, rerun `corepack pnpm verify:snapshot-audit` and `corepack pnpm fix:snapshot-audit` to complete snapshot reconciliation. Production apply requires an explicit project reference confirmation:

```powershell
corepack pnpm repair:market-close-history -- --env prod --apply --confirm-prod-repair <supabase-project-ref>
```

Structured CloudWatch logs should include:

```text
jobName
eventId
eventTime
status
jobRunId
recordsInserted
recordsSkipped
errorMessage
```

Do not log decrypted SSM parameter values, Supabase service keys, JWT secrets, database passwords, or raw provider responses that may include sensitive metadata.

## Secrets

Use AWS Secrets Manager or SSM Parameter Store for production secrets such as Supabase service keys and database passwords. Do not hard-code account IDs, ARNs, credentials, or secret values.

Feature `.env.test` and `.env.prod` are deliberately unbound and contain no database project/connection or Vite API fallback. Independently verified protected target metadata and a real late handoff are required before connection. Public browser configuration remains exactly `{ apiBaseUrl }`, selected from validated new-stack outputs by `publishNewWeb`; a production browser build fails closed if runtime configuration is missing and never falls back to an inherited Vite API URL. Local development retains its Vite fallback.

New runtime reservations are:

```text
SUPABASE_SECRET_KEY_SSM_PARAM=/fl/test/secrets/supabase/service-key
SUPABASE_URL_PARAM=/fl/test/secrets/supabase/url
SUPABASE_DB_PASSWORD_SSM_PARAM=/fl/test/secrets/supabase/database-password
TRADING_PASSWORD_GATE_SSM_PARAM=/fl/test/secrets/trading/gate-verifier
TRADING_PASSWORD_SSM_PREFIX=/fl/test/secrets/trading/accounts/
```

These paths do not authorize creating credentials during unbound preparation. PROD uses the separate `/fl/prod/` root only under its future operator procedure; no PROD database project is guessed. Runtime-created new trading parameters carry Project/Environment/Component/Deployment tags. Original service parameters remain untouched. Legacy gate/backfill command examples below belong only to the still-serving legacy lineage and must not be run from the feature checkout.

The extra-password gate parameter is an SSM SecureString. It starts as `empty`; after an admin sets the extra password from Settings, the API stores a salted scrypt verifier for that password. Prefer initializing it through the Settings UI. If it must be initialized manually, generate an equivalent verifier with the API code or a one-off trusted script and store it as SecureString:

```powershell
aws ssm put-parameter --name /family-ledger/test_trading_password_gate --type SecureString --value "<scrypt-verifier>" --overwrite
```

Do not store the extra password itself in SSM, env files, source files, issue comments, or logs. Existing accounts can receive placeholder trading-password parameters with:

```powershell
corepack pnpm backfill:account-trading-passwords -- --apply
```

Frontend API endpoint mirrors:

```text
.env.test: VITE_API_BASE_URL=https://test-fund-api.kidrawer.com
.env.prod: VITE_API_BASE_URL=https://fund-api.kidrawer.com
.env.local: VITE_API_BASE_URL=http://localhost:3000
```

For deployment, `VITE_API_BASE_URL` is validated against `ApiDomainName` when present. The generated `/config.json` value is derived from `ApiDomainName`, so the infrastructure parameter remains the deployed API domain source of truth.

Supabase database connection metadata may be stored directly because it is not secret:

```text
SUPABASE_DB_HOST=aws-1-ap-southeast-2.pooler.supabase.com
SUPABASE_DB_NAME=postgres
SUPABASE_DB_USER=postgres.syotdngdmbbiuvsadtil
SUPABASE_DB_TRANSACTION_PORT=6543
SUPABASE_DB_SESSION_PORT=5432
```

For Lambda/serverless app traffic, use the transaction pooler port. For migrations or tools that need a longer session, use the session pooler port.

## Environment Requirements

Frontend build:

- `VITE_API_BASE_URL` for local fallback only

Frontend deploy/runtime config generation:

- `ApiDomainName`

API Lambda additionally requires `AUTH_TABLE_NAME` from the stack output; jobs have no auth-table access.

API Lambda and jobs Lambda:

- `SUPABASE_URL` or `SUPABASE_URL_PARAM`
- `SUPABASE_SECRET_KEY_SSM_PARAM` or `SUPABASE_SERVICE_ROLE_KEY_PARAM`
- `AWS_REGION`

Local/test DB tooling may also use:

- `SUPABASE_DB_PASSWORD_SSM_PARAM`
- `SUPABASE_DB_HOST`
- `SUPABASE_DB_NAME`
- `SUPABASE_DB_USER`
- `SUPABASE_DB_TRANSACTION_PORT`
- `SUPABASE_DB_SESSION_PORT`

The Lambda IAM role needs `ssm:GetParameter` permission for the required SSM parameter paths and KMS decrypt permission if a customer-managed KMS key is used. SecureString parameters must be read with decryption enabled.

For local browser testing setup, including root `.env.local` loading, the checked-in Lambda HTTP adapter, test user roles, and troubleshooting, see [`docs/local-testing.md`](local-testing.md).

Backend deployment/runtime code should:

1. Read the `*_SSM_PARAM` environment variable.
2. Call SSM `GetParameter` with decryption enabled.
3. Use decrypted infrastructure/service credentials only in backend runtime memory.
4. Never expose infrastructure/service credentials to clients, logs, bundles, or Git. Account trading-password reveal follows the narrowly scoped Auth exception.

For local backend checks, resolve secrets inside the backend process and report only safe success/failure metadata. Do not print decrypted parameter values, verifiers, tokens, or secret-bearing connection strings to terminal/tool output. The gated application-secret exception follows [Auth](auth.md#secret-boundaries).

## CI/CD

Historical atomic-snapshot and transaction-price-link migrations are prerequisites of their original releases, not instructions to replay SQL. Current releases use complete-manifest migration verification and operator registration under the [TEST contract](test-auto-deployment.md). Applying migrations and rebuilding history remain independently authorized operations.

GitHub Actions validates pushes to `test`/`main` and pull requests. Authorized `test` pushes also run the configured automatic TEST deployment under the [TEST release contract](test-auto-deployment.md). Historical commissioning and release checks are recorded in [historical TEST releases](releases/test-release-history.md#automatic-test-delivery-commissioning-2026-10-26).

Existing snapshot reliability migrations/configuration and code were delivered under [the 2026-11-02 evidence](releases/2026-11-02-ledger-processing-test.md); that record also captures the historical executor hold. Verify present executor concurrency and later runs before treating activation/repair as complete. New acquisition/availability migrations and delivery remain pending. Snapshot maintenance uses revision-checked publication, up to 30 dates per bounded run, and durable price/FX invalidation tokens. Running/failed/stale latest input jobs defer maintenance and produce a failed job record. Routine missing-date work starts from the latest existing snapshot; initial historical missing-date catch-up requires an explicitly authorized `detail.catchupFrom`. New source changes can still queue historical repairs. Do not run catch-up against TEST merely to verify local code.

An explicitly requested historical `catchupFrom` is persisted in the repair watermark before readiness checks or work selection. Subsequent ordinary invocations resume it across batch limits, process failures, and upstream deferral without requiring the operator to repeat the date. The maintenance deadline starts before job/readiness work, and publication checks the remaining budget.

## Acquisition recovery rollout (not performed)

The [approved implementation plan](plans/2026-11-04-market-data-and-snapshot-recovery.md) prepares two additive migrations and backup format 13. Do not replay the existing reliability migrations. Before applying or delivering, audit affected historical prices/snapshot availability read-only, confirm the target and executor hold state, and obtain separate authorization for migrations, reclassification/repair, independent configuration, and push/deployment. No historical rewrite is bundled with code deployment. Scheduler target retries concern delivery; inspect Lambda asynchronous retry behavior independently before asserting handler recovery. Runtime cooldowns, supported history, source errors, and pending dates are tracked durably; unsupported history requires intervention.
