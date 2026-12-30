# Implement observed market sessions

**Status:** Approved on 2026-12-27 alongside the [design](../specs/2026-12-27-market-sessions-design.md). Local implementation started on 2026-12-27. [Issue #161](https://github.com/bluewuxi/family-ledger/issues/161) tracks implementation separately from [#160](2026-12-22-investment-market-calendars.md).

**Baseline:** Local `task/market-sessions` created from `main` at `e27561217d9ce6c6633ee3515a5fc13a0f286da4`. The starting tree was clean. The initial rollout covered TEST comparison. The owner separately authorized [PROD publication](https://github.com/bluewuxi/family-ledger/actions/runs/52405640412) before the December 30 assessment. Financial activation and historical repair remain outside scope.

## Outcome and constraints

Replace annual closure updates with replayable evidence on six venues. A missing daily close on an open venue can use a prior price without concealing a provider incident. Preserve [formal eligibility](../specs/market-data-and-snapshot-recovery.md#formal-snapshot-eligibility), [business dates](../time-policy.md), scoped access and historical versions until a dated switch. Do not add a calendar crawler, monthly schedule, paid feed, direct NZ investment workflow or changes to Kernel formulas. The trade-off is an evidence store and bounded rechecks in exchange for less annual maintenance and fewer blocked valuations.

Follow the [architecture](../architecture.md). Shared code decides eligibility from explicit inputs, jobs acquire and reconcile, the API enforces permissions and the web client presents server decisions. Recheck the baseline, applicable AGENTS files, contracts, verification registry and current authority at implementation entry. Record each step's revision, fixtures, outcomes, findings and remaining gates under [evidence](#evidence) in this plan.

## Implementation sequence

### December 30 comparison trial

The owner approved the history-based decision matrix and TEST delivery on `task/session-predecessor` from `test` at `475b347`. Keep #161 open. Preserve the annual calendar for valuation, snapshots and fund publication. No PROD release, policy change or historical repair.

1. In [session comparison](../../apps/jobs/src/services/sessionComparison.ts) and [price recovery](../../apps/jobs/src/services/priceRecoveryService.ts), stop on primary activity. Otherwise try the secondary, check the previous trading date in each history and infer closure on the first eligible pair after the publication window. Keep the raw cache diagnostics and leave independent proof fields empty.
2. Verify each decision against the annual calendar without feeding that comparison into valuation. Use the [existing schedule](../deployment.md#scheduled-jobs) to retry unresolved checks only. Test the December 24, 28 and 29 sequence, unavailable feeds, a delayed primary, failed retries and unchanged financial state. Run the verification below and obtain independent review.
3. Use the [TEST release gates](../test-auto-deployment.md#independent-changes) for the reviewed commit. The owner separately authorized updating and registering the TEST functions for saving and viewing results. Verify the exact Actions run and comparison policy. Evaluate later scheduled evidence separately from deployment.

### 1. Verify source identity and daily bars

- [x] Add deterministic tests first. Extend `packages/shared/src/yahooFinanceDailyBars.ts` and the jobs adapters in `apps/jobs/src/providers/`. Validate the [six mappings](../specs/2026-12-27-market-sessions-design.md#evidence-by-venue) and GBP through the relevant Yahoo paths. Keep index capabilities separate from ordinary security validation.
- [x] Add Eastmoney daily K-lines with explicit market IDs, unadjusted activity fields and bounded date queries. Preserve evidence for identity, provider-local date, range, empty versus failed response and retries. Keep the existing latest-quote contract. Validate Eastmoney security history separately before advertising it for recovery.
- [x] Extend `apps/jobs/src/services/marketClosePolicy.ts` with a verified London cutoff. Check UK, US and Auckland daylight saving, overnight timestamps and the regular cutoff on shortened days. Keep probes out of holdings and deduplicate repeated venue requests.

**Exit:** Reproduce the reference cases offline, including proxy controls, mismatched levels, sparse bars, duplicates, field swaps and network failures. Record the London cutoff basis and provider access constraints before enabling collection.

### 2. Persist and compare decisions

- [x] After step 1, separate venue identity from yearly coverage in `packages/shared/src/marketCalendar.ts`. Add a pure resolver using venue, date, prior evidence, observation times, rule version and optional reviewed override. Lock down the [decision table](../specs/2026-12-27-market-sessions-design.md#session-decisions) with fixtures before connecting any writer.
- [x] Apply a 30-minute regular-close delay assumption to absence only. Retain 06:10 and 06:30 Shanghai and require 15 elapsed minutes per pair. Reject repeated cache evidence and uncertified absence.
- [ ] Verify provider-specific freshness, independent observations and retry escalation in scheduled operation before activation.
- [x] With specific schema authority, prepare a forward migration under `supabase/migrations/` for current sessions, revision history, corrections, dated instrument gaps and effective policy. Enforce uniqueness, trusted writer access, RLS, revision checks and atomic invalidation. Update [data model](../data-model.md), `apps/jobs/src/services/ledgerBackupBundle.ts`, export and restore paths and the [backup contract](../operations/backup-restore.md). Version the format and validate older backups without inventing confirmed sessions.
- [ ] Integrate `apps/jobs/src/services/instrumentPriceIngestionService.ts` and `priceRecoveryService.ts` with existing [job windows](../deployment.md#scheduled-jobs). Run comparison mode with isolated decisions. Retain legacy request selection, NAV expectations, financial revisions and publication. Check cold start, missing predecessors, contradictory venue evidence, delayed retries and concurrent stale writers.

**Exit:** On synthetic data, re-export after restore preserves decisions, pending work and historical replay. Identical observations create no duplicate financial work. Record legacy versus proposed decisions and investigate every unexplained difference before switching.

### 3. Carry listed closes and reconcile late data

- [x] Exercise the [isolated listed price comparison](../../packages/shared/src/listedSessionPrice.ts) against the March correction, dated gaps, weekend continuity, conflicting mappings, missing FX and retry states. Keep the active valuation path unchanged.

- [x] After step 2, apply one price selection result in `packages/shared/src/snapshotAvailability.ts`, `apps/jobs/src/services/portfolioSnapshotGenerationService.ts`, recovery and the API's `priceAcquisitionService.ts`. Keep dated historical rules isolated. Update [recovery](../specs/market-data-and-snapshot-recovery.md) and [investment overview](../specs/investment-overview.md) for the effective policy.
- [x] Implement [listed price precedence](../specs/2026-12-27-market-sessions-design.md#listed-securities), scoped notices, 1–2, 3–5 and 6+ open-day thresholds and bounded retries. Preserve the original price date across weekends, holidays and contiguous suspensions. No price insertion on carry. Test exact conflicts, missing FX, corporate actions, stale identity, manual settings, resumption and outage exhaustion.
- [x] Queue revision-guarded recalculation for late closes, revised venue evidence and revoked confirmations. Trace dependent carries through the next actual price and dependent return comparisons. Reconcile account, family, history and monthly results with [authoritative arithmetic](../data-model.md#financial-values). Reject stale publication and protect pre-cutover dates.
- [x] Test a false inferred holiday with all security requests suppressed. Overlap later index histories through the next opening and follow-up review, including a fund-only venue. Confirm a late bar reopens recovery, reverses closure carry, revises joint days and triggers only the necessary recalculation. Keep failed rechecks visible across bounded runs.

**Exit:** Reproduce the March 1–5 correction example in the design. Check that pending inputs cannot masquerade as confirmed, retries continue for presumed gaps, and repeated replay leaves totals and financial revisions stable.

### 4. Resolve joint days without delaying NAVs

- [x] After step 2, pass the same dated sessions into `packages/shared/src/marketCalendar.ts`, `historicalNav.ts`, `apps/api/src/repositories/marketDataSourceRepository.ts` and `apps/api/src/services/snapshotCoverageService.ts`. Remove forward calendar dependence for activated dates. Preserve lag zero, optional underlying venues, deduplication, the Foundation grace period and pre-boundary replay.
- [x] Cover the [fund example](../specs/2026-12-27-market-sessions-design.md#fund-publication) with a US session still unknown at 19:00 Auckland. Keep the 20:00 collection independent. Test an unchanged document, an early or late verified NAV, a corrected joint date, delayed manual entry and estimate retry. Preserve Adminis restrictions and Foundation/Kernel evidence.

**Exit:** No false overdue or skipped collection while dates are uncertain. Reconciliation preserves T, actual/estimated type and the latest eligible basis without duplicate movement.

### 5. Expose controls and prepare a dated switch

- [x] After steps 3 and 4, extend sanitized `snapshotCoverage` and maintenance operations in `apps/api/src/services/marketDataSourceService.ts` and related routes. Specify request, response, stale revision and error contracts in [API](../api.md) and [auth](../auth.md#enforcement). Require admin authority for rechecks, impact previews and dated changes. Test direct calls, viewer denial and selected-scope redaction.
- [x] In `apps/web/src/pages/DataMaintenancePage.tsx` and typed locales, show market history, source outcomes, checked time, retries, suspension review and NAV state. Keep legacy reminders until activation.
- [x] Check warning inputs and access boundaries through the [coverage service fixtures](../../scripts/verify-snapshot-catchup.ts) and [API route fixtures](../../scripts/verify-auth-routes.ts). The user waived authenticated visual acceptance for #161.
- [x] Document comparison, recovery and retirement in [operations](../operations/project-workflow-procedures.md#jobs-and-market-data), [deployment](../deployment.md#scheduled-jobs) and [local testing](../local-testing.md). At activation retire future annual expiry logic only for covered new-policy dates. Retain legacy versions and the venue list used in configuration and backup validation.

**Exit:** No unresolved comparison or review findings. Record operational thresholds, cutover readiness and remaining approvals. No direct launch follows from this plan.

## Acceptance matrix

These are reference cases from the exploratory probes. Recreate deterministic fixtures and report fresh implementation results separately. Count verified daily activity independently of closing-price availability or point-level agreement. Preserve the regular close confirmation window.

| 2026 venue-local date | Venues | Expected | Cases |
| --- | --- | --- | --- |
| December 23 | All six | Open | 6 |
| December 19 | All six | Weekend | 6 |
| December 25 | NASDAQ, NYSE_ARCA, LSE, NZX | Closed after checks | 4 |
| October 1 | SSE, SZSE | Closed after checks | 2 |
| December 24 | NASDAQ, NYSE_ARCA, LSE, NZX | Shortened but open | 4 |

The previous 22 observations per source matched the calendar in a retrospective sample. The Arca probes used Yahoo XOI and Eastmoney SPX with SPY as a control. Verify the selected SPX pair explicitly. Do not count the proxy as independent proof of Arca trading. NZX and LSE point differences did not affect date presence. Prior probes do not establish scheduled access or latency.

Additionally simulate one and both feeds down, correlated stale successes, one valid bar after absence, venue-specific closure, invalid range, unresolved cutoff, same-day partial halt, split, resumed trading, migration rollback and daylight-saving transitions. Verify the Shanghai 06:00 boundary, original scheduled instant on retry, 06:10 collection, 06:30 snapshot and independent Auckland clock.

## Verification and release boundaries

For this documentation change run `corepack pnpm verify:checks -- run --check verify:docs`, inspect new files as well as the tracked diff and run `git diff --check`. For later implementation use the [reviewed runner](../local-testing.md#verification-entry-point). Extend its audited fixtures and reconcile changed fingerprints after effect review. Stop on stale or blocked checks. Run affected checks during development, then the full applicable batch on final inputs.

```powershell
corepack pnpm verify:checks -- run --check verify:market-data --check verify:time-policy --check verify:stock-etf-price-ingestion --check verify:price-acquisition --check verify:price-recovery --check verify:instrument-active
corepack pnpm verify:checks -- run --check verify:snapshot-availability --check verify:portfolio-snapshots --check verify:snapshot-catchup --check verify:fundrock-ingestion --check verify:kernel-price-estimation --check verify:backup --check verify:auth --check verify:valuation-client
corepack pnpm verify:checks -- run --profile core
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
git diff --check
```

Independently verify schema, rollback, revision guards and backup round trips only under the disposable loopback procedure. Use `corepack pnpm verify:snapshot-revision-db`, `corepack pnpm verify:price-acquisition-db` and `corepack pnpm verify:backup-restore-db` with synthetic data. Never substitute shared TEST or PROD. Require [independent review](../project-workflow.md#review) for financial and date changes and security and migration effects. For #161 only, the user accepted API evidence for warning conditions and waived the five-viewport check. Record visual acceptance as [user-waived](../operations/project-workflow-procedures.md#completion-reporting). Do not save shared edits to test controls.

Follow the [TEST release contract](../test-auto-deployment.md) and [PROD release contract](../prod-auto-deployment.md). For each environment independently, verify schema and compatible restore/read/write paths before enabling comparisons. Require real scheduled observations, reviewed discrepancies, a verified predecessor and an explicit effective date before switching. Never transfer TEST data to PROD. If evidence fails, halt activation or pause affected publication, preserve revisions and pending work, and assess rollback against legacy date coverage. Never silently reinterpret published dates or resume expired calendar rules. Any historical repair requires separate authorization.

## Evidence

### 2026-12-27 local implementation

Working tree on the baseline above. Step 1 and the pure resolver in step 2 support injected responses and explicit evidence. [History comparison](../../apps/jobs/src/providers/sessionHistory.ts) queries both feeds in primary order for comparison, coalesces identical requests within a batch and limits each range to 93 calendar days. This bound is a local request limit. It establishes no freshness guarantee. No security history capability, scheduler, current valuation, repair or persistence path is enabled by these probes. Yahoo GBP is checked for the London index. Eastmoney identifies an index by market and code and supplies no independent currency field in the selected K-lines.

The [FTSE UK Index Series ground rules, Appendix A](https://www.lseg.com/content/dam/ftse-russell/en_us/documents/ground-rules/ftse-uk-index-series-ground-rules.pdf#page=29) give 16:30 London time. The observation cutoff adds a local 15-minute margin, including on shortened days. Confirm real publication lag, access from the scheduled runtime, provider identity fields, rate limits, cache behavior, and independent Arca controls before enabling collection. Neither the uncredentialed endpoints nor synthetic tests establish such access. The accepted 30-minute allowance applies only to absent activity. Validate cache and retry behavior before operational use.

[Offline fixtures](../../scripts/sessionHistoryFixtures.ts) cover the 22 date-presence cases per provider separately from decision replay. Independent review identified missing Yahoo closes and unchecked observation instants. Reject empty placeholders and malformed histories and validate both observations against the same venue window. Accept dated activity without a close. Keep unknown evidence pending. At this checkpoint, scheduled comparison, activation, valuation integration, deployment and authenticated acceptance were pending.

Independent follow-up cleared both findings. All 22 synthetic cases per source passed. The 18 reviewed checks passed for Yahoo and Eastmoney providers, time policy, market data, stock/ETF ingestion, Kernel estimation, snapshot availability, price acquisition and recovery, portfolio snapshots, catch-up, documentation, tooling fixtures, trends, monthly summaries, dashboard, holdings and backup. Lint, typecheck and build passed. Vite reported a chunk above 500 kB. These checks do not establish live access or deployment.

### Local persistence and public history verification

On 2026-12-27 at 02:41 UTC, the updated jobs adapter made read-only requests from the local machine to Yahoo chart and Eastmoney historical K-lines. All 16 history requests returned HTTP 200. All 22 cases per provider matched the matrix (44/44). Both SPX proxies agreed on dates. A separate SPY history check agreed on December 23–25. The NZX duplicate collapsed to one local date. London and Auckland levels differed between sources. No holding, ledger, TEST or PROD data was used. Partial fields are covered synthetically.

The [local migration](../../supabase/migrations/20261227030000_market_sessions.sql) and [format 19](../operations/backup-restore.md#observed-sessions-format-19) support revision-guarded comparison. Both job services accept an optional bounded [comparison](../../apps/jobs/src/services/sessionComparison.ts). The ordinary runtime injects no targets, transport or writer. Scheduled latency, independence of negative observations, cache identity and thresholds remain unverified. Retrospective queries cannot establish them. Keep uncertified negative weekday evidence pending. This checkpoint used isolated comparison only.

After duplicate-field validation the 02:42 UTC repeat again matched 44/44. The accepted rule keeps the normal confirmation window. Open, high, low, close or positive volume can establish activity. Missing closes remain absent from investment prices. Fixtures exercise each field alone, empty records, conflicting duplicates, late observations and provider outages.

Local PostgreSQL 17 passed snapshot revision, acquisition and full recovery checks. All 64 migrations ran on a temporary loopback cluster with synthetic records. Format 19 restored and re-exported all 40 tables exactly, including a partial London record, policy, pending work and corrections. Migration and late restore rollback, concurrent stale writers, idempotent replay, pre-boundary protection, server privileges and active-admin checks passed. No shared migration was applied.

Independent review covered the local schema, backup, providers and job hooks. Follow-up verified fixes for downgrade and proxy conflicts, invalid confirmation times, missing references, retained comparison provenance, timeout isolation and partial-field duplicates. All 21 reviewed fixtures passed, including ingestion, recovery, permissions and deployment simulations. Lint, typecheck and build passed with the existing Vite size warning. The next gate is measured scheduled publication and cache behavior. No deployed writer, valuation switch or UI acceptance is claimed.

### Delay policy and local comparison

On 2026-12-27 from 07:59:09 to 07:59:30 UTC, the local read-only probe requested December 18–25 for all six venues from each provider using normal GET, identical GET and GET with Cache-Control no-cache. All 36 responses parsed. All six Yahoo repeats had the same Date and body as the first request, with Age 6–8 seconds. Yahoo advertised max-age 10 and stale-while-revalidate 20 seconds. Eastmoney returned no-cache with no Age. Its six immediate repeats had changed Date and body. All observed date sets stayed unchanged per source and venue. The weekend sample demonstrates different HTTP cache behavior only. No delayed repeat was performed. Origin independence, scheduled freshness and publication latency remain unverified.

Local fixtures veto negative evidence from reused, missing or malformed cache metadata. Neither Age zero nor no-cache certifies an observation. The service and SQL writer retain the classifications and require independent proof before inferring closure. The disposable recovery and acquisition checks passed with these guards.

Independent review cleared the cache veto and isolated listed-price comparison. Follow-up confirmed the exact manual winner delegates to existing rules, unsafe basis dates block carry and transient lookup failures remain retryable. All 21 offline checks, lint, typecheck and build passed. At that checkpoint the comparison had no valuation, repair or UI consumers.

The first check remains at 06:10 Shanghai and maintenance at 06:30. A delayed first observation moves eligibility to the later of 06:30 and first check plus 15 minutes. Require both observations at least 30 minutes after normal close and preserve earlier positive evidence. Store each provider's sanitized proof identifier with its revision. Never manufacture proof from a request timestamp. The default public transport supplies no attestation. Keep comparison and financial publication separate.

Local checks on the working tree at baseline `e275612` passed for the 30-minute boundary, early and repeated attempts, reused proof, an offset timestamp read back from PostgreSQL, a third healthy absence and late trading evidence reopening the date. Independent follow-up cleared the timestamp and repeated-observation findings. All 21 offline checks, lint, typecheck, build, disposable acquisition and full restore passed. No scheduler change, shared write or activation was performed.

### Step 3 local integration

The [shared decision](../../packages/shared/src/snapshotAvailability.ts) now runs in scheduled generation, atomic transaction plans, manual recalculation and the historical repair tool. The [March regression](../../scripts/verify-portfolio-snapshot-calculation.ts) uses two units. March 2–4 move from USD 20 to USD 21 after the late close of 10.50. March 5 stays USD 22 with a USD 1 change. The two intervening daily changes are zero. The other account receives no listing notices. The stored observations stay distinct from the carried values.

The [disposable migration checks](../../scripts/verify-backup-restore-db.ts) exercise session corrections, stale identities and leases, dated confirmation and revocation, exhausted acquisition, failed rechecks and the inclusive return boundary. The [recovery fixtures](../../scripts/verify-price-recovery.ts) distinguish suppressed dates from ongoing retries. The same dated status can revise a joint day. Wiring that result into fund publication timing belongs to step 4.

Independent review found and prompted fixes for retryable unresolved evidence, provider range padding, stale identity at completion, cached negative rechecks, pre-boundary holidays and trade ordering. The public transport cannot attest freshness, so it can reopen a date on positive evidence but cannot complete a negative recheck. Eastmoney security history remains unsupported. No policy row, scheduled comparison activation, shared database migration, deployment or authenticated browser acceptance is included.

### Step 4 local integration

The [publication calendar](../../packages/shared/src/marketCalendar.ts) uses current decisions for dates at or after the effective boundary. The [coverage service](../../apps/api/src/services/snapshotCoverageService.ts) keeps the fund valuation date separate from the latest completed snapshot. Independent review identified a moving valuation date and a boundary case. Retain the first outstanding Foundation valuation even when that date predates activation and a later publication day uses observed sessions. Preserve the legacy valuation exceptions on their original dates before activation. Unknown coverage cannot suppress collection.

The [joint session fixtures](../../scripts/verify-snapshot-availability.ts) use a short December window for partial coverage, one-sided closures, the grace threshold, duplicate venues and a corrected decision. The [coverage fixtures](../../scripts/verify-snapshot-catchup.ts) advance the reporting horizon across December 28–30 while retaining December 24 as T. The [snapshot cases](../../scripts/verify-portfolio-snapshot-calculation.ts) distinguish actual NAVs from estimates and exercise early publication, late carry, strict Adminis and missing FX. The existing [ingestion test](../../scripts/verify-fundrock-ingestion.ts) reuses a document after an interrupted derivation.

The two service-only reads in the [local migration](../../supabase/migrations/20261227030000_market_sessions.sql) require no new tables or schedule. Disposable checks cover role restrictions, current revision selection and unchanged anchors after session corrections. No environment has been activated. Scheduled comparison evidence, delivery and authenticated UI acceptance remain separate.

### Step 5 local controls and switch readiness

The [maintenance view](../../apps/web/src/components/MarketSessions.tsx) supports completed dates, earlier unresolved dates, two-source diagnostics, recent revisions and single-date review. [Server checks](../../apps/api/src/services/marketDataSourceService.ts) restrict previews and changes to administrators. The [existing jobs](../deployment.md#scheduled-jobs) use the original target date. Scheduled comparisons need an explicit policy. Active collection can stop on a positive primary observation. A missing close still requires a separate price decision.

Independent review prompted four corrections. Reobserve a comparison date under the active rule with its stored revision, recover missing observations in a bounded 14-day lookback, include listings with exact prices for safety review and respect manual priority, and separate fund timing effects from actual listed snapshot repair. The [disposable fixture](../../scripts/verify-backup-restore-db.ts) verifies the switch through a fresh write and read, role and preview conflicts, one listing, manual prices, a retry and restoration. Dates with no observation outside that lookback need explicit checks.

**Switch remains blocked.** Verify real scheduled comparisons, resolve all discrepancies, verify the predecessor and establish independently fresh provider observations with prior-proof replay before enabling negative inference. The current job receives no attestation and leaves missing activity unresolved. Follow the [operating thresholds and recovery steps](../operations/project-workflow-procedures.md#jobs-and-market-data). Require separate environment delivery, policy and effective-date approvals. This local checkpoint preceded shared deployment.

### TEST comparison rollout on 2026-12-28

Apply only the [session migration](../../supabase/migrations/20261227030000_market_sessions.sql) on the verified TEST baseline. Verify an empty policy before releasing via the ordinary TEST route. Confirm format 19 backup compatibility before enabling `comparison-v1` from session date December 28. This starts with the December 29 Shanghai job. Preserve annual calendars, historical pricing, fund publication rules, schedules and repair state. Do not enable `listed-v1`. Assess actual observations on December 30, including the 06:30 Shanghai maintenance follow-up. The local observations below remain independent.

The candidate passed 26 offline checks, typecheck, build and lint. The price recovery suite runs the history fixtures under the original verification configuration. Independent review confirmed the comparison boundary and the need for compatible backup writers before observation writes. Authenticated visual acceptance is user-waived for this issue.

### Bounded local observations scheduled on 2026-12-28

Reuse the December 27 sample. An offline recount of the 36 responses found six identical normal Yahoo repeats, all with positive Age. Five of six Yahoo revalidation requests returned Age zero and one returned Age one. Eastmoney changed Date on every repeat, including one revalidation with unchanged content. Every date set remained stable. Further identical-URL probes would add little evidence.

The user authorized only the two local read-only samples below. The isolated comparison adapter uses public GETs only. No database, application handlers, policy, account data, cloud jobs or shared environment are involved. Compare each source separately with calendar version `2026-12-27.1` from December 23 through the target. Record actual UTC request times, status, cache metadata, valid activity dates, dates without a close and deviations in ignored local receipts. Count a missed window as unobserved. No retry or delayed same-URL repeat.

| Shanghai observation | Target | Scope | Maximum requests |
| --- | --- | --- | --- |
| 2026-12-29 06:10 | December 28 | All six venues on both sources. Four expected open, [LSE](https://www.londonstockexchange.com/en/resources/markets-products/business-days) and [NZX](https://announcements.nzx.com/attachment/482895.pdf) closed. | 12 |
| 2026-12-30 06:10 | December 29 | LSE and NZX only. Check for reopening and any late December 28 activity in the overlapping history. | 4 |

Windows Task Scheduler reported two enabled one-time triggers at 11:10 NZDT on December 29 and 30. The local task `FamilyLedger-161-LocalObservation-202612` ran as the signed-in user with limited privileges. No wake, catch-up, manual trigger or automatic retry was configured. A frozen local bundle limited new requests to the scheduled minute and created each receipt exclusively. Offline in-memory checks simulated 12 and 4 requests respectively, and zero outside the window.

Inspect the ignored files `tmp/issue161-2026-12-28.jsonl` and `tmp/issue161-2026-12-29.jsonl` by target date. Require a completed footer, inspect per-source coverage and discrepancies and compare December 28 across both LSE and NZX reads. An incomplete receipt cannot establish agreement. Do not issue replacement requests without further approval.

Require a valid prior open bar and report each missing expected day or unexpected activity. A provider failure or incomplete history is inconclusive. A calendar match on a holiday can still produce `PENDING`. These observations test availability at the collection time and cannot measure first publication time, test the 06:30 follow-up or establish access from a deployed job.

[Yahoo's provider disclosure](https://help.yahoo.com/kb/SLN2310.html) identifies Commodity Systems for global index history and daily updates. The [Eastmoney global index page](https://quote.eastmoney.com/center/qqzs.html) does not establish the upstream source or completeness of its historical K-lines. Public headers cannot prove independent publication. Stop after these windows and investigate only material discrepancies. Keep negative inference disabled without source-specific freshness and completeness attestations.

### December 30 assessment and initial predecessor

Both local receipts completed. Twelve of twelve source checks matched for December 28. Three of four matched for December 29. Yahoo lacked NZX reopening activity that Eastmoney reported. In TEST the December 30 initial run recorded four unavailable Eastmoney responses and missed SSE and SZSE. The 06:30 Shanghai follow-up recovered both Chinese venues and confirmed NZX from Eastmoney. All six venues were open on December 29. LSE and NZX remained pending for December 28 after three checks. Neither environment had active observed valuation. The scheduled format 20 backups passed checksum and restore preparation.

The owner selected `test` at `475b3478ad59d79ea5ac7c2b14278fbaa59ef2eb` for local `task/session-predecessor`. The [recovery fixture](../../scripts/sessionHistoryFixtures.ts) reproduced a null predecessor despite two December 24 bars. The [job](../../apps/jobs/src/services/priceRecoveryService.ts) preserves a stored opening and otherwise checks the nearest covered legacy opening against both histories before saving the observation. This adds no historical session, provider request, policy or closure proof. Verification of independent freshness, prior observation replay and switch readiness remains outstanding.

Independent L2 review covered the local date logic, repository, fixtures, fingerprints and documentation. No blocking findings. A rejected lookup could hide an assertion inside a test double. The revised fixtures check calls after the job returns and cover lookup failure and disputed Arca sessions. The recovery regression passed, including a pending December 28 with December 24 as predecessor and a one-source reopening on December 29. The core and affected local checks and four disposable database checks passed. This initial local checkpoint preceded the combined TEST delivery request.

### Source assessment only

Yahoo omitted the December 29 NZX bar even with zero [HTTP cache age](https://datatracker.ietf.org/doc/html/rfc9111#section-5.1). Before using inferred absence for valuation, establish independent upstream publication paths, a complete-through date for each venue and a distinct verified publication identifier per source and observation. The scheduled caller supplies neither certification nor the previous revision's evidence to the [comparison](../../apps/jobs/src/services/sessionComparison.ts). Repeated requests cannot fill those gaps.

An alternative to annual manual updates is an explicit venue and date decision from an exchange or a normalized schedule service. Compare the [NZX notice](https://announcements.nzx.com/attachment/482895.pdf) with the [NZX example](https://www.tradinghours.com/markets/nzx) and [holiday fields](https://docs.tradinghours.com/3.x/enterprise/market-holidays). December 24 was a trading day despite the early close. December 28 was closed. Evaluate coverage for all six venues, revisions, exceptional closures, licensing and cost before choosing a source. Preserve ambiguous dates and conflicts for review. The owner kept the existing providers and approved a comparison-only history trial.

### December 30 history trial verification

The job fixture covers all 25 combinations of primary and secondary target activity, prior activity alone, empty history, outage and invalid data. A primary target bar skips the secondary. One target bar wins over a failed peer. The comparison records raw provider diagnostics without asserting independent publication. The [function migration](../../supabase/migrations/20261230010000_session_history_comparison.sql) replaces only the session writer. Table definitions, policy, legacy pricing and backup format 20 remain unchanged.

Independent review identified the possibility of a stale predecessor at write time. The [disposable database fixture](../../scripts/verify-backup-restore-db.ts) checks both a changed predecessor and an intervening opening under the publication lock. The owner excluded automatic rechecks of inferred closures from the trial. Verify that comparison closures stay out of the overlap queue. Require a verified encrypted backup, exclusive TEST delivery lock, comparison-only policy, matching function bodies and unchanged ledger export before registration. Stop on drift. Use the [TEST registration procedure](../test-auto-deployment.md#independent-changes) and retain pre-change evidence for reconciliation. No automatic rollback or policy promotion.

- **Implementation** — Complete for scheduled comparison. The first request has half the venue budget so a stalled primary leaves time for the secondary.
- **Validation** — Lint, typecheck, build, core, affected ingestion, recovery, calendar, valuation, deployment and documentation fixtures passed. Four isolated PostgreSQL checks passed, including the writer with 67 migrations and a 42-table format 20 restore. The trial closure appeared in the inactive market report and was absent from both retry queues.
- **Independent review** — The date and release reviews covered the application, SQL, permissions, verification inputs and TEST operator procedure. Fixed and rechecked predecessor conflicts, timeout fallback, operator identity and uncertain lock handling. The final trial has no post-closure recovery query.
- **Delivery tracking** — [Issue #161](https://github.com/bluewuxi/family-ledger/issues/161). TEST preflight matched `475b347` with migration approval version 7 and delivery approval version 13. Actual deployment and scheduled comparisons require separate evidence.

### Report consistency

The writer at `46847b5` excludes closed comparisons from retries. The existing report still counted each such closure as unresolved on later dates. The [report migration](../../supabase/migrations/20261230020000_session_comparison_report.sql) limits outstanding inference to listed decisions. Keep the closed status on its own date and preserve pending, error and active listed work. A disposable database regression reproduced one spurious unresolved date. The updated fixture confirmed that it disappears while a later pending date remains. Lint, typecheck, build, the core and focused checks and four disposable database checks passed with 68 migrations. Independent review verified the report delta, grants, policy isolation and release guards. Apply the same TEST-only registration, backup, privilege, isolation and automatic publication gates for this read function.
