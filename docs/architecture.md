# Architecture

## Account visibility boundary

Account-scope implementation uses Node AsyncLocalStorage to carry mandatory request access from the HTTP router and role authorization into repositories. Missing scope inside HTTP fails closed; trusted batch/fixture calls outside HTTP remain full-ledger. Typed grants in Postgres preserve ledger, spending, and education models. Authorization precedes financial calculations and SQL pagination; history caches include effective scope and revision. Background snapshots remain full-ledger and authorized reads aggregate account rows with saved FX. See [design](specs/2026-10-31-account-visibility-design.md), [implementation plan](plans/2026-11-01-account-visibility.md) and [TEST schema, delivery and scoped acceptance evidence](releases/2026-11-01-account-visibility-validation.md). The later isolated PROD rollout is recorded in [current deployment](deployment.md#current-isolated-deployments); that dated TEST evidence does not establish new feature-specific PROD browser acceptance.

Account purpose is a current attribute, with exactly one purpose per account. Investment dashboard services filter accounts and transactions before valuation and historical aggregation. Account listings exclude legacy education; holdings and monthly investment reports use investment accounts. Explicit legacy history remains read-only; API scope details are maintained in [API](api.md#account-purposes-and-overview-api).

Snapshot persistence consists of headers (identity, date, historical FX and metadata) and account rows. The `portfolio_snapshots` relation is an invoker-security all-account view. Snapshot generation and repairs keep the same atomic writer RPC; the staged rollout and verified cutover are recorded in [TEST release history](releases/test-release-history.md#test-cutover-completed--2026-09-23). The [local movement implementation](operations/backup-restore.md#cash-movement-format-20) uses format 20. Earlier code emitted backup format 16 (investment classification and purpose revisions; TEST schema and compatible jobs delivery verified, scheduled cloud backup acceptance separate), extending version 15 (same-date NTA metadata; TEST migration, data repair and automatic application delivery verified in the [same-date release](releases/2026-11-06-kernel-nta-same-date-test.md)), extending version 14 (independent Kernel anchor migration and application delivery verified on TEST). Its scope includes Kernel anchors, estimated-price/NTA metadata, education reserves, pending Kernel snapshot refresh state, acquisition recovery state, source-price revisions, and pending snapshot dates. The recovery migrations through `20261104100000_snapshot_availability.sql` are applied on TEST; the independent-anchor migration was independently applied and verified in the [Kernel rollout](releases/2026-11-04-kernel-independent-anchors-test.md). Format-13 application delivery and real backup acceptance are tracked separately in [rollout evidence](releases/2026-11-04-market-data-recovery-test.md). Version-specific validation precedes normalization of older supported backups; see [backup and restore](operations/backup-restore.md) for compatibility limits. Version-1 restore compatibility is outside operational scope. Isolated PROD runtime and automatic code publication are recorded in [current deployment](deployment.md#current-isolated-deployments); that acceptance does not establish a scheduled format-16 PROD backup.

`金财屋` / `Family Ledger` uses a serverless architecture:

```text
CloudFront + private S3 static assets
  -> API Gateway
  -> Lambda API
  -> Supabase Postgres

EventBridge Scheduler
  -> Lambda scheduled jobs
  -> Supabase Postgres
```

## Components

- `apps/web`: React + TypeScript + Vite frontend hosted as private S3 static assets behind CloudFront for HTTPS and custom domains.
- `apps/api`: Lambda API behind API Gateway.
- `apps/jobs`: EventBridge-triggered Lambda jobs.
- `packages/shared`: shared TypeScript types and constants.
- `supabase/migrations`: Supabase schema migrations.
- `supabase/seed`: seed data.
- `infra/aws`: AWS infrastructure.

## Code organization

- `apps/web` owns UI, routing, forms, formatting, basic client validation, API calls, and Auth token acquisition. Keep API calls in client/service modules and components focused. It must not hold server secrets, write investment tables directly, or be authoritative for investment/tax calculations or permissions.
- `apps/api` verifies tokens, loads users/roles, authorizes requests, validates input, applies business rules, and returns stable DTOs. Keep HTTP parsing in thin `handlers/` / `routes/`, business logic in `services/`, database access in `repositories/`, and token/role checks in `auth/`; use `db/` and `utils/` for supporting code. Repositories must not decide business rules.
- `apps/jobs` owns trusted batch prices, FX, snapshots, recalculations, and future reports. Reuse the provider interfaces, run logging, idempotency, and secret handling described in [Project Workflow](operations/project-workflow-procedures.md#jobs-and-market-data). Price scraping requires a clear data-source decision.
- Shared enum-like values, DTOs, validators, and reusable calculations belong in focused modules under `packages/shared/src/`, exported through `index.ts` where appropriate. Order changes by [actual dependencies](project-workflow.md#workspace-and-implementation) and check affected consumers.
- Use TypeScript strict mode, explicit types, stable DTOs, small functions, clear boundaries, shared validation where useful, and minimal dependencies. Avoid hidden global state and `any` without a clear reason.
- Migrations enforce persistence, foreign keys, checks, uniqueness, indexes, and integrity. Keep the schema simple and readable; persistence contracts are maintained in the [data model](data-model.md).

## Boundaries

The frontend obtains opaque sessions from the Lambda API and keeps tokens in sessionStorage. All business data access also goes through the Lambda API.

The Lambda API verifies opaque sessions against DynamoDB, resolves stable app_users identity, loads the active role from user_roles, enforces viewer/admin permissions, and uses a server-side Supabase client for trusted database access.

The family ledger data is shared. Core business tables do not have per-user ownership; user references on business records are audit fields only.

API and jobs resolve sensitive server-side values from AWS SSM Parameter Store. Infrastructure/service credentials remain in backend runtime memory. The sole application-secret response exception is the role- and extra-password-gated account trading-password reveal; follow [Auth secret boundaries](auth.md#secret-boundaries).

Jobs use trusted server-side Supabase access and run as Lambda functions triggered by EventBridge Scheduler. Price update jobs use `instruments.price_source` configuration. A code-backed market-data source registry describes only implemented sources: Frankfurter, Yahoo Finance, Eastmoney, FundRock, and the Kernel estimate source. It provides stable source keys, canonical run-log names, capabilities, acquisition methods, configuration types, and supported instrument filters without introducing a generic editable provider table.

Kernel S&P 500 (Unhedged) pricing uses actual-price anchors and published USF per-unit NTA. NTA title dates map to the same Kernel valuation date; only version-2 references participate in current pairing. API saves actual roots/prices atomically without provider access. Jobs pair NTA asynchronously using appended references; an unpaired winning root blocks its interval. API and jobs share decimal calculation and announcement parsing; service-role RPCs preserve audit history, validate stale reference evidence, replace estimates and record pending snapshot recalculation. No Kernel credentials or exchange market-price quotes are used. The existing global schedules remain unchanged; late announcements are picked up on the next refresh. The public NZX website endpoint has no confirmed external stability guarantee or data-use licence.

The ledger backup job is also a trusted scheduled Lambda. It exports allowlisted public app tables through a database RPC so the backup reads one PostgreSQL statement snapshot, writes the gzipped payload to a private encrypted S3 backup bucket after batch jobs normally complete, and refuses to run while recent known market-data or snapshot batch jobs are still marked `started`. The web app exposes backup status through the data maintenance page only as sanitized job status fields, not raw backup payloads or S3 object metadata.

The FundRock source-document pipeline shares one response across enabled non-listed fund targets. It deduplicates complete response bytes in a dedicated private S3 archive and stores separate attempt/parse/persistence observations with rolling 90-day retention. A prepared daily Auckland schedule reuses the existing price Lambda with a source scope; no new service is introduced. FundRock snapshots use as-of NAVs with actual-date provenance in existing warnings JSON. See [operations](operations/market-data-source-archive.md) and [local delivery state](releases/2026-11-27-fundrock-nav-and-source-archive.md); historical recomputation remains separately authorized.

There is no always-on backend server. Lambda API is the primary business authorization layer, Supabase RLS is defensive, and the frontend must not write investment business tables directly.

## Price acquisition and recovery

The [dated Kernel transition](specs/2026-12-22-investment-market-calendars-design.md#stage-f-repair) is local and inactive by default. Once enabled, the 20:00 Auckland FundRock batch commits the shared document's prices before a separately logged local derivation step. The database owns the ratio, anchor revisions and atomic evidence. An unchanged file still permits retry. The normal snapshot maintenance queue owns recalculation. The USF path below applies only to legacy configuration.

The shared [market resolver](../packages/shared/src/marketCalendar.ts) distinguishes venue evidence, joint publication expectations and formal close eligibility. Only the offline comparison calls the historical preview. Source batches share identical listing work within a provider and query time while retaining per-instrument leases, outcomes and price identities. Kernel references use a separate acquisition path.

API/jobs share pure typed batch/policy contracts in `packages/shared/src/priceAcquisition.ts` and `snapshotAvailability.ts`; transport and persistence stay server-side. Provider adapters report partial successes and verified capabilities. PostgreSQL owns recoverable claims, retry/gap state, source revision audit, and atomic quote/snapshot publication. Existing Lambda jobs drain bounded historical work; no new always-on service or calendar subscription is introduced. Frontend refresh hints and historical fallback DTOs follow [the recovery contract](specs/market-data-and-snapshot-recovery.md). Additive migrations and automatic TEST delivery were verified for 412eee0; visual acceptance remains separate. See [rollout evidence](releases/2026-11-04-market-data-recovery-test.md).
