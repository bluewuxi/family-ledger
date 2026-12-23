# Fund classification, investment calendars and price acquisition implementation plan

**Status:** Approved for local implementation, updated 2026-12-23 · [Issue #160](https://github.com/bluewuxi/family-ledger/issues/160) · [Confirmed design](../specs/2026-12-22-investment-market-calendars-design.md)

Branch `task/historical-market-closures` started from `main` at `6d5df6bb985e7ca347c297e833d1430b65195fa7`. The user authorized local development, migration authoring, isolated checks, independent review and a local commit referencing #160. Pushes, deployment, shared database operations and historical repairs remain separately gated.

## Outcome and activation decisions

Resolve the [13 historical ledger dates](../specs/2026-12-22-investment-market-calendars-design.md#historical-scope), preserve genuine missing-data signals and make calendar maintenance visible. The original [#156 plan](2026-12-14-market-closures-and-currency-allocation.md) remains the baseline for prospective listed closures.

Consolidate off-exchange funds under `mutual_fund`, add an optional underlying venue and a required lag defaulting to zero and reduce avoidable price requests. One optional underlying venue handles the household's two-market limit. Admins can configure a new fund that uses supported calendars and sources without a product-specific code release. A single [shared resolver](../architecture.md#price-acquisition-and-recovery) keeps calendar dates and platform mappings versioned. The cost is a schema migration and backup compatibility work. There is no association table, calendar mode, quote flag or new service.

Three decisions affect activation. They can be investigated independently of the ordinary listed cases.

| Decision | Evidence and safe outcome |
| --- | --- |
| US and NZ publication dates | Confirm the applicable US session calendar and NZ business-day or NZX calendar for each product. Document how the provider labels dates across time zones, holidays and T+2. Use only verified mappings. A publication holiday alone cannot authorize a price carry. |
| Exceptional historical winners | For October 26 verify the missing USF valuation and October 23 anchor. For November 26 check for an eligible same-day NAV, then resolve the November 25 winner. Respect the [Adminis restriction](../operations/market-data-source-archive.md#manual-api-backfill-scope). If an Adminis exception is necessary, present its exact product, date, provenance and replay behavior for an explicit decision. Keep the affected day pending meanwhile. |
| Effective dates | Choose the prospective activation date for new rules after reviewing the impact diff. Retain the existing listed start date and isolate earlier eligibility by approved date and market or product. Adding coverage alone must never enable a historical rewrite. |

## Implementation sequence

### 1. Establish baselines and failure cases

Trace the [snapshot selection and publication rules](../data-model.md#portfolio-valuation-snapshots) through `snapshot_maintenance_dates` and `apps/jobs/src/services/snapshotRepairService.ts`. A due pending day can re-enter after 24 hours, and a single pending day can fail the parent run even if other dates publish. The event target does not identify the failed child date.

Start with failing synthetic cases in `scripts/verify-snapshot-availability.ts`, `scripts/verify-portfolio-snapshot-calculation.ts` and `scripts/verify-snapshot-catchup.ts`. Exercise the 13 dates, an unrelated earlier day, a mixed batch, an empty retry and a newer repair token. Capture baseline outcomes without contacting providers or shared databases.

Instrument synthetic transports to count eligible targets, actual HTTP requests, shared files, retries, accepted prices and snapshot price lookups per date. Compare identical inputs before and after. The current jobs group by provider, Yahoo Finance and Eastmoney issue per-symbol requests with concurrency two, FundRock shares a document and Kernel retrieves reference history. Keep the bulk `latest_instrument_prices_for_dates` lookup in `apps/jobs/src/repositories/portfolioSnapshotRepository.ts`.

**Exit:** tests distinguish a closed listing, delayed publication, skipped fund valuation and missing open-day input. Capture request counts independently of successful dates and job attempts.

### 2. Migrate the instrument model and its clients

Use the [instrument contract](../specs/2026-12-22-investment-market-calendars-design.md#instrument-configuration). Prepare a new forward migration under `supabase/migrations/` only during authorized implementation. Rehearse on disposable PostgreSQL before proposing any shared database operation.

1. **Preflight.** The user confirmed four `pie_fund` rows and zero `mutual_fund` rows in each of TEST and PROD. Verify these counts and the four confirmed symbols separately under lock, including inactive rows. If that differs, reconcile the target and migration state before proceeding. A completed migration is verified separately. Do not run the conversion twice.
2. **In-place conversion.** Add nullable `underlying_exchange text` and `price_publication_lag smallint NOT NULL DEFAULT 0 CHECK (price_publication_lag >= 0)`. Verify zero lag on all existing rows before product configuration. Reject blank exchange codes. Under writer containment, convert only `pie_fund` to `mutual_fund` and replace `instruments_asset_type_check` atomically, preserving all other allowed types. Check dependent functions, triggers and expected audit changes. Verify unchanged IDs and links, zero old types and a new fund count equal to the old PIE count. No instrument deduplication, PIE flag, price rewrite or snapshot catch-up.
3. **Contracts.** Update `packages/shared/src/index.ts`, `apps/api/src/services/instrumentService.ts`, `apps/api/src/repositories/instrumentRepository.ts` and job repositories for price targets, acquisition, coverage and snapshots. Map `underlyingExchange` and `pricePublicationLag` across reads, creates and partial edits. Default omitted lag to 0 on create. Preserve it when omitted on update and accept explicit 0 as a reset. Only the optional exchange accepts explicit null. Test integer lag boundaries 0 and 32767 and reject null, blank, negative, fractional and overflow values. Check allowed codes, duplicate venues, listed-security restrictions and role enforcement. Trace legacy Kernel type checks and the active `save_kernel_actual_anchor` path. Never reactivate the revoked RPC.
4. **Compatibility.** Review full-row export and `apps/jobs/src/services/ledgerBackupBundle.ts` against [backup and restore](../operations/backup-restore.md). Propose the next format after verifying the baseline. Validate original checksums before normalizing legacy PIE types. For older formats without these fields, supply NULL for the exchange and 0 for lag. Reject missing or null lag in the new format. Preserve any existing mutual fund in older backups. Round-trip lag values 0, 1 and 2, both absent and configured exchange values, classifications, memberships, exact values and anchors. Keep original backups immutable.

**Exit:** test legacy restore, clean install, failed precondition, migration rollback and post-migration writes. Use a private pre-change ID manifest for targeted rollback. Never reverse every `mutual_fund` after new funds may have been added.

### 3. Resolve calendars and annual coverage

Extend `packages/shared/src/marketCalendar.ts`. Resolve the primary market from the listing or reviewed fund platform and reference mapping. Add the configured underlying venue once. Return component calendars, coverage, matched closures, rule version, expected publication timing and required predecessor when known. Keep publication expectations separate from valuation eligibility. If trusted inputs are incomplete, decline the exemption and keep normal retrieval.

Prepare a separate configuration preview for the [four funds](../specs/2026-12-22-investment-market-calendars-design.md#combined-fund-calendars). Use the user-confirmed underlying exchanges and verify the NZ publication convention. Propose lag 1 for Foundation US 500, NASDAQ 100 and Total World, and lag 2 for Kernel S&P 500 actual NAV. Keep both 19:00 Auckland expectations in source rules. Skip absent products without creating them. Compare old and proposed outcomes before editing active settings. Keep historical mappings reproducible through reviewed, date-scoped rules when configuration changes.

Test the [publication and acquisition timeline](../specs/2026-12-22-investment-market-calendars-design.md#actual-nav-publication-and-scheduled-acquisition) for the December 21 US valuation. Expect Foundation on December 22 and Kernel actual NAV on December 23, both at 19:00 Auckland time. Keep December 21 as the price date. Exercise the 06:00 Shanghai business-day boundary and 06:30 snapshot in both NZ daylight and standard time. Neither the dashboard offset nor the fetch date shifts the valuation.

- Check both Eastmoney venues against their own calendars. The provider already handles SSE symbols. Add SSE calendar matching, review 2027 SSE and SZSE notices first, and extend NZ coverage back through the required predecessor. Keep official references, coverage intervals and review dates. Leave unpublished periods uncovered.
- Run all four fund cases across US-only, NZ-only, overlapping and neither-market closures. Test an unconfigured fund from each manager, a newly configured fund without code changes, Total World with non-US constituents, duplicate venues, cross-year sequences, daylight-saving boundaries, early closes and missing predecessors. Check default and explicit T+0, T+1 and T+2, including Friday followed by a Monday closure. With zero lag, verify that unconfirmed closes stay ineligible, missing prices remain visible and manual targets stay manual.
- Add coverage checks for the October review, November update, 61/60, 31/30, 8/7, zero and expired days. Document the annual and exceptional-notice procedure in [jobs and market data](../operations/project-workflow-procedures.md#jobs-and-market-data). Use the earliest expiring dependency for combined rules.

**Exit:** one resolver explains each decision. An incomplete mapping never grants carry. New historical rules remain inactive outside isolated comparisons.

### 4. Reduce price requests

Apply the [request rules](../specs/2026-12-22-investment-market-calendars-design.md#price-requests) after steps 2 and 3. Use the baseline from step 1.

| Priority and path | Work | Acceptance with synthetic transports |
| --- | --- | --- |
| P0 · API | In `apps/api/src/services/priceAcquisitionService.ts` filter funds before quote cache reads, refresh and polling hints. Apply the same rule to valuation consumers. | Opening or force-refreshing a fund-only view generates zero quote calls. An old cached quote cannot override NAV. A mixed view still refreshes eligible listings. |
| P0 · Direct prices | In `apps/jobs/src/services/instrumentPriceIngestionService.ts` and recovery, limit redundant pre-publication retries to targets with verified direct-source timing. Skip verified non-sessions and satisfied missing-price work. Preserve the daily 20:00 Auckland FundRock check. | The shared file is checked even when a target has no new NAV. Earlier outstanding valuations, late releases, authorized retrievals and corrections still proceed. Preserve real gaps and failures. |
| P0 · Kernel reference | Keep `KernelEstimatedInstrumentPriceProvider.ts` in the existing Tuesday–Saturday 06:10 Shanghai `standard` batch. Exclude USF reference acquisition from actual-NAV timing filters. Preserve `kernelNtaRefreshService.ts` and manual actual-anchor entry. | In synthetic runs with identical USF inputs, compare T+0 and T+2 lag before and after 19:00. Require identical reference requests, anchor pairing and estimates. The `fundrock` scope makes zero Kernel calls. No actual-NAV endpoint, schedule change or new polling. |
| P1 · Shared requests | Reuse `runPriceBatch`, FundRock document sharing and `groupConsecutiveGaps`. Deduplicate identical acquisition work and distribute results to the correct instruments. | Duplicate holdings yield one logical request per distinct requirement. One shared document serves all due funds. Adjacent supported gaps use one range. Distinct venues, currencies, dates or failures cannot contaminate another result. |
| P2 · Provider capabilities | Evaluate native multi-symbol support and bounded concurrency across providers separately. Keep existing limits unless tested capabilities and timing justify a change. | Compare transport count, elapsed time, throttling, deadlines and partial failures. Retain per-symbol adapters where batching is unsupported. No speculative endpoint changes. |

**Exit:** demonstrate fewer calls for redundant work, no missed required prices and unchanged values on identical complete inputs. Report observed counts for each scenario. A valid USF-derived estimate can be used before the actual NAV is entered. T+2 expiry alone cannot create a price, qualify a stale input or turn a missing manual entry into a failed feed.

### 5. Apply one eligibility decision to every writer

Use the step 3 resolver in `packages/shared/src/snapshotAvailability.ts` and warning types. Preserve exact prices, valid FundRock as-of values and the [same-date Kernel rules](../time-policy.md). Apply the design's [source safeguards](../specs/2026-12-22-investment-market-calendars-design.md#source-safeguards). Include a blocked newer Kernel root, competing NAV providers, a missing FX rate, an October 5 deposit and a late correction. Verify actual price dates, warning deduplication and saved-rate reconciliation.

| Consumer | Change and regression check |
| --- | --- |
| Jobs in `apps/jobs/src/services/` | In `portfolioSnapshotGenerationService.ts` and `priceRecoveryService.ts`, request the missing open session where supported. Skip only known non-sessions, preserve legitimate late retrieval and prevent retained requests from starving later pages. Verify repository field propagation, leases, retries and bounded maintenance. |
| API in `apps/api/src/services/` | Compare `atomicTransactionWriteService.ts` and `snapshotRecalculationService.ts` against jobs on identical synthetic inputs. Keep transaction and publication revision checks, original scheduled dates and pending evidence. |
| Read-only simulation | Reuse the calculation and comparison functions in `scripts/fundrock-snapshot-audit-model.ts`. Compare old and proposed rules in memory. Do not add a permissive audit-only price selector or use a live repair command as a test. |

**Exit:** the same inputs produce identical eligibility, values, missing input dates and warnings across paths. An unsupported source or missing required input remains visible. No synthetic prices, blanket retry suppression or provider relabeling.

### 6. Configure and explain the result in the application

Use `apps/api/src/repositories/snapshotCoverageRepository.ts` and `apps/api/src/services/snapshotCoverageService.ts` to supply the trusted product identity, effective rule and calendar dependencies. Preserve [coverage counters](../api.md#currency-allocation-and-snapshot-coverage), paging and [account scope](../auth.md#account-scope). Keep global diagnostics and restricted instrument metadata out of selected-account responses.

Update `apps/web/src/pages/InstrumentsPage.tsx`, `DataMaintenancePage.tsx`, `apps/web/src/i18n/investmentLabels.ts`, `investmentWarnings.ts` and both locales. Use one 场外基金 option. Give admins a clearable underlying exchange selector and a required whole-day lag input initialized to 0 on create. Check blank-input validation, preservation of 1 or 2 on unrelated edits and explicit reset to 0 after reload. Keep viewers read-only. Show the derived calendar, dependencies, update urgency and actual input dates. Separate scheduled job status from historical completeness. Use [frontend guidelines](../frontend-guidelines.md) for narrow screens and accessible labels.

**Exit:** authorized users see the applicable rule and earliest coverage gap. Restricted users learn no hidden targets. Align the [investment overview](../specs/investment-overview.md), [recovery contract](../specs/market-data-and-snapshot-recovery.md), time, API, data model, [scheduled jobs](../deployment.md#scheduled-jobs), testing and [roadmap](../roadmap.md) with the approved implementation. Preserve original release records.

## Verification before delivery

For documentation, review all affected documents including untracked contents, local links, commands and consistency with #160. Run `corepack pnpm verify:checks -- run --check verify:docs` and `git diff --check`. Check new files separately for whitespace.

For implementation, start with `corepack pnpm verify:checks -- plan --changed`. Inspect effects and current audits at the [verification entry point](../local-testing.md#verification-entry-point). Include committed work using the recorded base when applicable. Add any affected checks to this baseline. Resolve blocked audits before running fixtures.

```powershell
corepack pnpm verify:checks -- run --profile core --check verify:docs --check verify:snapshot-availability --check verify:snapshot-catchup --check verify:price-acquisition --check verify:price-recovery --check verify:market-data --check verify:yahoo-finance-provider --check verify:eastmoney-provider --check verify:stock-etf-price-ingestion --check verify:fundrock-provider --check verify:fundrock-ingestion --check verify:kernel-price-estimation --check verify:source-archive --check verify:monthly-summary --check verify:account-detail --check verify:account-purposes --check verify:dashboard-quote-timeout --check verify:transaction-price-backfill --check verify:transaction-table --check verify:valuation-client --check verify:i18n-phase3 --check verify:i18n-phase3-client
corepack pnpm verify:checks -- run --check verify:instrument-active --check verify:investment-groups --check verify:investment-group-api --check verify:investment-groups-client --check verify:i18n-resources
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
```

Run the following separately under the [disposable database procedures](../local-testing.md#market-acquisition-and-recovery-verification) using synthetic loopback clusters only.

```powershell
corepack pnpm verify:price-acquisition-db
corepack pnpm verify:kernel-price-estimation-db
corepack pnpm verify:snapshot-revision-db
corepack pnpm verify:signed-snapshots-db
corepack pnpm verify:investment-groups-db
corepack pnpm verify:backup-precision-db
corepack pnpm verify:backup-restore-db
```

Obtain [independent review](../project-workflow.md#review) of L2 financial and date changes and L3 repair scope. For [authenticated acceptance](../local-testing.md#authenticated-browser-acceptance), obtain agreement, provide the local URL, leave bypass disabled and wait for real login and target-page confirmation. Verify both languages and themes at 320×740, 393×852, 430×932, 768×1024 and a recorded desktop size such as 1440×1000. Check instrument details, maintenance, snapshot provenance and monthly boundaries.

## Separately authorized schema and application rollout

1. Obtain independent L3 review of the migration and data conversion, including old clients, scheduled writers and backup compatibility. Rehearse the cutover and rollback on disposable data. During conversion verify `underlying_exchange` is NULL and `price_publication_lag` is 0. Preserve existing source settings. Apply reviewed Foundation and Kernel values separately as described in step 3.
2. Follow the [Windows migration procedure](../operations/project-workflow-procedures.md#applying-database-migrations-on-windows), [TEST gates](../test-auto-deployment.md#independent-changes) and [PROD gates](../prod-auto-deployment.md) under separate per-environment authority. Verify target, current backup, restore readiness and writer containment. Recheck the step 2 counts under lock. Stop if old writers could submit the retired type or if safe rollback is uncertain.
3. Verify schema, constraints and reconciled rows before registering the complete migration manifest. Use the authorized automatic application delivery path. Check client compatibility, job reads, admin validation, backup round-trip and rejection of legacy writes before resuming normal activity. Never bypass failed automation. Review and authorize instrument settings separately before enabling them. Keep earlier dates protected until the recovery gate below.

## Separately authorized historical recovery

Follow [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), [historical recovery](../operations/market-data-source-archive.md#separately-authorized-historical-recovery) and [backup and restore](../operations/backup-restore.md). Work through TEST first and repeat independently for PROD. Never transfer data or approval between them.

1. **Compare before enabling.** For each authorized environment, refresh the target, deployed versions and input revision. Build a private read-only comparison for the 11 listed-only dates and two fund cases. Include every account, winning input and date, source, FX, warnings, totals, gaps and neighboring controls. Identify already-correct dates, eligible changes and blockers. Keep raw data out of Git.
2. **Agree the exact writes.** Review the comparison before authorizing dates, environment and write types. A normal retry can publish newly eligible days immediately. Coordinate all writers before activating historical eligibility. Treat price repair, snapshot publication and acquisition-state changes separately. The instrument migration grants no historical repair authority. No schedule changes, manual deployments or broad catch-up are assumed.
3. **Protect and publish.** Verify an exact current backup, restore preflight, rollback rehearsal, writer containment, locks and unchanged inputs. Stop on drift. Publish only complete approved dates through guarded replacement in batches of at most 30. Preserve newer repair tokens and failure history. Reconcile uncertain outcomes before retrying. Never delete pending rows by hand or restore over newer activity.
4. **Prove completion.** Reconcile 13 distinct available dates, zero target pending dates, exact account and family totals, monthly boundaries, trend, saved FX and actual-date notices. Require zero synthetic prices, zero unrelated changes and zero additional writes on unchanged replay. Observe at least three normal maintenance cycles for repeated attempts on these dates. Report unrelated late inputs separately. If any date remains blocked, list it with the missing evidence and withhold the 13/13 claim.

Record sanitized results by milestone in this plan and link any later release evidence. Report implementation, deployment, browser acceptance and historical recovery separately for each environment.

## Local implementation record

For each isolated input, call `previewFundConfiguration` in the [offline comparison model](../../scripts/fundrock-snapshot-audit-model.ts) with the complete, unnormalized instrument export. The historical comparison includes the same `inventory` result. Check `matchesPreMigration` before proposing a first conversion. Review missing or duplicate symbols, unexpected counts, identity collisions, currency and source mismatches, including inactive rows. A converted export cannot pass the first-application check. Individual previews can still be present when the overall inventory differs. Stop on drift and reconcile before proceeding. This comparison cannot establish the actual environment, replace the separate locked check or authorize writes.

The branch and open issue matched the recorded baseline. No connected ledger, provider data endpoint or cloud job was used for verification. Both shared environments still require preflight, schema rollout, separate product configuration approval and independent historical evidence.

- The first SSE regression returned null for October 7. The reviewed [SSE schedule](https://www.sse.com.cn/disclosure/announcement/general/c/c_20251222_10802507.shtml) gives September 30 as the last open day. SSE and SZSE coverage ends December 31, 2026. No verified 2027 venue notice was available during this review. The [NZX 2025–27 notice](https://www.nzx.com/announcements/463713) and [October closure record](https://marketcalendars.com/markets/nzx/2026-10-26) inform the October comparison. They do not prove the USF valuation was omitted.
- The [InvestNow overview](https://investnow.co.nz/article-foundation-series-funds/) identifies VOO and VT. The [Nasdaq product](https://investnow.co.nz/nasdaq/) identifies the Invesco Nasdaq 100 ETF. The user confirmed `NYSE_ARCA` for FS_TOTAL_WORLD, KN_SP500 and FS_US_500 and `NASDAQ` for FS_NASDAQ_100 in both environments. The local publication model uses NZX as a planning calendar. Confirm provider conventions before activation. The preview skips absent products and never updates settings. Kernel retains USF.NZ on NZX for reference acquisition. The existing seed and current instrument code can differ. Match verified identities before use.
- [The offline comparison](../../scripts/fundrock-snapshot-audit-model.ts) reuses the shared selector for all 13 dates. Only the exact listed venue and date candidates can differ from current eligibility. Missing FX still blocks. The October and November fund cases report their evidence needs. No Adminis exception, Kernel carry, change to the effective date or historical activation is included.
- Disposable PostgreSQL passed acquisition, Kernel estimation, snapshot revision, signed snapshots, groups, backup precision and full restore. The full restore applied 61 migrations to synthetic data and reconciled 36 tables in format 17. Conversion rejected conflicting preflight, retired-type writes and negative lag. Transaction rollback retained the original PIE count. The active actual-anchor function uses the configured Kernel source. The revoked legacy writer remains revoked.
- Synthetic counts after optimization include zero intraday cache reads or requests for fund-only views, two quote targets for three IDs across two venues, one daily request for two identical listings with two persisted outcomes, zero requests on the satisfied holiday and one when its predecessor is missing. Two same-symbol FundRock instruments share one document and retain separate writes. Two consecutive historical dates share one range. USF uses one synthetic reference request at both lags before and after 19:00 with identical plans. These are fixture counts, not production latency or throughput estimates. No native batch endpoint or concurrency change was introduced.
- Independent review covered the L2 calculation and date changes and L3 migration and recovery boundaries. Corrections include the rebuild handoff format ceiling, per-ID price distribution, explicit FundRock symbol checks, next-local-day polling boundaries, coverage timing and publication labels. Follow-up found no outstanding material issue in those paths. Authenticated bilingual, dual-theme five-viewport acceptance remains pending a compatible schema and real login. No delivery or shared repair was attempted.

The combined reviewed batch passed 50 local checks. After restricting the new fields for selected viewers, the eight scope, instrument, localization and documentation checks passed again. Independent follow-up found no permission blocker. Lint, typecheck, build and whitespace checks passed after correcting the drawer fragment. The changed-path planner returned 2 for unmapped paths and separately classified checks with no stale audit diagnostics. Only explicit reviewed local fixtures and the seven disposable database procedures ran. No live or operator check ran.
