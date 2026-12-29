# Local Testing

The maintained `test` branch targets isolated TEST; `main` targets PROD. Use the current [deployment contract](deployment.md#current-isolated-deployments) and operator-provided TEST settings for connected local work. Historical disconnected rebuild instructions apply only to that preparation phase; never reuse old database, authentication or secret settings by assumption.

## UI internationalization local preview

Use the [contract and glossary](specs/ui-internationalization.md) for bilingual behavior and the [roadmap](roadmap.md#ui-internationalization-ordinary-build-bilingual-support) for current progress and dated acceptance limits. Run `verify:i18n`, `verify:i18n-resources`, and `verify:i18n-client` through the reviewed runner below. They use synthetic storage, resources and bundled browser/client fixtures; no credentials or ledger requests. Also run affected time-policy, dashboard, portfolio-trend, auth, session-reads, tooling and docs checks plus required code checks.

For local preview, run `corepack pnpm --filter @family-ledger/web exec vite --host 127.0.0.1 --port 5181 --strictPort`. Use the shared language menu ([Chinese and English](specs/ui-internationalization.md#ui-glossary)); the synthetic preview theme selector affects only its panel/dialog. The separate DEV loopback Page theme (temporary; no saved preference) selector can temporarily theme the real page without a server/storage write; restore original theme and close the preview after acceptance. Exercise draft, selected ID, page, filter, dialog/focus and parameterized error retention. Inspect both languages/themes at all five required viewports. Authenticated read-only regression still requires agreement and real user login/readiness under the procedure below; never submit ledger forms. Ordinary production and development builds honor validated stored Chinese/English choices; only diagnostics/fixture entries require exact loopback DEV. Phase 3 also covers investment workflow bodies in loopback development. Phase 4 covers remaining workflows. Run `verify:i18n-phase4`, `verify:i18n-phase4-client` and `verify:i18n-phase4-cashflow` through the reviewed runner. The development fixtures are available at `/fixtures/i18n-phase4.html` and `/fixtures/import-workspace.html`. Their transport uses synthetic data and never falls through to the connected ledger.

The existing `dev:web:local` script forwards an extra `--` with this pnpm/Vite combination and was observed opening 5173 instead of 5181; the explicit exec command above pins the acceptance target without changing deployment configuration. The package-local `web typecheck` command also hits TS6310 with its referenced project; use the required root `corepack pnpm typecheck` for complete verification.

## Ledger processing reliability

Run `verify:transaction-timeline` and `verify:transaction-idempotency` for synthetic chronological-deficit and request-fingerprint checks. Run `verify:snapshot-catchup` for bounded maintenance, completed dates, interruption, and token-conflict fixtures. Run `verify:snapshot-revision-db` and `verify:signed-snapshots-db` against their automatically created disposable loopback PostgreSQL clusters for guarded writes, atomic transaction rollback, and revision behavior. `verify:backup-restore-db` exercises all migrations and current-format restore, including durable repair and transaction replay state. None of these commands uses shared ledger credentials.

The portfolio-snapshot fixture also checks ordinary FundRock generation for June 1/July 10 with May 29/July 9 NAV dates, dates around the removed November 27 cutoff, idempotent account/aggregate provenance, and no expansion of the maintenance-selected dates. Synthetic Adminis, manual, adjusted, missing-input and other-source cases retain their existing restrictions. These fixtures do not invoke live snapshot maintenance or rewrite the thirteen user-confirmed holiday dates.

Also run the existing holdings, portfolio snapshots/trend, time policy, transaction table/price backfill, monthly summary, market data, Kernel, and backup checks, then typecheck/build. Source schedule and migration changes remain unapplied until separately authorized. Transaction retry UI changes require real-login acceptance at all five maintained viewports; local fixtures do not substitute for that acceptance.

## Account visibility verification

Run reviewed local fixtures `verify:account-access`, `verify:account-access-client` and `verify:auth`, plus disposable `verify:account-access-db`. The database command creates a disposable local PostgreSQL cluster and never uses project credentials. Investment route fixtures assert authorized SQL filters and visible-only dashboard/snapshot values, hidden-account not-found responses, original-file denial, missing-policy denial, dependency 503, and next-request revision changes. Existing spending/education DB checks include empty authorization before totals/options. Backup full-table restoration covers all real migrations and version-10 policies/grants. Also run the affected financial suites, typecheck, and build.

The [TEST delivery and scoped real-login acceptance record](releases/2026-11-01-account-visibility-validation.md) documents completed schema, publication, responsive/revocation and backup checks. The later PROD rollout is recorded in [current deployment](deployment.md#current-isolated-deployments); this dated TEST record does not establish new PROD browser acceptance. That historical authorization grants no new schema/user edits; future UI changes follow [authenticated acceptance](#authenticated-browser-acceptance).

Transaction balance hotfix checks: run `verify:transaction-table` for investment/daily-expense balances, explicit zero accounts, malformed responses, cash-configuration failures, and opening-balance create/edit rules. Run `corepack pnpm exec tsx scripts/verify-opening-balance-db.ts` for the partial unique index in a disposable local PostgreSQL cluster. Schema application is an operator operation requiring separate authorization; it is not part of routine verification.
Only with explicit test-write authorization, `corepack pnpm exec tsx scripts/smoke-transaction-hotfix-test.ts` checks live authentication, viewer/admin balances, account-detail parity and duplicate-opening rejection after deployment. It sends a real duplicate-create request; rejection is expected, but the command is not read-only and cannot guarantee no mutation if protections regress. Prefer isolated verification. Temporary authentication sessions send no email and are signed out afterward.

## Education reserve acceptance

Run `verify:education-reserve`, `corepack pnpm verify:education-reserve-db`, `verify:backup`, and existing spending/account-purpose/time checks before typecheck/build. The PostgreSQL verification creates an isolated temporary local database without using project credentials; it covers concurrent refunds, stale updates, legacy guards, exact values, RLS, combined reports, and rollback-only backup restoration.

Follow [authenticated browser acceptance](#authenticated-browser-acceptance) with `/daily-expense` as the target. Inspect filters, currency totals, manual entry drawer, pagination and Cashflow report range buttons. Recording payments against connected TEST requires explicit write authorization; responsive inspection itself is read-only.

Use this runbook when starting the app locally for browser testing against the configured test Supabase project.

## Prerequisites

- Run commands from the repository root.
- `.env.local` exists locally. It is intentionally ignored by Git and is used only for local debugging.
- AWS credentials can read the test SSM parameters referenced by `.env.local`.
- A provisioned application test user and DDB credential exist (operator setup is separately authorized).
- That Auth user has an active `viewer` or `admin` row in `public.user_roles`. Account create, edit, and delete testing requires `admin`.

Do not store Auth passwords, Supabase secret keys, or resolved SSM values in the repository.

## Configuration Checks

Before starting the app, verify the ignored `.env.local` against the [current isolated TEST runtime](deployment.md#current-isolated-deployments). The original TEST database now belongs to PROD. A legacy name containing “test” does not establish the target.

- Set `VITE_API_BASE_URL=http://127.0.0.1:3000` for the standard local adapter. Keep both auth bypass flags false. The browser needs no Supabase settings.
- Use the current TEST API's project identity, environment, bound database and resolved endpoint states, runtime enablement, region and auth table. Verify `EXPECTED_SUPABASE_PROJECT_REF` independently against the TEST handoff. Use `SUPABASE_URL_PARAM` and `SUPABASE_SECRET_KEY_SSM_PARAM` from that runtime. Resolve values server-side only.
- Match the TEST trading parameter references, attachment bucket, expected account and job names to the same runtime. Do not reuse legacy SQL pooler settings, publishing destinations or JWT secrets. Direct SQL is outside local application startup and needs its own verified operator configuration.

Leave the deployment profile separate. Deployed builds use generated `/config.json`. Local Vite normally has no such file and falls back to the root environment. A runtime file takes precedence if present.

## Start The Frontend

The Vite project reads environment files from the repository root. Start the local-debug frontend with:

```powershell
corepack pnpm dev:web:local
```

Open:

```text
http://127.0.0.1:5181/login
```

Use another free port when `5181` is already in use.

## Start The API Locally

The backend is implemented as a Lambda handler. A checked-in local HTTP adapter forwards requests to the Lambda handler on:

```text
http://127.0.0.1:3000
```

Start it from the repository root:

```powershell
corepack pnpm dev:api
```

Defaults:

- env file: `.env.local` when present, otherwise `.env.test`
- host: `127.0.0.1`
- port: `3000`
- CORS origin: `http://127.0.0.1:5181`

Optional overrides:

```powershell
$env:FAMILY_LEDGER_ENV_FILE=".env.test"
$env:LOCAL_API_HOST="127.0.0.1"
$env:LOCAL_API_PORT="3001"
$env:LOCAL_WEB_ORIGIN="http://127.0.0.1:5173"
corepack pnpm dev:api
```

Minimum health check:

```powershell
Invoke-WebRequest -Uri "http://localhost:3000/health" -UseBasicParsing
```

Expected response body:

```json
{"success":true,"data":{"status":"ok"}}
```

The adapter handles `OPTIONS` requests and injects local CORS response headers. It must not be used as a production server.

## Test Auth And Roles

Use the dedicated `test@example.com` identity for shared TEST feature acceptance. Do not create a new shared-environment user for each feature; see the [dedicated TEST user policy](specs/2026-10-31-auth-migration-design.md#dedicated-test-user). Isolated local fixtures may continue to use disposable identities.

Use the application login with operator-provisioned credentials. Password changes are self-service with the current password; recovery is an administrator reset. See [auth recovery](operations/auth-recovery.md). User setup, password resets against shared TEST, migrations and infrastructure changes require their separate authorization. Existing viewer/admin endpoint exceptions remain in force.

## Mobile investment fixtures

On DEV loopback open `/fixtures/i18n-phase3.html?mobile=dense&distributionScenario=dense`. Step back from live to the same-day close and then a carried day. Check both tabs, tap and drag, cancel a gesture, return to latest and pin a small row. Clear near the ring. Inspect the request list for inspection-only reads.

Open `/fixtures/i18n-phase4.html?page=/data-maintenance&mobile=dense`. Compare admin, `&role=viewer` and `&role=viewer&scope=selected` with eight, seven and two categories. Selected scope starts with snapshots and must skip sources and instruments. Compare the twentieth row with the next page. Change a draft, collapse and refresh. Confirm one read with the applied criteria. Switch away during `mobile=slow` and use `mobile=error` for failed snapshots and FX with a start date. Inspect synthetic request paths for unexpected writes. These isolated scenarios supplement authenticated acceptance.

## Authenticated browser acceptance

Use [completion reporting](operations/project-workflow-procedures.md#completion-reporting) to determine UI applicability for pure repairs and mixed data/UI work. This section owns the login and viewport procedure when acceptance applies.

Use real application session authentication for browser verification. Obtain the user's agreement, provide the local URL, and wait for their login and target-page confirmation before inspecting authenticated pages. Keep both local auth-bypass flags disabled in the API/web processes and local environment files. Existing bypass sessions and mockups do not satisfy authenticated visual acceptance.

Authenticated pages require login. Do not repeatedly try to bypass login or directly open protected pages before the user's target-page confirmation. Use `http://127.0.0.1:5181` unless occupied; see the startup sections above for the local API/web commands.

For meaningful frontend changes, check `320x740`, `393x852`, `430x932`, `768x1024`, and a desktop viewport. Record the actual desktop width and height; `1440x1000` is the recommended repeatable baseline. Follow [frontend guidelines](frontend-guidelines.md) and the affected product specification's acceptance criteria. Report implementation, deployment, and visual acceptance separately under [completion reporting](operations/project-workflow-procedures.md#completion-reporting). User-deferred visual acceptance does not block reporting implementation/deployment completion, but remains pending and must never be claimed as passed. Builds, deployment checks, mockups, and subagent reports do not substitute for authenticated visual acceptance.

If the standard ports are occupied, start a separate API/web pair with authentication still enabled. In the API terminal:

```powershell
$env:LOCAL_API_PORT = "3001"
$env:LOCAL_WEB_ORIGIN = "http://127.0.0.1:5182"
$env:FAMILY_LEDGER_LOCAL_AUTH_BYPASS = "false"
corepack pnpm dev:api
```

In a second terminal:

```powershell
$env:VITE_API_BASE_URL = "http://127.0.0.1:3001"
$env:VITE_LOCAL_AUTH_BYPASS = "false"
corepack pnpm --filter @family-ledger/web exec vite --host 127.0.0.1 --port 5182
```

Provide `http://127.0.0.1:5182/login` to the user and wait for readiness. A local API may still use the shared TEST database; changing ports does not isolate data or authorize test writes.

## Existing local auth-bypass mechanism

The code retains a development-only bypass controlled by `VITE_LOCAL_AUTH_BYPASS`, `FAMILY_LEDGER_LOCAL_AUTH_BYPASS`, and `LOCAL_AUTH_BYPASS_EMAIL`. This is implementation reference, not an instruction to enable it during agent/browser verification. Do not use it to avoid the user-login handoff or to claim authenticated acceptance. This documentation change does not remove or modify the mechanism.

Its gates include Vite development mode, loopback browser/API addresses, the local API adapter's event metadata, a matching local-only token, and an existing configured application user. Run `corepack pnpm verify:local-auth-bypass` when changing those gates; synthetic gate verification is separate from browser acceptance.

Never add bypass variables to `.env.test`, `.env.prod`, deployment parameters, CloudFormation, or generated `config.json`. To disable an existing bypass, set both flags to false or remove them from the environment files and process environments, then restart the API and web server. Remote TEST and production use real application session authentication after the operator cutover.

## Common Failures

### Login reports unavailable authentication service

Check the local API URL, operator-provided AUTH_TABLE_NAME and access to the target DDB table. Startup does not provision users or tables. Do not use bypass to conceal missing setup.

### Accounts or other API calls report `ERR_CONNECTION_REFUSED` for `localhost:3000`

Cause: the frontend is running, but the local Lambda HTTP adapter is not listening.

Start the local API adapter and verify `GET /health` before reloading the browser page.

### Login succeeds but API returns `FORBIDDEN`

Cause: the Auth user has no active application role, or has `viewer` when attempting an admin write operation.

Check `public.user_roles` in the test project and assign the intended active role.

## Validation

For [account base currency edits](api.md#account-write-apis), run `corepack pnpm verify:checks -- run --check verify:transaction-table --check verify:i18n-phase3-accounts --check verify:i18n-investment-errors` after rebuilding. The synthetic API fixture covers empty accounts, unchanged currency, zero balances with history, movement entries, securities-only history and combined edits. The account fixture checks the disabled selector and its explanation in both languages. These fixtures do not exercise concurrent database writes or authenticated browser layouts.

For [bank cash and transfers](plans/2026-12-28-bank-cash-transfers.md), verify scoped principal cancellation, single-sided privacy, chronological funding including fees, bank currency openings, drawer states and format 20 restore. Use isolated synthetic writes only. Retain real login and all five viewport sizes for visual acceptance.

After changing shared cash selection, rebuild the shared package with `corepack pnpm typecheck` before running `corepack pnpm verify:checks -- run --check verify:i18n-phase3-state --check verify:transaction-table --check verify:account-detail --check verify:holdings`. The state fixture counts accesses with a synthetic 500-instrument catalog and checks inactive history, bank and brokerage rules, order and endpoint intersections. The transaction fixture checks conflict mapping on both create and update. With separate migration authority, the disposable PostgreSQL fixture in `scripts/verify-backup-restore-db.ts` checks the cash index on insert, currency change, conversion, reactivation and same-currency securities. Compare operation counts across revisions. Machine timings are diagnostic only. See the [benchmark protocol](plans/2026-12-28-bank-cash-transfers.md#cash-selection-performance-review).

For [observed market controls](plans/2026-12-27-market-sessions.md), reuse the reviewed auth routes, ingestion, recovery, catch-up and bilingual fixtures. Cover direct viewer denial, selected-scope redaction, an admin preview, a stale apply, one primary activity bar without a close and independent scheduled invocations. The disposable `verify:backup-restore-db` fixture uses a single listing for role checks, comparison isolation, a fresh policy transition, dated review, retry, manual priority and rollback. Never activate a shared policy to test controls. For #161 only, authenticated visual acceptance is user-waived. Use API and coverage fixtures for warning conditions, including unresolved market dates, NAV timing and scope restrictions. The [standard procedure](#authenticated-browser-acceptance) still applies to future UI changes. Use synthetic fixtures for writes.

For [fund calendars](plans/2026-12-22-investment-market-calendars.md), use the reviewed snapshot availability, portfolio, catch-up, instrument activity, ingestion, price recovery and backup checks. The disposable full-restore fixture exercises the precondition, rollback, retired writes and configured lag. A preview must leave live eligibility unchanged. Authenticated acceptance requires a compatible migrated environment, both languages and themes, the full viewport set and user login. Do not save shared edits for verification.

Dashboard and shared investment valuation changes require the applicable `verify:dashboard` and `verify:portfolio-trend` checks. Their protected behavior is defined in [investment overview](specs/investment-overview.md#dashboard-composition-and-trends); date/time changes also follow [time policy](time-policy.md#verification).

Snapshot/profit regression checks:

```powershell
corepack pnpm verify:checks -- run --check verify:portfolio-snapshots --check verify:portfolio-trend --check verify:monthly-summary --check verify:time-policy
```

Market-data source and Kernel estimate checks:

```powershell
corepack pnpm verify:checks -- run --check verify:market-data --check verify:yahoo-finance-provider --check verify:stock-etf-price-ingestion --check verify:kernel-price-estimation
corepack pnpm verify:kernel-price-estimation-db
corepack pnpm verify:checks -- run --check verify:time-policy --check verify:backup
```

The in-process Kernel check uses synthetic NZX NTA lists. It verifies published-time eligibility, amendments, cross-year requests, same-date mapping including Monday, legacy-reference exclusion, missing-date omission, direct decimal anchor ratios and actual revision priority. The database check applies the historical Kernel migrations and the new independent actual-anchor migration in an isolated loopback PostgreSQL cluster and verifies atomic replacement, manual-price protection, repeated refreshes, failed-write rollback, pending snapshot state and restricted RPC access. See [Kernel NTA repair](operations/kernel-nta-repair.md) for test-only dry-run and cutover commands.

`scripts/verify-snapshot-atomicity.sql` is an integration check for an **empty, disposable local PostgreSQL database**. Run it with `psql -v ON_ERROR_STOP=1 -f scripts/verify-snapshot-atomicity.sql` and explicit local connection arguments. It creates minimal schema/roles, applies the real migration twice, and verifies retries, rollback after account-write failure, empty-account replacement, and RPC execution permissions. Do not run this fixture against test or production business data.

`corepack pnpm verify:signed-snapshots-db` creates a disposable loopback PostgreSQL cluster. It verifies signed net account values and uses the real transaction-write migration to test successful create/update/delete, cash/price/late-snapshot rollback, stale revisions, note-only updates, cascaded delete rollback, and service-role-only RPC access. It never connects to the test ledger.

For mandatory final code checks and documentation-only applicability, follow [workflow validation](project-workflow.md#validation).

Transaction price backfill has a focused verification script:

```powershell
corepack pnpm verify:checks -- run --check verify:transaction-price-backfill
```

It checks the intentional consistency trade-off where a past-date buy/sell can create a best-effort `manual` instrument price from the transaction price when no same-day price exists.

Snapshot audit is dry-run by default and is intended for the test Supabase project:

```powershell
corepack pnpm verify:snapshot-audit
```

Only with separate explicit repair authorization and after reviewing the dry-run output, rewrite missing or mismatched derived snapshot valuations with:

```powershell
corepack pnpm fix:snapshot-audit
```

Snapshot repair recalculates from transactions, stored `instrument_prices`, and stored valuation FX only; it does not use dashboard quote cache rows. It does not write an affected-row backup because snapshots are rebuildable derived records. All audit inputs are paginated beyond Supabase's default row cap. Pass `--from YYYY-MM-DD` to restrict audit/repair to affected snapshot dates while retaining earlier transaction, price, and FX inputs.

Historical market-close repair is dry-run by default:

```powershell
corepack pnpm repair:market-close-history -- --env test
```

Only with separate explicit repair authorization and after reviewing suspect unconfirmed close rows:

```powershell
corepack pnpm repair:market-close-history -- --env test --apply
corepack pnpm verify:snapshot-audit
```

The market-close repair apply path writes a local JSON backup under `tmp/market-close-repair/`, deletes suspect rows, then recalculates snapshots. If recalculation is interrupted, rerun `corepack pnpm verify:snapshot-audit` and `corepack pnpm fix:snapshot-audit`.

The test snapshot audit covers every calendar day from the first transaction through the last completed app business date, including weekends and month ends. It refuses future-dated prices or incomplete-day snapshots; investigate those source records before using `fix:snapshot-audit`. Always create a ledger backup before a historical repair.

## Account purposes and snapshot cutover

Run `verify:account-purposes`, `verify:backup`, and `pnpm exec tsx scripts/verify-purpose-read-paths.ts` (the last is read-only against test). The snapshot comparison SQL uses a single repeatable-read snapshot and exact numeric equality; it must pass before cutover. Test contains real data: never create business fixtures or rebuild history there just to verify a release.

The completed cutover was rehearsed by restoring a pre-cutover public-schema archive into an isolated local Postgres cluster and applying the actual cutover SQL. Future restore rehearsals use post-cutover version-2 backups as described in `operations/backup-restore.md`; do not rerun the cutover migration against a database already using the view. Run `scripts/verify-snapshot-atomicity.sql` and `scripts/verify-snapshot-permissions.sql` against the isolated post-cutover database. The permission test uses local Auth fixtures. `pnpm exec tsx scripts/verify-snapshot-concurrency.ts` targets only the rehearsal cluster on loopback port 55439.

`verify:dashboard-quote-timeout` checks both live providers without network calls: the real six-second deadline for a stalled first request, preservation of completed quotes when fetch or body reading times out, no new requests after expiry, and continued rejection of non-timeout HTTP/invalid-response errors. This complements `verify:dashboard`, which checks quote caching and stored-close fallback.

Authenticated browser checks cover dashboard, account purpose selection/filtering, and both purpose pages at the [five required viewports](#authenticated-browser-acceptance). Let the user log in; inspect forms without saving changes to real accounts. Inspect current purpose assignments without changing them; reclassification requires an explicit user decision.

## Spending imports (local)

Run `verify:spending`, `verify:spending-db`, `verify:time-policy`, `verify:backup`, then typecheck/build. Parser tests use anonymous fixtures for every bank/encoding pair, malformed input, explicit CN/NZ dates, signs and classification. Storage tests mock AWS boundaries and exercise version pinning/failures. The database test uses an isolated loopback PostgreSQL cluster with the actual old/new migrations, no deployment credentials or personal files. It checks empty-table guards, atomicity, retries, concurrent duplicates, exact totals, undo, RLS, and backup restoration. Windows PostgreSQL is discovered under Program Files; SPENDING_TEST_PG_BIN can override it.

The web entry is `/daily-expense?tab=spending`; existing investment account flows remain at `?tab=accounts`. Verify upload/encoding retry, invalid rows, duplicate keep/skip, import confirmation/history/undo, manual entries, bulk tags/classification, multi-currency charts and drill-down. BNZ 01/02/26 must display 2026-02-01. Refunds reduce spending in their own transaction month; transfers/review remain excluded. Test fixtures only in an isolated environment.

Start the normal local API and web app. Functional testing requires a compatible backend schema. Test the historical empty-table guard only in the disposable cluster. Do not clear shared tables or apply live migrations for verification. Keep authentication enabled. The user must log in and confirm the target page is ready before browser inspection. Check the [five required viewports](#authenticated-browser-acceptance); tables scroll while filters/drawers/actions fit.

Actual storage checks require STATEMENT_BUCKET_NAME, its deployed lifecycle/CORS configuration, and PutObject/GetObject/GetObjectVersion permissions. CSV/PDF uploads use signed POSTs; confirmation copies validated versions to retained keys. No personal statements are uploaded for verification. Shared test schema/API must be released together; do not apply the breaking schema change solely to test an unreleased local UI against the old deployed API.
Historical acceptance scope is recorded in [local verification observations](releases/test-release-history.md#historical-local-verification-observations).

Spending suffix/cancellation changes: run verify:spending, verify:spending-db, verify:backup, verify:time-policy, typecheck and build. Database verification uses an isolated local PostgreSQL instance with synthetic records, including legacy migration and cancel/commit concurrency. Authenticated UI acceptance must cover the [five required viewports](#authenticated-browser-acceptance) after the user logs in: own/counterparty filters, literal description search, preview/history counts, cancellation, zero/last-page pagination, and horizontal table scrolling.


### Transaction table regression checks

Run `verify:transaction-table` to check numeric DTO normalization,
legacy numeric buy/sell balance inputs, all sort query directions, combined filters,
pagination beyond 200 records, empty results, and separately fetched linked cash rows.
This uses the real Supabase query builder with mocked HTTP responses and requires no
credentials or database writes. Verify header toggles, account creation selection,
page navigation, and drawer rendering manually after login at the required mobile
and desktop sizes.

Authenticated transaction-page verification on 2026-10-03 covered 320×740,
393×852, 430×932, 768×1024, and 1440×1000. Buy and sell drawers opened without
numeric errors; header sorting (including keyboard activation), account filters,
page sizes/navigation, and linked cash expansion worked against the local API.
An instrument-field column span caused mobile drawer overflow and was corrected
at the existing 820px form breakpoint. No transactions were saved or deleted.

Family cashflow navigation acceptance: verify all three tabs, per-tab filter restoration within the mounted page session, refresh and browser back/forward, spending filter reset/import navigation, and replacement redirects from `/education` and `/cashflows`. Check that only supported filters reach API requests, range changes clear category/pagination, and viewer/admin controls retain existing permissions.

UI refinement: filters use draft values and explicit Search/Reset actions. Applied filters remain in URLs; tab changes discard drafts and restore applied conditions. Legacy `tab=accounts` retains valid date bounds only before redirecting to spending, because its account IDs belong to a different domain. Transaction filters, pagination, and sorting also use URLs. Date presets use the shared application business date. No financial schema or calculations changed. Released to test under #103 on 2026-10-06 after authenticated visual acceptance.

Historical cashflow checks are recorded in [release evidence](releases/test-release-history.md#historical-local-verification-observations).

## Currency and closure verification

Use the [implementation plan](plans/2026-12-14-market-closures-and-currency-allocation.md#verification-and-review) for focused and disposable checks. Exercise mixed closures and open sessions, prior-close gaps and activation bounds, then compare signed native balances, saved-rate reconciliation, changed revisions and interrupted FX series. The five-year synthetic fixture times in-memory replay only. Real-login checks include currency tab selection, linked Holdings filters, accessible chart inspection, incomplete history and maintenance diagnostics at every required width.

## Investment Overview Acceptance

Run typecheck/build and verify:holdings, verify:dashboard, verify:dashboard-quote-timeout, verify:portfolio-trend, verify:portfolio-snapshots, verify:account-purposes, and verify:time-policy. Dashboard verification covers a sold loss followed by a new profitable position, fully closed positions, cash income/fees/tax, internal/external flows, opening entries, exact FX, and unavailable ratios. Trend verification covers snapshot comparison across pagination and filter boundaries. Time-policy verification covers independent live markers without fabricated midpoints and clamped calendar-month date defaults.

Follow [authenticated browser acceptance](#authenticated-browser-acceptance) for dashboard, holdings and the data-maintenance asset-snapshot tab. Verify four main cards, fixed cumulative profit while changing ranges/filters, default period-profit view, no fetch on view-only toggles, complete price/FX status, horizontal tables, twenty-row snapshot pagination and 44px controls.

Dashboard trend defaults to one year with profit/assets tabs. Preserve every stored curve point and allow tooltips on every valid dated point. Synthetic color crossings have no tooltip; retain real gaps and the connected live endpoint. Follow the [investment contract](specs/investment-overview.md#dashboard-composition-and-trends).

Historical acceptance scope is recorded in [local verification observations](releases/test-release-history.md#historical-local-verification-observations).

## API Error Tracking Verification

With authorization covering temporary Auth sessions and operational observation writes, `corepack pnpm exec tsx scripts/smoke-api-errors-test.ts` checks live API health, admin/viewer authorization, CloudWatch observation, summaries and event-detail reads after TEST deployment. It creates temporary test authentication sessions without sending email and signs out only those sessions. It saves newly observed event metadata but does not edit handling states or financial records. It is not a read-only check or browser acceptance.

Run `verify:api-error-logging` for diagnostic fields/causes, redaction, levels, request isolation, legacy ERROR parsing, query cursors, real route authorization, account-scope failures (403/503), and sanitized role-query dependency failures (503). SDK/auth responses are synthetic; no external account is used. Run `corepack pnpm verify:api-error-db` for the actual migration, concurrent deduplication, recurrence after resolution, old-event behavior, state editing, constraints and restricted database access in a disposable local PostgreSQL cluster. It never uses project database credentials. Set `POSTGRES_BIN` if PostgreSQL server tools are outside the default Windows installation or PATH.

Also run typecheck/build, `verify:log-retention`, `verify:api-health`, `verify:dashboard-quote-timeout`, `verify:spending`, `verify:account-secrets`, and `sam validate --lint --template infra/aws/template.yaml --region <configured-region>`. The retention verification executes the actual inline handler with synthetic AWS/CloudFormation responses and performs no cloud mutation. After deployment, an admin can query new errors, continue every CloudWatch page, inspect original diagnostics, resolve a group and confirm genuine later recurrence reopens it. A viewer must not see the tab or access its endpoints. Inspect the table, filters, pagination and detail drawer at the [five required viewports](#authenticated-browser-acceptance) after user login confirmation. Historical deferral is recorded in [release evidence](releases/test-release-history.md#historical-local-verification-observations).

## Frontend startup and bundle sizes

Compare the production build with the [frontend baseline](plans/2026-12-29-frontend-performance.md#local-evidence). The Vite report follows static imports from the entry and the selected lazy roots, counting shared files once per route. Warnings are advisory. Check the HTML and network panel for chart requests on login and Transactions. Expect one hashed background on standalone screens and none during startup or in the authenticated shell.

In the [isolated investment fixture](#phase-3-investment-language-fixtures) use `?mobile=dense` at 393×852. Start a drag over a filled area and over a line near the latest value. Check both views, cancellation, release, one-day steps and return to latest. Compare the request log before and after inspection. Block the dashboard chart module and reload the fixture. The header and recent trades should remain available. Unblock it and use Reload page to recover. Follow [authenticated acceptance](#authenticated-browser-acceptance) separately.

## Loading and Account Detail Verification (2026-10-12)

Run `verify:session-reads` for concurrent session restoration and private reads. It bundles the real browser clients with isolated storage and controlled HTTP responses, covering settings, accounts, transactions, balances, session/access invalidation and transport/scope error classification without live access. During real-login acceptance, compare first reads after reload with in-page refresh and inspect the transaction balance drawer without saving. A successful HTTP response may still be rejected by client invalidation; record both outcomes. See the [first-read investigation](plans/2026-11-02-first-read-investigation.md).

Run `verify:loading` for bounded read retries, cancellation, read deduplication, cache bypass, and user/write invalidation. Also run account-detail, account-secrets, dashboard, holdings, portfolio-trend, transaction-table, dashboard-quote-timeout, API-error-logging, typecheck, and build checks.

The additive batch-price function is delivered in `202610120002_loading_performance.sql`. Schema application is separately authorized operator work, not a validation step.

Historical acceptance scope is recorded in [local verification observations](releases/test-release-history.md#historical-local-verification-observations).

## Command effects

### Verification entry point

`verify:coding-environment` runs offline project configuration, generic client readiness and temporary-Git handoff fixtures. It uses synthetic executable discovery without launching client runtimes, inspecting personal connection configuration/credentials or calling models. Project configuration rejects personal provider/model overrides; no connection-specific fixtures or provider option remain. The dedicated CI check is separate from the unchanged 15-check core. Changes under `.opencode` or the coding-environment utility select this check plus documentation and baseline checks. Skill entry Markdown selects `verify:docs` for metadata, references and anchors without application builds; executable skill resources and mixed code changes retain code checks. This selection does not replace semantic or applicable independent review. [Coding environment operations](operations/coding-environment.md) owns the repository/client boundary and bounded native acceptance coverage.

The offline `verify:docs` check resolves the [spending import catalog](../scripts/verification/features.json) against [spending](specs/spending.md), maintained section links, source paths and registered fixture markers. Search by ID or exact path in either direction. A `// Covers: SPEND-DATE-001` comment identifies an assertion to review. This lookup runs no mapped check and proves no behavioral outcome. Use the [isolated procedure](#isolated-import-and-drawer-acceptance) for manual evidence.

#### Spending import context lookup

Before editing a spending import source, you can use one exact selector from the repository root, even in a clean checkout. This optional lookup connects checks to effects and fixtures. Search the spec for the exact rule and the fixture for its assertions, which may be elsewhere in the file.

```powershell
corepack pnpm verify:checks -- context --feature spending-import
corepack pnpm verify:checks -- context --requirement SPEND-DATE-001
corepack pnpm verify:checks -- context --source apps/api/src/services/spendingCsvParser.ts
```

IDs and repository-relative primary paths are case-sensitive. Windows separators are accepted. Use no other options except an optional `--json`. The CLI always returns JSON. Each rule has its own anchor, full source list, check IDs and any manual procedure. Follow those IDs into the unique check records for effects and fixture entry points. For example, the parser maps to AMOUNT, DATE and PARSE. The workspace's RECOVERY fixture does not cover manual CHOICE interactions. A `disposable-db` reference still requires the separate database procedure.

Exit 0 means the lookup succeeded. Exit 2 returns no rows. Correct the selector for `usage`, check catalog spelling or coverage for `no-match`, inspect `list` and effect audits for `registry`, or review `verify:docs` diagnostics for `feature`. Valid selectors require a current registry and the entire pilot to validate. Lookup reads offline metadata and audited inputs without discovering changes, running checks or recording task evidence. Read the linked contracts and assertions, then plan and verify changes separately.

#### Planning and running checks

Use `corepack pnpm verify:checks -- list` to inspect the checked-in inventory, `corepack pnpm verify:checks -- plan --changed` for the working tree/index/untracked union, or `corepack pnpm verify:checks -- plan --base <ref>` to include committed changes since the merge-base. Planning reports reasons, unresolved paths, blocked checks and applicable lint, typecheck and build commands. Renames include both endpoints. Missing bases fail explicitly.

Path-based plans include every registered check whose entry point matches a changed path exactly after separator normalization. Matching is case-sensitive. Even when a filename rule selects a domain first, the plan records the direct entry reason and appends any missing owners in registry order. This final pass preserves existing recommendations and unresolved paths without expanding additional domains. A restricted owner stays blocked. Review affected contracts for dependencies beyond these recommendations.

Path-based plans include a `featureMatches` array. An exact, case-sensitive source path in the [spending import catalog](../scripts/verification/features.json) adds a row per rule with its specification anchor, contracts, check IDs and any manual procedure. For example, `apps/api/src/services/spendingCsvParser.ts` resolves AMOUNT, DATE and PARSE, adds `verify:spending` once and retains all 15 core fallback checks. A manual match such as [CHOICE](specs/spending.md#spend-choice-001) links the [isolated procedure](#isolated-import-and-drawer-acceptance). A database recommendation stays in `blockedChecks` and requires its separate procedure. No mapped target runs during planning.

When `featureMatches` is nonempty, read `checkGroups.catalog` first for local check IDs, blocked IDs and manual procedures. `checkGroups.fallback` lists all remaining local and blocked IDs, including explicit selections and checks for other paths. Review their reasons before deciding what to run. Each ID appears once in the summary. The full `checks` array keeps its original order. A fixture-only edit uses ordinary selection and has no summary.

Only validated source matches clear corresponding unresolved paths. Existing checks, reasons and baseline commands remain. For a rename, review both paths even after correcting the catalog. An unknown old path can still cause exit 2. Registry errors, stale effect reviews or invalid pilot metadata disable all matches and cause exit 2. Review changed audited sources and reconcile their fingerprints before relying on the enriched plan. Exit 0 establishes planning success only. Pathless plans, explicit execution and hosted CI selection remain separate.

Run the same fixed CI checks locally with `corepack pnpm verify:checks -- run --profile core`. A single reviewed check can be selected with `run --check <id>`; repeat that option for multiple IDs. `--json` returns versioned results with captured child output. The runner validates the whole selection before execution, stops after the first failure, and reports remaining checks as not run. Exit codes are 0 for complete success, 1 for executed failure/timeout/cancellation, and 2 for invalid input, stale review, unresolved coverage, or missing prerequisites.

Batch related registered local fixtures to reduce repeated startup, for example `corepack pnpm verify:checks -- run --check verify:holdings --check verify:dashboard`. Bare check IDs elsewhere in this runbook use this runner when classified as audited local fixtures; disposable database, live and operator commands retain their effect-specific procedures. Focused iteration does not replace final required checks or the current full CI. A stale audit is a blocker: review/reconcile through the owning procedure without direct-execution bypass, automatic refresh or non-Markdown audit edits outside authorized scope.

For continuation and localized fixes, follow [evidence reuse](project-workflow.md#shared-task-bootstrap) and [focused rechecks](project-workflow.md#validation), including one final applicable batch after substantive content is ready. Keep each successful result's inputs/coverage, then rerun affected checks and downstream dependents. The runner stops on failure, so remaining checks reported as not run still need execution; they have no reusable success result. Changed shared inputs or uncertain coverage warrant a broader selection. This does not alter runner behavior, effect audits, input fingerprints, final code checks or hosted CI requirements; live/operator retries retain their owning reconciliation and authorization procedure. The [documentation-only delivery endpoint](operations/project-workflow-procedures.md#documentation-only-delivery-endpoint) limits agent tracking, not checks enforced by CI.

Complete builds before running the fixture batch. Deployment publication fixtures read and temporarily manage `apps/web/dist`; running them concurrently with Vite output cleanup can produce a local artifact race rather than a valid application regression result.

Only audited local-fixture checks can run through this entry point. Database, live, operator, and unreviewed entries remain discoverable but cannot execute, including through explicit selection. Registry metadata is not an OS security boundary: the runner filters inherited credentials/preload settings and uses fixed Node argument arrays, but does not isolate filesystem or network access. Review entry points, imported code, dynamic bundles and subprocesses before changing effects or manually updating review fingerprints. New dependencies in the reviewed source scopes and changed command definitions invalidate review. There is no approve-all or automatic refresh command.

The fixed core preserves the original health, holdings, dashboard, trend, time-policy and deployment checks, and adds auth, account access/client isolation, transaction idempotency/timeline/cash legs, snapshots, backup fixtures and session reads. Fixtures do not establish real database, AWS, or authenticated browser acceptance. Other checks remain required when affected; use their owning procedures.

`verify:tooling` compiles verification types and runs regression fixtures. `verify:tooling-fixtures` runs the same fixture body after a separate root typecheck; standalone tooling retains compilation. The runner validates the whole fresh registry once per ordinary run before any child, including exact selection identity, and preserves separate child processes and fail-fast results. `verify:ci-policy` checks conservative CI selection/event discovery and workflow wiring; `verify:input-evidence` checks scoped input snapshots and versioned evidence with synthetic Git/task fixtures. `corepack pnpm verify:docs-tests` checks document-checker fixtures, and `verify:docs` validates offline maintained links/anchors, skill YAML name/description metadata, explicit root-script examples and new-plan metadata. All four repository skills are maintained sources; skill names must match their directories. This is a basic metadata/reference check, not a full client-schema or behavioral acceptance test. Draft plans may name future commands. Semantic consistency and deployed state still require evidence review. The documentation policy lists maintained sources and grandfathered plans; new plan files need a status and maintained-contract link. Exact exceptions require a reason/removal condition and fail once unused.

Full CI runs root lint/typecheck/build, docs fixtures, then one runner selection combining CI-policy/tooling-fixtures/input-evidence/docs/coding-environment checks and the fixed 15-check core. The CI `build` job remains always triggered and classifies changes before dependency installation. A proven complete nonempty change set of root `README.md` or Markdown beneath `docs/` skips hosted validation, builds and TEST publication with an explicit summary. Instructions (including nested `AGENTS.md` and `SKILL.md`), hidden/private/unsafe paths, executable/configuration changes, mixed/unknown/empty paths, missing history and manual validation use full validation or fail. The separate deployment classifier also skips publication for Markdown instructions/skills anywhere and known coding-client configuration; their full CI remains required. Code and CloudFormation/runtime/build inputs, including mixed changes, retain release handling. Local documentation checks/review remain required. Local changed-path recommendations are separate hints. `verify:ci-policy` covers the dependency-free native Node entry point, event discovery, both allowlists and both workflow gates. See [TEST validation](test-auto-deployment.md#release-contract).

Optional `run --task <existing-id>` records actual per-check input evidence without skipping checks or starting/expanding tasks. Registry version 2 supplies deliberately broad scoped definitions only for tooling-fixtures and coding-environment; version 1 has no scoped definitions and unknown versions fail. Effect audits must remain current regardless of input hashes. [Version-2 handoff operations](operations/coding-environment.md#opt-in-version-2-evidence) owns schema, currency, fallback and immutable-baseline rules. Runtime client/provider/model observations never enter input hashes or policy selection.

Classify by behavior, not command name. Local ports do not isolate the shared TEST database. Existing authorization persists within its scope.

| Class | Examples and effects | Boundary |
| --- | --- | --- |
| Local fixtures/build | Focused synthetic checks, typecheck/build | No live data/credentials |
| Disposable PostgreSQL | spending/education DB checks, snapshot SQL fixtures | Isolated loopback database only |
| Live reads/local output | snapshot audit, purpose read-path check, Kernel dry-run (may fetch providers) | Confirm TEST target; protect ignored output |
| Live identity/operational writes | API-error smoke creates Auth sessions and persists observations | Scope must cover those effects; close only its sessions; not browser acceptance |
| Attempted financial write | transaction-hotfix smoke sends duplicate-create probe | Expected rejection does not make it read-only; prefer isolated verification; requires applicable test-write authorization |
| Operator mutation | apply-schema scripts, repair apply/fix, role SQL, manual backup, deploy/bootstrap/register | Separate applicable authorization, reviewed target/backup, existing locks and verification |

Schema application is never an implicit prerequisite to running routine checks against shared TEST. Read repair command examples as operator references requiring explicit authorization; reviewing a dry-run alone does not grant it. Push scope covers configured automatic deployment checks, not arbitrary live smoke mutations. For operations follow [Project Workflow](operations/project-workflow-procedures.md#delivery-scope-and-workflow) and the [TEST contract](test-auto-deployment.md).

## Backup precision verification

Run `verify:backup` and `corepack pnpm verify:backup-precision-db` for format-8 changes. The DB check uses only a disposable loopback cluster and synthetic records, not project credentials. It validates the new migration/RPC path and exact numeric round-trip; it is not a full ledger restore rehearsal.

Snapshot scope regression is included in `verify:portfolio-trend`. It injects synthetic service reads, covers omitted/investment/daily-expense/legacy-education scopes with trend/pagination/comparison flags, ordering/latest limits and cache bypass, and performs no live reads or writes. `verify:loading` separately verifies history-cache identity, deduplication and invalidation.

For the current-format full-schema/full-table synthetic recovery rehearsal, run `corepack pnpm verify:backup-restore-db`. It uses two databases in a temporary loopback PostgreSQL cluster, real migrations and exporter, gzip/CLI decoding, exact re-export equality, Auth dependency rejection and late-failure rollback. It performs no cloud or shared TEST access; external recovery dependencies remain separately unverified.

## Password navigation regression

During authenticated acceptance, follow Settings -> Change login password without reloading the page. The change-password form must render immediately; returning to the dashboard must render the ledger again. Forced temporary-password sessions remain restricted before private providers mount. Inspect forms without entering/submitting credentials; actual password changes require the user's handoff.

### Instrument activity

Run `verify:instrument-active` for local fixtures covering activity defaults, invalid input, retained inactive transaction references, and automatic quote exclusion/re-enable behavior. `verify:backup` covers explicit false preservation and version-10 activity default compatibility. These checks do not contact shared databases. Migration `20261101100000_instrument_active.sql` was applied to TEST under separate authorization; see the [dated application evidence](releases/2026-11-01-manual-testing-follow-up.md). Consult current release evidence for application deployment and migration-registration status.

## ESLint

Run `corepack pnpm lint` before typecheck/build for code changes. CI uses the same root flat configuration. Change-based recommendations include lint; the fixed core runner profile does not execute it.

All maintained JavaScript/TypeScript receives syntax checks. Type-aware Promise checks cover the four workspace source trees; React source also receives Hooks checks. Standalone tooling outside existing TypeScript projects has no compiler undefined-name or typed Promise coverage. JavaScript runtime globals are scoped separately from TypeScript types. SQL, YAML, HTML, CSS, Markdown, generated output, and ignored private temporary folders are outside ESLint coverage.

`corepack pnpm lint:fix` is a local opt-in; review explicit file scopes with `--fix-dry-run` before applying fixes. CI never fixes files. Formatting is outside this configuration. Exceptions require the smallest named rule directive and an English technical reason; temporary exceptions need a removal condition. Do not weaken rules or hide source to obtain a passing result.

## Market acquisition and recovery verification

Run reviewed `verify:source-archive` alongside FundRock provider/ingestion and snapshot availability/calculation/catchup checks for the November 27 change. Its HTTP and S3 transports are synthetic; no AWS credentials or live writes are used. Bilingual actual-NAV-date formatting is covered by `verify:i18n-phase3`. The separate read-only backlog tool and apply boundaries are described in [source evidence operations](operations/market-data-source-archive.md); it has no apply mode. Missing weekday security prices are not automatically classified as holidays.

Run `verify:price-acquisition`, `verify:snapshot-availability`, `verify:price-recovery`, and `verify:valuation-client` through the reviewed fixture runner. `verify:price-acquisition-db` uses a disposable loopback PostgreSQL cluster and all migrations; it does not use shared credentials. Also run affected provider/ingestion, dashboard/holdings/account, trend/monthly, snapshot catch-up/revision/signed-snapshot, time-policy, backup and full restore checks, then lint/typecheck/build. Scenarios include partial HTTP failure, deadlines, lease expiry, unchanged versus corrected inputs, invalidated headers, weekday missing prices, actual weekend cash changes, strict-mode request replay, carried principal, and incomplete month boundaries. Real-login acceptance remains separately required at the five maintained viewports; these fixtures do not certify deployed behavior.

## Same-date Kernel NTA verification

Run the reviewed Kernel fixture through `verify:checks`, then disposable `verify:kernel-price-estimation-db` and `verify:backup-restore-db`, plus backup, availability, snapshot, monthly and time-policy fixtures. The same-date migration is additive and is not applied to TEST by these checks. The default operator preview performs live TEST/provider reads and writes ignored local evidence only; `--migrate` and `--apply` are separate operator mutations requiring explicit manifest review and authorization. See [repair procedure](operations/kernel-nta-repair.md#same-date-repair). This task's visual acceptance is user-waived (2026-11-06), never passed.

## Independent Kernel anchors (local verification)

Run the reviewed `verify:kernel-price-estimation` fixture through `verify:checks`, plus `verify:kernel-price-estimation-db`, `verify:backup`, and `verify:backup-restore-db` under their effect-specific procedures. Kernel fixtures cover independent API save, pending intervals, delayed/amended reference publication, stale root/target announcements, idempotent/concurrent saves, manual/precision protection and local adoption preparation. The disposable full-schema restore covers pending roots, exact nullable references, source precision, snapshot invalidation/revision and all allowlisted tables. Add affected holdings/dashboard/account/trend/monthly/snapshot revision checks and lint/typecheck/build. These do not connect to TEST or apply its migration. The user explicitly waived visual acceptance on 2026-11-04 for this independent-anchor change, including maintenance text/status changes; record user-waived, not passed. No browser checks are claimed, and future UI work retains the normal real-login/five-viewport procedure.

## Account creation button regression

With the local web server running, open [the isolated account creation fixture](http://127.0.0.1:5181/fixtures/account-create.html). It mounts the actual AccountCreateWorkspace with a local submission counter and no API/auth clients. It is a Vite development fixture, not a production build entry or authenticated acceptance substitute.

Click Next twice: review must appear with Simulated submissions still 0. Click Confirm creation once: the counter becomes 1. Reload, use Enter from the name input, enable the empty opening field, return to basic information and use Enter again: the opening step must remain reachable with counter 0. Never exercise this regression against shared account creation.

The regression protects against React reusing an advancing button as a submit button during the native click default action. Advance and confirm controls have distinct keys, and advancing cancels the click default action. Run corepack pnpm exec tsx apps/web/verify-interface-workflows.ts for statement response-loss and definitive-rejection fixtures; these use synthetic local inputs only.

### Isolated import and drawer acceptance

Development-only `/fixtures/import-workspace.html` and `/fixtures/drawer.html` mount real components with synthetic in-memory clients and deterministic discard controls. Unexpected fetches throw; inspect displayed counters. Import scenarios cover duplicate choices, response loss/recovery, rejection, expiry, malformed input, viewer and revoked access; verify selected-file retention after cancelling a history switch. For [duplicate choices](specs/spending.md#spend-choice-001), open `?scenario=normal`, verify the candidate starts skipped, explicitly keep it and confirm two rows. In `loss`, check one attempt and locked choices, then explicitly retry and expect two attempts with Exact retry true. In `lost-after-save`, expect a committed result after one attempt. Require zero network calls throughout.

Drawer scenarios cover dirty dismissal, pending close, failed/successful saves, focus restoration and revocation. Never substitute shared clients. These fixtures are not production entries or authenticated acceptance.

## Custom investment groups verification

Run reviewed local fixtures verify:investment-groups, verify:investment-group-api and verify:investment-groups-client through verify:checks, plus affected dashboard, holdings, auth/account access, backup, instrument activity, valuation/session and loading fixtures. New group DB verification (verify:investment-groups-db) uses only a disposable loopback PostgreSQL cluster and synthetic data; it must never fall back to shared TEST. The full backup restore check covers format 16 and exact purpose revisions. Run lint/typecheck/build, core fixtures, verify:docs and diff review. Browser acceptance remains separate: real user login/readiness, both themes and all five viewports, with no synthetic shared-data mutations. Missing shared schema blocks acceptance and does not authorize migration.

## Phase 2 isolated internationalization checks

Run verify:i18n-phase2 and verify:i18n-phase2-client through the reviewed runner alongside all three foundation checks, group/API/client checks, auth/session reads and interface-workflow fixtures. The first checks resource mutations, safe descriptors, shared parser compatibility and stable navigation; the second combines real React server rendering with stateful event-handler fixtures. Mock hooks establish handler/state contracts, not browser focus or authenticated acceptance.

The DEV-only [Phase 2 fixture](http://127.0.0.1:5181/fixtures/i18n-phase2.html) mounts real login/recovery/change-password, shell, instruments entry, manager/editor and shared controls. It intercepts every fetch, supplies synthetic config/auth/API responses, replaces sessionStorage with a per-document in-memory map and never delegates to live transport. No actual session is installed in the real app. It records only method/path and synthetic group bodies; auth bodies are excluded. Never enter real credentials. Use its response-mode selector for read failure, delay, status errors and response loss; theme changes affect only the local DOM. Optional URL parameters page, role=viewer, forced, empty and instrumentFailure select isolated scenarios. Auth visual checks additionally support compact=1, language=en or zh-CN, theme=light or dark, page=/session with sessionFailure=403 or 503, and sessionLoading=1. mode=delay with delay=<milliseconds> delays the exercised request without delaying synthetic bootstrap/session restoration. Fixture route rendering follows the memory-router location, including post-password login feedback. Use localhost for an origin separate from the real 127.0.0.1 app; no existing shared session is read or changed. The normal production build has no fixture entry.

Inspect retained drafts/members/errors/pending writes, exact original revisions, zero switch-only requests, dirty/busy departure, focus containment/return and topmost Escape. Native discard confirmation blocks browser interaction and uses browser tooling subject to its native-dialog support; beforeunload copy is browser-controlled. Use the normal real-login procedure for authenticated read-only shell/group acceptance, without saving/deleting or changing passwords. Fixture screenshots and synthetic sessions do not fulfill that gate.

## Phase 3 investment language fixtures

Open the separate DEV entry at `http://127.0.0.1:5181/fixtures/i18n-phase3.html`. It mounts the real investment pages with document-local storage and intercepts every API request. Response modes include pending writes, response loss, partial openings, invalid balances and password gate rejection. Use the request counters to verify language switches and use synthetic values. See [Phase 3 evidence](releases/2026-11-10-ui-internationalization-phase-3.md) for executed checks and browser limits.

## Language-menu refinement acceptance

Use the [execution evidence](releases/2026-11-27-language-menu-and-bilingual-ux.md) to distinguish isolated checks from new real-login acceptance. Historical Phase 5 waivers do not apply. Keep production data read-only; use existing isolated Phase 2/3/4/import fixtures for drafts, writes, restrictions and failures. Fixture toolbars/overlay controls are synthetic test aids, not production entries.

At all five required viewports, inspect Chinese/English and light/dark, desktop expanded/collapsed navigation, mobile header/navigation, standalone auth/failure headers and representative count/error/title surfaces. Also inspect 820/821px ownership. Confirm one visible production entry and no ordinary-overlay control/blank space. Open the menu with Enter/Space or ArrowDown, move with arrows/Home/End, select, Escape-return and Tab/Shift+Tab-exit; check outside dismissal and popup bounds. Opening mobile navigation must close the popup, keep its header inert and focus the navigation close control. Closing navigation returns to its opener; the language trigger becomes usable again.

Native-select fallback is covered by isolated rendering/handler checks; supported browsers exercise native popovers. Verify stored-English first render, Chinese default, invalid/denied storage, unchanged runtime config precedence and absence of diagnostic fixture entries in the ordinary build. Compare ordered synthetic request logs before/after each switch, separating due polls, and preserve exact drafts/revisions/tokens/uncertain outcomes. Forced-password title fixtures use synthetic restricted sessions; they do not certify real-login acceptance or authorize credential changes.

For fixed presentation samples, Phase 3 accepts counts=1 or counts=2 for warning/member grammar without changing valuation numbers. Phase 4 accepts validation=spendingSign or validation=amountFormat for fixed reason-only synthetic spending-save failures. Its labeled F8 fixture shortcut invokes the global language setter without moving focus, including inside an ordinary drawer; it adds no production entry and does not weaken the focus boundary. Actual validators and serialization remain verified by the API-to-client checks.

## Chart colors and linked identification

Run the reviewed local checks together: `corepack pnpm verify:checks -- run --check verify:distribution-client --check verify:chart-presentation`. The first covers deterministic identity/collision/overflow allocation and real-component preview, focus, pin, Escape, removed IDs, loading and invalid totals. The second resolves both theme declarations for critical mark/text contrast and renders real chart/tooltip callbacks to check principal geometry, per-instance gradients, exact spending decimals and unchanged drill-down payloads. Bundled chart primitives and hooks are controlled test boundaries; these checks do not establish native browser or authenticated acceptance.

The isolated DEV loopback Phase 3 fixture accepts `distributionScenario=collisions|primary|dense|single|empty|zero|invalid|negative|suppressed|remove`. Dense supplies 24 non-cash rows plus cash; repeated normal dashboard refreshes change rank/value with stable IDs, and remove drops the first ID after refresh. Both distribution tabs and account panel use the same scenario. Existing trend cases cover carried/current points and account detail; `gain=green_positive` selects the alternate preference. Phase 4 accepts `chartScenario=populated|empty|no-tags|no-months` for multi-currency, exact-decimal, zero/refund-heavy and long-tag cases. All transport remains intercepted without live fallback.

Inspect both themes/languages, primary and overflow adjacency, complete long lists, tiny-sector alternatives, pointer/focus/pin conflicts, native Space/Enter/Escape, independent panels and tab reset. Check principal/legend resolved color matching, tooltip placement/readability and spending chrome/tag contrast; compare request counters before and after presentation-only interaction. Color-vision simulation and actual touch require separate evidence. Complete real-login read-only Dashboard/account/spending acceptance at all five maintained viewports under the existing procedure; synthetic rendering does not replace it.

## Isolated rebuild fixtures

`verify:fl-targets`, `verify:fl-resources` and `verify:fl-delivery` run through the reviewed runner with synthetic targets/transports only. They cover namespaces, inherited-target rejection, late handoff/stage proofs, real adapter request/ownership logic, held templates/dependency graphs, creation/lock/publication failure boundaries and metadata inventory. `verify:log-retention` executes the actual inline helper in a VM with fake AWS/HTTPS modules, including existing-group ownership checks. No cloud credentials, real database or application runtime calls are needed.

`verify:fl-inventory` is live-read operator work and cannot run through the local runner or deterministic CI. It reads resource metadata only after independently verifying the new AWS target; use the [runbook](operations/fl-test-rebuild.md#r3-disconnected-resource-preparation) and separate authorization. Offline fixtures do not establish IAM qualification, provisioning, restore, login, jobs or browser acceptance.
