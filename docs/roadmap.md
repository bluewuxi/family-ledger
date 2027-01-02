# Roadmap

## Agent workflow and specifications

[Phase 6.6](roadmaps/ai-native-workflow-optimization.md#phase-decisions) under [#157](https://github.com/bluewuxi/family-ledger/issues/157) has been implemented locally (Steps 1–6 and Step 8 `sync-specs`) with offline verification complete. Paired fresh-session behavioral evaluation (F1/F2) remains pending, and integration and deployment have not been performed. See the [design](specs/2027-01-01-agent-workflow-and-specifications-design.md), [implementation plan](plans/2027-01-01-agent-workflow-and-specifications.md) and [workflow roadmap](roadmaps/ai-native-workflow-optimization.md#instruction-adherence--workflow-enforcement).

## TEST Node 26 release

[Issue #173](plans/2026-12-31-test-infra-node26.md) completed [isolated TEST automation and runtime qualification](releases/2026-12-31-test-runtime-node26.md). The [separate PROD release](releases/2026-12-31-prod-runtime-node26.md#hosted-release-and-independent-checks) verified all six functions on Node.js 26.

## Frontend performance

[Issue #165](plans/2026-12-29-frontend-performance.md#test-follow-up) shipped to TEST and PROD with the flag and ring corrections. The user reported cloud visual acceptance and waived repeat checks during API sampling.

[Dashboard quote refresh](plans/2026-12-30-dashboard-quote-refresh.md) under [#168](https://github.com/bluewuxi/family-ledger/issues/168) addressed clock skew, refresh scheduling and US/UK daily movement. The fix shipped to [TEST at `b139a5d`](https://github.com/bluewuxi/family-ledger/actions/runs/52591767781) and was included in [PROD at `2e40d73`](https://github.com/bluewuxi/family-ledger/actions/runs/52665408365). Local authenticated acceptance covered the requested single viewport.

[Dashboard API performance](plans/2026-12-29-dashboard-api-performance.md#authenticated-api-measurements) under [#166](https://github.com/bluewuxi/family-ledger/issues/166) completed both authenticated reviews. Snapshot medians were 937 ms on TEST and 542 ms on PROD with different versions and cache mixes.

[Dashboard API performance, phase 2](plans/2026-12-30-dashboard-api-performance-phase-2.md#implementation-results) is approved under [#172](https://github.com/bluewuxi/family-ledger/issues/172). F1 P1 now reads two independent quote sources concurrently for refresh hints. Local synthetic cached requests saved a paired median of 33.76 ms with two sources. [P2](plans/2026-12-30-dashboard-api-performance-phase-2.md#f1-p2-paired-results) was rejected locally because earlier classification could return a different group revision during edits and did not improve joint readiness with history. [F2 P1](plans/2026-12-30-dashboard-api-performance-phase-2.md#f2-p1-paired-results) reuses principal conversions locally. Synthetic service p50 fell 19.06% on misses and 30.94% on hits. [F2 P2](plans/2026-12-30-dashboard-api-performance-phase-2.md#f2-p2-paired-results) retained 50 IDs per batch. Larger batches helped sparse snapshots but lost gains at page boundaries and lacked verified request-size headroom. [F2 P3](plans/2026-12-30-dashboard-api-performance-phase-2.md#f2-p3-paired-results) removed three redundant account fields locally. Synthetic account JSON fell about 23% with no consistent service latency change. [F3 P1](plans/2026-12-30-dashboard-api-performance-phase-2.md#f3-p1-paired-results) versions the theme script locally. With 60 ms simulated theme delay, normal reload FCP saved a paired median of 64 ms on the signed-out page. [Authenticated local verification](plans/2026-12-30-dashboard-api-performance-phase-2.md#integrated-verification-results) found 1,253 → 1,085 ms cached Dashboard p50 and 2,276 → 2,162 ms to populated valuation on 12 matched history hits. The original local 700 ms Dashboard target was unmet. Earlier config loading remains deferred. [Cached overlap P1](plans/2026-12-30-dashboard-api-performance-phase-2.md#cached-overlap-p1-paired-results) was rejected because a concurrent market-session correction could change the refresh hint. [Deployed TEST profiling](plans/2026-12-30-dashboard-api-performance-phase-2.md#deployed-test-latency-profile) on 857b45d found a 1,072 ms cached Dashboard median on 19 reused workers. The largest window followed quote retrieval. [F5 on TEST](plans/2026-12-30-dashboard-api-performance-phase-2.md#f5-test-comparison) reduced median cards and joint readiness to 3,211 ms each. F6 met both primary targets on TEST with the [Dashboard root route](specs/investment-overview.md#dashboard-composition-and-trends). Median cards reached 2,732 ms and joint readiness 2,770 ms. [F8 closed phase 2](plans/2026-12-30-dashboard-api-performance-phase-2.md#f8-closeout) and deferred F7 pending evidence of a visible API bottleneck.

## Bank cash and transfers

[Issue #162](plans/2026-12-28-bank-cash-transfers.md) reached [TEST through b49f862](releases/2026-12-28-test-cash-movements.md). The [global cash currency index and selection optimization](plans/2026-12-28-bank-cash-transfers.md#cash-selection-performance-review) has passed [TEST database migration and verification](releases/2026-12-28-test-cash-movements.md#scheme-a-database-follow-up). Application delivery remains pending.

## Observed market sessions

The [December 30 assessment](plans/2026-12-27-market-sessions.md#december-30-assessment-and-initial-predecessor) confirmed all six December 29 openings in TEST after follow-up. The December 28 LSE and NZX closures remain unconfirmed by observation. The approved [history trial](specs/2026-12-27-market-sessions-design.md#test-history-comparison-approved-december-30) adds initial predecessor detection, two-feed inference and pending retries. Compare inferred results against annual calendars in TEST. Independent upstream freshness remains unverified. The user waived authenticated visual acceptance for #161 and accepted API checks for warning conditions.

[Issue #161](https://github.com/bluewuxi/family-ledger/issues/161) has a confirmed [design](specs/2026-12-27-market-sessions-design.md) and [implementation plan](plans/2026-12-27-market-sessions.md). TEST runs scheduled comparisons. PROD has no active observation policy. Revision storage, recovery and maintenance controls support a future switch. Listed-price carry and joint fund publication expectations still use the existing rules. Annual calendar maintenance remains active until a separately approved cutover.

## Fund calendars and request efficiency

[Issue #160](plans/2026-12-22-investment-market-calendars.md#prod-rollout) completed TEST F3.7 and PROD P5. P6.1 addresses the ledger revision increase on unchanged Kernel replays. Scheduled acceptance proceeds independently in TEST and PROD and remains required for closure.

## Mobile investment views

The [mobile UI plan](plans/2026-12-17-mobile-ui-refinement.md) tracks local implementation and acceptance of trend inspection, allocation selection, maintenance filters and dashboard hierarchy. Delivery remains separate.

## Isolated TEST and PROD rollout

Source integration, independent resources and the operational PROD cutover are complete. Accepted main acff1c6839a547024e54660efbb9d67c29b8b7a8 passed CI #75. The actual sequence was disconnected PROD creation with the existing bootstrap, held original-RDB/dependency preparation, old-writer/job/file containment and final capture, two-row reference reconciliation, runtime activation, five-schedule activation and PROD web/API domain connection. See the [plan](plans/2026-12-04-aws-project-environment-isolation.md), [design](specs/2026-12-04-aws-project-environment-isolation-design.md) and [current acceptance](releases/2026-12-08-prod-schedules-and-domains.md).

PROD uses the original RDB at fund.kidrawer.com / fund-api.kidrawer.com; new TEST uses its independent RDB at test-fund.kidrawer.com / test-fund-api.kidrawer.com. Both have five enabled schedules. R9 passed public/configuration checks and user-reported final-URL login/main pages; PROD and old-service containment were preserved. Old application/delivery stacks are deleted; data, certificates and the operator stack remain retained. The temporary IAM policy was revoked. See [retirement evidence](releases/2026-12-08-legacy-stack-retirement.md). See [R9 evidence](releases/2026-12-08-test-domain-cutover.md).

Actual PROD five-task scheduled execution and TEST snapshot retry success are verified in the [December 9 acceptance record](releases/2026-12-09-isolation-runtime-acceptance.md). Thirteen user-confirmed historical holiday dates remain unchanged; batch retries can succeed while historical dates are deferred, so this is execution acceptance without claiming historical completeness. New TEST login/main-page acceptance passed by [user report](releases/2026-12-07-fl-test-user-acceptance.md). PROD real-user login/page/file/authorized-secret-reveal and visual acceptance are complete by user confirmation on December 9; no new agent browser evidence is claimed.

R6 and TEST R10 are [accepted](releases/2026-12-08-test-publisher-handover.md): legacy publisher retired and test fast-forwarded without rewriting history. Latest TEST publication `3ba0c59` passed [CI #88](https://github.com/bluewuxi/family-ledger/actions/runs/48216919698) after complete infrastructure/delivery approval version 6 registration; migration approval was preserved with no SQL execution or PROD publication. Legacy application/delivery deletion is complete; retained-resource disposition remains separate. PROD automatic publication is enabled and accepted: main `865b863` passed [CI #89](https://github.com/bluewuxi/family-ledger/actions/runs/48218776547) with shared TEST gates, independent PROD approval/state and original data. See the [first PROD automatic publication](releases/2026-12-09-prod-automatic-deployment.md). [Issue #148](https://github.com/bluewuxi/family-ledger/issues/148) owns the completed isolation release qualification and its task branch codex/issue-148-environment-isolation.

## FundRock NAV acquisition and snapshot recovery (2026-11-27)

The [plan](plans/2026-11-27-fundrock-date-parsing-and-source-archive.md) is implemented and [deployed to TEST](releases/2026-11-28-fundrock-test-delivery.md): two-digit-year parsing, shared daily NAV acquisition, deduplicated source evidence and actual-date FundRock as-of snapshots. The [date-limit correction](releases/2026-11-28-fundrock-nav-date-limit-fix.md) makes ordinary historical and newer calculations share that rule; execution approval remains separate. The independently authorized private archive, 90-day retention, scoped IAM and daily FundRock scheduling are applied and verified. Separately authorized Adminis backfills repaired nine dates per fund, and the [bounded recalculation](releases/2026-11-28-bounded-snapshot-recalculation.md) published twenty-two dates; thirteen user-confirmed closure/holiday dates remain untouched. This delivery performs no further live repair. Scoped real-login notice acceptance passed at all five required viewports, with bilingual provenance checked against existing snapshots; see the delivery evidence for coverage limits. Trading-calendar implementation remains outside scope.

## UI internationalization (ordinary-build bilingual support)

The [language-menu refinement](plans/2026-11-27-language-menu-and-bilingual-ux.md) is locally implemented with focused/core validation. See [current execution evidence](releases/2026-11-27-language-menu-and-bilingual-ux.md) for completed authenticated menu/shared-shell acceptance and isolated workflow coverage. Authorized commit, push and automatic TEST delivery are tracked with exact commit/run evidence in [issue #141](https://github.com/bluewuxi/family-ledger/issues/141).

Phase 4 migrated the remaining workflows. See the [plan](plans/2026-11-10-ui-internationalization-phase-4.md) and [local evidence](releases/2026-11-13-ui-internationalization-phase-4.md). Phase 5 enabled ordinary-build language selection. See the [release evidence](releases/2026-11-13-ui-internationalization-phase-5.md) for acceptance status.

Phase 3 investment workflows are bilingual in ordinary builds. See the [detailed plan](plans/2026-11-07-ui-internationalization-phase-3.md) and [local evidence](releases/2026-11-10-ui-internationalization-phase-3.md).

Phase 2 implementation was subsequently authorized and is locally validated under the [detailed plan](plans/2026-11-07-ui-internationalization-phase-2.md). Authentication, shell/shared controls and group maintenance are bilingual in local preview; [evidence](releases/2026-11-07-ui-internationalization-phase-2.md) records completed isolated auth/startup checks and scoped authenticated shell/group acceptance, with explicit tooling limits. Phase 2 commit/push and automatic TEST delivery are authorized and tracked in [issue #137](https://github.com/bluewuxi/family-ledger/issues/137); the issue records commit/run verification after completion.

The [approved design](specs/2026-11-07-ui-internationalization-design.md) and [five-phase roadmap](plans/2026-11-07-ui-internationalization-roadmap.md) cover bundled Chinese/English resources, browser-local language selection, complete workflow migration and bilingual acceptance. The [Phase 1 implementation plan](plans/2026-11-07-ui-internationalization-phase-1.md) was approved for inline implementation, validation and review. Typed bundled resources, defensive browser-local language lifecycle, explicit formatters and local-only preview are implemented; see the [foundation contract](specs/ui-internationalization.md) and [local validation/acceptance evidence](releases/2026-11-07-ui-internationalization-phase-1.md). Phase 1 commit/push and automatic TEST delivery are authorized and tracked in [#136](https://github.com/bluewuxi/family-ledger/issues/136). Cross-device synchronization is deferred.

## Kernel NTA same-date correction (2026-11-06, deployed to TEST)

The [repair plan](plans/2026-11-06-kernel-nta-same-date-repair.md) corrects NTA title-date mapping across shared logic, versioned database references and backup format 15. Under explicit authorization, TEST migration and the October 1–November 5 repair passed: nine root references, sixteen estimate revisions, one retirement and one new estimate over 36 dates. All 36 publication decisions and accounts passed comparison; twenty-nine dates are available and seven remain pending for separate source gaps. Automatic application delivery passed for `9a3cbe4`; see the [release record](releases/2026-11-06-kernel-nta-same-date-test.md). FundRock gaps remain outside this repair. Visual acceptance is user-waived for this task.

## Interface refinement (2026-11-05, locally validated; acceptance partial)

Grouped navigation, paired themes, drawer safety and routed import/account creation are implemented and locally validated under the [approved plan](plans/2026-11-05-interface-refinement.md). Both-theme layout inspection used all five sizes, with partial coverage limits recorded in the plan. A premature Next-button submission caused an unintended shared account creation; the defect is fixed and isolated regression passed, authorized zero-association cleanup and isolated failure/retry/dismissal checks are complete. Authenticated visual acceptance remains partial. Application be6cc04 passed automatic TEST deployment; see [release evidence](releases/2026-11-05-interface-refinement-test.md).

## TEST rollout: independent Kernel actual anchors (2026-11-04)

Approved scope separates actual roots from delayed NTA pairing and blocks an unpaired winning interval. Local migration/API/jobs/backup/UI work and validation are tracked in the [implementation plan](plans/2026-11-04-kernel-pending-anchors.md). TEST migration application, idempotent adoption of the two existing actual prices, clean-commit registration and automatic delivery passed for `3f08345`. See [rollout evidence](releases/2026-11-04-kernel-independent-anchors-test.md); issue #129 tracks the delivered scope. The user explicitly waived visual acceptance for this change, including maintenance copy and pending-pairing display, on 2026-11-04; this is user-waived, not passed.

## Market data and snapshot recovery (implemented and validated locally)

The [plan](plans/2026-11-04-market-data-and-snapshot-recovery.md) and [contract](specs/market-data-and-snapshot-recovery.md) cover source batches, cache/lease coordination, historical gaps/corrections, failure recovery, weekday pending snapshots, weekend ledger reconstruction, and explicit actual-date fallback. The additive TEST migrations, authorized historical repair and automatic delivery are verified in the [rollout record](releases/2026-11-04-market-data-recovery-test.md). Visual acceptance for that rollout was user-waived; further live repairs require separate authorization.

## Ledger processing reliability (deployed to TEST)

The [approved plan](plans/2026-11-02-ledger-processing-reliability.md) adds revision-guarded snapshot publication, chronological trade-deficit validation, durable market-input repair, calendar snapshot maintenance, and retry-idempotent transaction creation with backup compatibility. Local implementation and isolated verification are recorded in the plan. Three additive migrations and daily-snapshot/CORS configuration were independently applied/verified and registered; automatic API/jobs/web delivery passed for `0eec3d5`. See [release evidence](releases/2026-11-02-ledger-processing-test.md). Historical repair awaits user confirmation after read-only audit; the release recorded a temporary snapshot-executor hold, whose present state requires current operational evidence. Transaction retry UI real-login acceptance remains pending.

## Account visibility (deployed to TEST)

Approved [design](specs/2026-10-31-account-visibility-design.md) and [plan](plans/2026-11-01-account-visibility.md) deliver viewer account scope, visible-only aggregates/history, authorization management, typed-grant backup compatibility, and revision-based UI invalidation. Current administrators remain all-account; super-administrator behavior is future-only. Under #121, four TEST migrations, isolated CORS application, manifest registrations, automatic API/web/jobs delivery (`37090cf`), real-login responsive/revocation acceptance, dedicated-viewer cleanup, and a live version-10 backup/file restore preflight passed; see [evidence](releases/2026-11-01-account-visibility-validation.md). The later isolated PROD rollout is recorded above; this historical TEST acceptance does not establish new feature-specific PROD browser checks.

## TEST delivery automation

[TEST deployment feedback](plans/2027-01-02-test-deployment-feedback.md) closed under [#174](https://github.com/bluewuxi/family-ledger/issues/174) after successful full publication. [#176](https://github.com/bluewuxi/family-ledger/issues/176) tracks the first verification-only skip, the next full release, timing evidence and proposed selective web and backend deployment. Phases 3 and 4 remain deferred.

Deployed to TEST on 2026-10-26 under #113: GitHub CI for `test`/`main`/PR, OIDC TEST deployment, complete migration approvals, conservative code-only change-set gates, publication verification and operator recovery. The first full release and identical-commit retry passed with matching artifact digests; empty backend changes are handled safely. Read-only database baseline and restricted IAM boundaries were verified. Historical SQL was not replayed and production was not deployed. See [TEST automatic deployment](test-auto-deployment.md).

## Test Deployed: Transaction Balances and Opening Entries Hotfix (2026-10-12)

- Deployed to test under issue #112: transaction forms load explicit native cash balances for investment and daily-expense accounts. Missing balance/configuration data blocks saving instead of displaying zero. Bank transactions default to deposit, with opening balance last; create/update validation and a partial unique index allow only one opening balance per account.
- The test migration applied without changing financial records. Focused service/frontend and disposable PostgreSQL checks, typecheck and build passed. CloudFormation reached `UPDATE_COMPLETE`, Lambda update succeeded, and CloudFront invalidation completed. Live health/auth checks, viewer/admin balances, Hong NZD balance parity (`80094`) and duplicate-opening rejection passed. Authenticated browser checks were skipped at the user's request. Production was not deployed.

## Test Deployed: API Error Tracking (2026-10-12)

- Deployed to test under issue #109: structured redacted raw-error diagnostics, reviewed INFO/WARN/ERROR classification, admin-only ERROR queries and handling state under `Data maintenance`, atomic observation deduplication and recurrence tracking, and a 30-day policy for project CloudWatch groups.
- Applied the additive migration and verified restricted database access. CloudFormation reached `UPDATE_COMPLETE`; all six test log groups retain 30 days. Live API authorization, CloudWatch query, summaries and event details passed. Authenticated responsive verification was deferred by the user. Production was not deployed.

## Stage 0: Project Foundation

- Monorepo setup
- Frontend skeleton
- API skeleton
- Jobs skeleton
- Shared types
- Documentation
- CI

## Stage 1: Supabase Schema, Auth Verification, and Role Model

- Initial database migrations
- `profiles`
- `user_roles`
- Shared core business tables with audit fields
- Supabase JWT verification in Lambda API
- Role loading

## Stage 2: CRUD Through Lambda API

- Account CRUD (implemented, including non-confidential trading info and SSM-backed trading password reveal/update)
- Instrument CRUD (implemented)
- Transaction CRUD (implemented; all-account filters, sortable transaction/settlement date, instrument and type headers, server pagination, buy/sell price display, and numeric detail normalization)
- Atomic transaction mutations (implemented: parent, linked cash settlement, owned historical price, and affected snapshots commit together; revision conflicts reject stale calculations, and failures expose safe Chinese reasons)
- Admin-only write APIs
- Viewer read APIs

## Stage 3: Holdings and Dashboard

- Holdings calculation (implemented: native-currency quantity, cash balance, average-cost carrying value, opening entries, and valued holding rows)
- Portfolio summary (implemented: reporting-currency dashboard cards using stored prices, FX rates, and dashboard quote cache where available)
- Account purposes (implemented: investment, daily expense, and education accounts; investment-only dashboard and dedicated flow pages)
- Education logical fund and shared cashflow UI (deployed to test on 2026-10-04, #101): [specification](specs/education-reserve.md); manual multi-currency reserve, dedicated remaining/used summaries, independent domain totals, additive schema and verified seven-entry legacy cutover. Authenticated responsive checks passed at all five required sizes; version-6 backup checks and restore dry-run passed.
- Family cashflow navigation (deployed to test under #103; authenticated responsive acceptance passed on 2026-10-06): one Family cashflow entry with Daily transactions, Education activity, and Cashflow report tabs; isolated URL filters and legacy route redirects. No schema or calculation changes.
- Derived portfolio snapshots (implemented and deployed to test; separate cutover completed on 2026-09-23 after fresh backup and exact parity verification)
- Dashboard account allocation and holding allocation (implemented; securities by account plus pooled cash, with explicit incomplete/negative distribution states)
- Holding detail page (implemented: account/instrument drill-down with valuation, transactions, dividend summary, linked cash-leg context, and price context)
- Account detail page (implemented: account-level current value, snapshot trend, holdings, recent transactions, cash balance context, and warnings)
- [Dedicated currency allocation and prospective listed closures](plans/2026-12-14-market-closures-and-currency-allocation.md) implemented locally. Calendar eligibility begins on 2026-12-20. Publication and historical recovery are separate, and visual acceptance is user-deferred.

- Investment overview performance and layout (deployed to test on 2026-10-08, #105): API cumulative profit and asset ratio, shared live valuation for dashboard/holdings, default one-year period-profit tab with an asset-trend tab, full curves and sparse hover nodes, and paginated read-only snapshots in data maintenance. Dashboard authenticated responsive acceptance passed on 2026-10-08; holdings and snapshot-tab visual acceptance remain separate. See [investment overview specification](specs/investment-overview.md).
- Dashboard display hotfix (deployed to test on 2026-10-08, #106): rounded whole monetary totals, vertical chart cursors with daily tooltips, and bounded recent trades matching the trend panel height with a full-history link. Authenticated responsive visual checks are deferred at the user's request.
- Trading-day movement correction (deployed to test on 2026-10-08, #107): `Current business-day change` uses only current-business-day quotes or estimates, excluding stale prices and published historical closes. Eligibility is data-based, including funds only when a current estimate/quote exists. The original participating-only percentage denominator is superseded by the total-assets contract below.
- Dashboard percentage and live-curve correction (deployed to test on 2026-10-08, #108): daily movement percentage uses current total investment assets, including cash and instruments excluded from the numerator. Both trend tabs connect the live valuation endpoint to its valid predecessor, preserving actual gaps and color crossings. These contracts are maintained in the [investment overview specification](specs/investment-overview.md#dashboard-composition-and-trends) and [API documentation](api.md#dashboard-read-api), with focused regression verification.

## Stage 4: Prices, FX, and Scheduled Jobs

- USD-centered price/FX storage foundation (implemented: currencies, exchange rates, instrument prices, job/provider run audit tables)
- Frankfurter FX maintenance handler (implemented: scheduled Lambda handler syncs account-base currencies, supports optional historical date fetches, logs structured EventBridge context, and relies on retry-safe inserts)
- FundRock PIE unit price maintenance handler (implemented: scheduled Lambda handler ingests latest public FundRock unit prices for seeded Foundation Series PIE funds)
- Market-data source registry (implemented: code-backed definitions for Frankfurter, Yahoo Finance, Eastmoney, FundRock, and Kernel estimate, with capabilities, acquisition methods, configuration types, statuses, and canonical run names)
- Stock/ETF price providers (implemented: enabled database-configured Yahoo Finance and Eastmoney instruments use best-effort public market data)
- Kernel S&P 500 (Unhedged) estimator: switched to published USF NTA with the following-NZX-date mapping, actual-anchor precedence, correction-aware atomic refresh, and resumable historical snapshot repair. Test cutover validation is described in [Kernel NTA repair](operations/kernel-nta-repair.md).
- Price-source adapters for `yahoo_finance`, `eastmoney`, and `kernel_estimate` (implemented for enabled instruments)
- EventBridge jobs for prices and snapshots (implemented for price updates, FX updates, and portfolio snapshots)
- Portfolio snapshots (implemented: daily USD-canonical aggregate and account-level snapshots with NZD/USD/CNY API display)
- Data maintenance UI (implemented: first/default `Data sources` tab, Kernel anchor drawer, FX, price, task log, data backup monitor, and data restore instruction tabs with filters and offset pagination where applicable)
- Settings user preferences (implemented: report default currency, gain/loss color convention, and light/dark theme backed by profiles)
- User access management (implemented: admins can view existing application users, maintain `viewer`/`admin` role, and pause/resume access)
- Password management: opaque-session migration adds self-change and administrator temporary-password reset; no email recovery. Local implementation verification is separate from operator cutover and authenticated visual acceptance.

## Stage 5: Tax-Assist and Reports

- Monthly value bridge (implemented: snapshot-based `Asset change = net principal flow + cash adjustment + valuation movement`; dividends flow through snapshots into `Valuation movement` rather than a separate family-facing section)
- Monthly family review report (implemented: extends the monthly bridge with account contribution, buy/sell activity, linked settlement context, cash calibration notes, data-quality warnings, saved family notes, review completion status, and print-friendly export)
- Tax notes
- Tax-year summaries
- CSV export
- Report generation

## Stage 6: Deployment Hardening and Backup/Export

- S3 deployment (implemented in SAM/CloudFormation templates and deploy scripts)
- API Gateway/Lambda deployment (implemented in SAM/CloudFormation templates and deploy scripts)
- Secrets handling (implemented through SSM parameter references for API/jobs runtime)
- Ledger backup (implemented: scheduled public-ledger Postgres RPC snapshot export to encrypted private S3 with 30-day lifecycle retention, running-batch-job guard, and restore dry-run validation)
- User-facing CSV export
- Monitoring/logging (implemented for job audit tables and structured CloudWatch logs; alarms/DLQ hardening pending)

## Stage 7: Reporting Currency Selector and Charts

- Dashboard reporting currency selector (implemented: `NZD`, `USD`, and `CNY`)
- Holdings reporting currency selector and filters (implemented: account, asset type/cash, and currency filters with valued totals)
- Dashboard asset trend chart (implemented: uses portfolio snapshots)
- Dashboard account allocation chart (implemented: uses current investment security values by account and pooled cash)
- Dashboard daily trade count, holdings allocation chart, and business-day countdown (implemented)

## Spending Queries and Statements

- Deployed to test (2026-10-01, #96): own/counterparty suffix fields and filters, multi-card CCB imports, debit counterparty names/summary-location descriptions, rebate/repayment/FX suggestions, metadata redaction, pending import cancellation, import counts, Refunds and cashback wording, and exact total-page pagination.
- Release reset completed: removed 941 imported spending transactions and 5 import batches after a verified backup; retained all 3 spending accounts. Protected account/investment data hashes were unchanged. Pre/post version-4 backups passed restoration dry runs; schema, API health/auth boundary, runtime configuration and current assets passed. Bank-specific import/preview/undo acceptance remains separate from the general responsive checks passed under #103. See [deployment evidence](deployment.md).

- Deployed to test on 2026-09-27 (#91): [spending specification](specs/spending.md) for CCB debit/credit and BNZ; automatic strict UTF-8/GB18030/UTF-16 detection; bank-specific dates; import previews, duplicates, atomic confirmation/retry and undo; simplified classification/manual rows; bulk tags; monthly and tag charts; retained CSV/PDF sources.
- The 2026-09-27 schema cutover used verified empty spending tables and required no data backfill. That historical prerequisite is not a restriction on current use. Spending amounts have been serialized as exact strings since backup version 4; see [backup and restore](operations/backup-restore.md) for the current format.
- Local parser/storage tests, isolated PostgreSQL concurrency/undo/backup-restore checks, typecheck and build passed. Deployment health, runtime config/current assets, schema and version-4 backup checks passed. Bank-specific import/preview/undo acceptance remains delegated to the user. The empty-data state recorded at that release does not establish current environment contents. General family cashflow responsive acceptance later passed under #103; it does not establish acceptance of all bank-import flows.
- TEST received the redesigned schema in place of the 2026-09-24 is_spending/statement-month model; later releases extended the backup format.
- PDF extraction, budgets, FX conversion and investment integration remain out of scope.

UI refinement: filters use draft values and explicit Search/Reset actions. Applied filters remain in URLs; tab changes discard drafts and restore applied conditions. Legacy `tab=accounts` retains valid date bounds only before redirecting to spending, because its account IDs belong to a different domain. Transaction filters, pagination, and sorting also use URLs. Date presets use the shared application business date. No financial schema or calculations changed. This revision was deployed to TEST under #103 on 2026-10-06, with authenticated responsive acceptance at all five required viewport sizes.

## Account Detail and Staged Loading (2026-10-12)

Implemented cached-first valuation with explicit refresh, parallel quote providers and batch writes, batch latest-price candidates, staged accounts/transaction dependencies, shared instrument/history reads, and bounded future-JWT read recovery. Account detail now shows investment profit and dashboard-compatible trend tabs; range controls belong to the chart panel, cash remains in holdings, recent trades span the available width, and parent links share one component. Spec: [investment overview](specs/investment-overview.md).

Deployed to TEST under #110 from `a38f899`; focused verification, typecheck/build, and live release checks passed. See the [release record](releases/test-release-history.md#staged-investment-loading-and-account-detail-release-2026-10-12). Full authenticated cross-page responsive acceptance and comparable real-world before/after latency measurements remain outstanding and must not be inferred from the local account-detail checks.

## Open rules-review follow-ups

The [review/remediation plan](plans/2026-10-30-rules-review-and-remediation.md#implementation-gap-register-retained-in-this-plan-outside-tasks-1-6) retains these items outside completed documentation work:

- G1 (code delivered; online migration application not separately evidenced): lossless serialization of financial numeric backup fields before JavaScript decoding, with versioned writer/reader compatibility. The version-8 writer and its source migration were committed with [issue #119](releases/2026-10-31-backup-and-snapshot-integrity.md); the current writer emits [format 16](operations/backup-restore.md), retaining the numeric-serialization behavior. The original version-8 delivery checkpoint is historical. Later complete migration manifests and TEST/PROD code publication include that source, but this record does not establish a separate online application or registration receipt for that migration.
- G2 (code delivered): the investment cached fast path requires explicit investment purpose. Omitted-purpose snapshots keep all-account scope, and trends remain investment-only. The code-only correction was included in the same #119 source scope and later [TEST/PROD publication](releases/2026-12-09-prod-automatic-deployment.md); no schema migration was required. Callers should still pass `purpose=investment` explicitly.
- G3 (local synthetic verification complete; external operator evidence pending): the October 31 rehearsal verified then-current recovery through all real migrations and all 21 nonempty backup tables, actual gzip/dry-run/transactional load, exact re-export equality, Auth dependency rejection and late-failure rollback. Real S3/Auth/SSM recovery is not established by that fixture, and it does not cover later backup formats.
- G4 (deferred by user pending major Auth redesign): define extra-password attempt budget/cooldown/scope/recovery and durable enforcement before claiming abuse protection. Existing role/scrypt checks remain; no global lockout has been implemented.

The original documentation remediation did not fix these items. G1/G2 source recorded under #119 is included in later [TEST/PROD code publication](releases/2026-12-09-prod-automatic-deployment.md); the original #119 source-only receipt did not establish online SQL application. G1 still lacks a separate migration-application receipt in that record. G3 remains synthetic recovery evidence, and G4 remains deferred.

## AWS authentication TEST delivery

TEST authentication migrated to Lambda/DynamoDB opaque sessions on 2026-10-31. Infrastructure, SQL, user initialization, live synthetic authentication, backup and automatic release verification passed. Real-user first-change/login and five-viewport visual acceptance passed; see [cutover evidence](releases/2026-10-31-auth-test-cutover.md). Account visibility followed under #121. The later isolated PROD rollout is recorded in [current deployment](deployment.md#current-isolated-deployments); this dated TEST acceptance does not establish new feature-specific PROD browser checks.

## Market data recovery TEST rollout (2026-11-04)

The two new migrations, 39 authorized price inputs and 166-date snapshot reclassification are verified on TEST: 152 dates available and 14 user-confirmed closure dates pending. Automatic TEST application delivery passed for 412eee0; Kernel estimation-anchor pairing remains pending, and the user explicitly waived visual acceptance for this rollout; see [rollout evidence](releases/2026-11-04-market-data-recovery-test.md).

## Custom investment groups — TEST delivery

Current classification, scoped grouped allocation, administrator maintenance and backup format 16 were delivered to TEST under #134 at `99941b0`; see [automatic delivery evidence](releases/2026-11-06-investment-groups-test-delivery.md) and the [plan](plans/2026-11-06-investment-groups.md). Migration 20261106120000_investment_groups.sql was independently applied after compatibility verification, then registered without replay; see [schema-first evidence](releases/2026-11-06-investment-groups-test-schema.md). Dual-theme, five-viewport read-only local administrator/drawer/viewer acceptance is complete; shared write scenarios remain unperformed under the user's restriction. See [acceptance evidence and limits](releases/2026-11-06-investment-groups-local-acceptance.md). No scheduled format-16 cloud backup run is claimed. Group history and evaluation/migration of existing revision mechanisms remain deferred as [design TODOs](specs/2026-11-06-investment-groups-design.md#future-todo-evaluate-existing-revision-mechanisms).
