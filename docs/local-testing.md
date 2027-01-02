# Local Testing

The maintained `test` branch targets isolated TEST; `main` targets PROD. Use the current [deployment contract](deployment.md#current-isolated-deployments) and operator-provided TEST settings for connected local work. Historical disconnected rebuild instructions apply only to that preparation phase; never reuse old database, authentication or secret settings by assumption.

**Contents:** [Prerequisites](#prerequisites) · [Configuration Checks](#configuration-checks) · [Start Frontend](#start-the-frontend) / [API](#start-the-api-locally) · [Test Auth And Roles](#test-auth-and-roles) · [Mobile investment fixtures](#mobile-investment-fixtures) · [Authenticated browser acceptance](#authenticated-browser-acceptance) · [Local auth-bypass](#existing-local-auth-bypass-mechanism) · [Common Failures](#common-failures) · [Validation](#validation) · [Spending imports](#spending-imports-local) · [Loading & account detail](#loading-and-account-detail-verification-2026-10-12) · [Command effects & verification entry point](#command-effects) · [ESLint](#eslint) · [Isolated import & drawer acceptance](#isolated-import-and-drawer-acceptance) · [Feature verification history](releases/feature-verification-history.md)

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

<a id="spending-imports-local"></a>

## Spending imports

Run `verify:spending`, `verify:spending-db`, `verify:time-policy`, `verify:backup`, then typecheck/build. Parser tests use anonymous fixtures for every bank/encoding pair, malformed input, explicit CN/NZ dates, signs and classification. Storage tests mock AWS boundaries and exercise version pinning/failures. The database test uses an isolated loopback PostgreSQL cluster with the actual old/new migrations, no deployment credentials or personal files. It checks empty-table guards, atomicity, retries, concurrent duplicates, exact totals, undo, RLS, and backup restoration. Windows PostgreSQL is discovered under Program Files; SPENDING_TEST_PG_BIN can override it.

The web entry is `/daily-expense?tab=spending`; existing investment account flows remain at `?tab=accounts`. Verify upload/encoding retry, invalid rows, duplicate keep/skip, import confirmation/history/undo, manual entries, bulk tags/classification, multi-currency charts and drill-down. BNZ 01/02/26 must display 2026-02-01. Refunds reduce spending in their own transaction month; transfers/review remain excluded. Test fixtures only in an isolated environment.

Start the normal local API and web app. Functional testing requires a compatible backend schema. Test the historical empty-table guard only in the disposable cluster. Do not clear shared tables or apply live migrations for verification. Keep authentication enabled. The user must log in and confirm the target page is ready before browser inspection. Check the [five required viewports](#authenticated-browser-acceptance); tables scroll while filters/drawers/actions fit.

Actual storage checks require STATEMENT_BUCKET_NAME, its deployed lifecycle/CORS configuration, and PutObject/GetObject/GetObjectVersion permissions. CSV/PDF uploads use signed POSTs; confirmation copies validated versions to retained keys. No personal statements are uploaded for verification. Shared test schema/API must be released together; do not apply the breaking schema change solely to test an unreleased local UI against the old deployed API.
Historical acceptance scope is recorded in [local verification observations](releases/test-release-history.md#historical-local-verification-observations).

Spending suffix/cancellation changes: run verify:spending, verify:spending-db, verify:backup, verify:time-policy, typecheck and build. Database verification uses an isolated local PostgreSQL instance with synthetic records, including legacy migration and cancel/commit concurrency. Authenticated UI acceptance must cover the [five required viewports](#authenticated-browser-acceptance) after the user logs in: own/counterparty filters, literal description search, preview/history counts, cancellation, zero/last-page pagination, and horizontal table scrolling.

## Loading and Account Detail Verification (2026-10-12)

Run `verify:session-reads` for concurrent session restoration and private reads. It bundles the real browser clients with isolated storage and controlled HTTP responses, covering settings, accounts, transactions, balances, session/access invalidation and transport/scope error classification without live access. During real-login acceptance, compare first reads after reload with in-page refresh and inspect the transaction balance drawer without saving. A successful HTTP response may still be rejected by client invalidation; record both outcomes. See the [first-read investigation](plans/2026-11-02-first-read-investigation.md).

Run `verify:loading` for bounded read retries, cancellation, read deduplication, cache bypass, and user/write invalidation. Also run account-detail, account-secrets, dashboard, holdings, portfolio-trend, transaction-table, dashboard-quote-timeout, API-error-logging, typecheck, and build checks.

The additive batch-price function is delivered in `202610120002_loading_performance.sql`. Schema application is separately authorized operator work, not a validation step.

Historical acceptance scope is recorded in [local verification observations](releases/test-release-history.md#historical-local-verification-observations).

## Command effects

### Verification entry point

For [selective TEST publication](test-auto-deployment.md#selective-application-publication), run `corepack pnpm verify:checks -- run --check verify:ci-policy --check verify:fl-delivery --check verify:fl-resources`. These offline checks exercise synthetic Git histories, job wiring, release decisions, media types and cleanup. Hosted job timing, actual cache responses, permission effectiveness and accepted releases require separate authorized TEST evidence.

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

`verify:tooling` compiles verification types and runs regression fixtures. `verify:tooling-fixtures` runs the same fixture body after a separate root typecheck; standalone tooling retains compilation. The runner validates the whole fresh registry once per ordinary run before any child, including exact selection identity, and preserves separate child processes and fail-fast results. `verify:ci-policy` checks conservative CI selection/event discovery and workflow wiring; `verify:input-evidence` checks scoped input snapshots and versioned evidence with synthetic Git/task fixtures. `corepack pnpm verify:docs-tests` checks document-checker fixtures, and `verify:docs` validates offline maintained links/anchors, skill YAML name/description metadata, template/index/product-spec acceptance structure, explicit root-script examples and new-plan metadata. All nine repository skills, the specification index, both templates and the skill maintenance record are maintained sources; skill names must match their directories. This is a basic metadata/reference check, not a full client-schema or behavioral acceptance test. Draft plans may name future commands. Semantic consistency and deployed state still require evidence review. The documentation policy lists maintained sources and grandfathered plans; new plan files need a status and maintained-contract link. Exact exceptions require a reason/removal condition and fail once unused.

Full CI defaults (`test_fast_feedback: 'false'`, used by PRs, `main`, PROD and manual dispatch) run root lint/typecheck/build, docs fixtures, then one combined runner selection combining CI-policy/tooling-fixtures/input-evidence/docs/coding-environment/FL checks and the fixed 15-check core. Enabled automatic `test` pushes opt into the TEST-only fast-feedback lane (`test_fast_feedback: 'true'`): running the four source-only preflight checks (`verify:ci-policy`, `verify:fl-targets`, `verify:fl-resources`, `verify:fl-delivery`) before lint/typecheck/build, then the remaining four explicit checks plus the 15-check core after build (executing each obligation once) and deriving completion evidence from observed passing step outcomes and runner JSON reports. The CI `build` job remains always triggered and classifies changes before dependency installation. A proven complete nonempty change set of root `README.md` or Markdown beneath `docs/` skips hosted validation, builds and TEST publication with an explicit summary. Instructions (including nested `AGENTS.md` and `SKILL.md`), hidden/private/unsafe paths, executable/configuration changes, mixed/unknown/empty paths, missing history and manual validation use full validation or fail. The separate deployment classifier also skips publication for Markdown instructions/skills anywhere and known coding-client configuration; their full CI remains required. Code and CloudFormation/runtime/build inputs, including mixed changes, retain release handling. Local documentation checks/review remain required. Local changed-path recommendations are separate hints. `verify:ci-policy` covers the dependency-free native Node entry point, event discovery, both allowlists and both workflow gates. See [TEST validation](test-auto-deployment.md#release-contract).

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

## ESLint

Run `corepack pnpm lint` before typecheck/build for code changes. CI uses the same root flat configuration. Change-based recommendations include lint; the fixed core runner profile does not execute it.

All maintained JavaScript/TypeScript receives syntax checks. Type-aware Promise checks cover the four workspace source trees; React source also receives Hooks checks. Standalone tooling outside existing TypeScript projects has no compiler undefined-name or typed Promise coverage. JavaScript runtime globals are scoped separately from TypeScript types. SQL, YAML, HTML, CSS, Markdown, generated output, and ignored private temporary folders are outside ESLint coverage.

`corepack pnpm lint:fix` is a local opt-in; review explicit file scopes with `--fix-dry-run` before applying fixes. CI never fixes files. Formatting is outside this configuration. Exceptions require the smallest named rule directive and an English technical reason; temporary exceptions need a removal condition. Do not weaken rules or hide source to obtain a passing result.

### Isolated import and drawer acceptance

Development-only `/fixtures/import-workspace.html` and `/fixtures/drawer.html` mount real components with synthetic in-memory clients and deterministic discard controls. Unexpected fetches throw; inspect displayed counters. Import scenarios cover duplicate choices, response loss/recovery, rejection, expiry, malformed input, viewer and revoked access; verify selected-file retention after cancelling a history switch. For [duplicate choices](specs/spending.md#spend-choice-001), open `?scenario=normal`, verify the candidate starts skipped, explicitly keep it and confirm two rows. In `loss`, check one attempt and locked choices, then explicitly retry and expect two attempts with Exact retry true. In `lost-after-save`, expect a committed result after one attempt. Require zero network calls throughout.

Drawer scenarios cover dirty dismissal, pending close, failed/successful saves, focus restoration and revocation. Never substitute shared clients. These fixtures are not production entries or authenticated acceptance.

## Historical feature verification notes

Dated feature-specific verification write-ups (i18n previews, account visibility, education reserve, investment overview, API error tracking, Kernel NTA, investment groups, chart colors, and isolated rebuild fixtures) are archived in [feature verification history](releases/feature-verification-history.md). Use `corepack pnpm verify:checks -- plan --changed` and [Verification entry point](#verification-entry-point) for current check discovery.
