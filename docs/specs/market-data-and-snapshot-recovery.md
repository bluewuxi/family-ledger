# Market Data Acquisition and Snapshot Recovery

**Status:** Maintained product specification. Historical rollout status: additive TEST migrations and authorized historical reclassification/repair verified; automatic TEST delivery passed for `412eee0` with visual acceptance explicitly waived by the user ([TEST rollout evidence](../releases/2026-11-04-market-data-recovery-test.md); [historical plan](../plans/2026-11-04-market-data-and-snapshot-recovery.md)).

## Objective

Define the maintained product rules for market-data acquisition caching/leases, fund publication timing, formal weekday/weekend snapshot eligibility, historical gap recovery, read-time predecessor fallback and legacy Kernel actual-anchor pairing.

## Scope and exclusions

- **In scope:** Quote caching and refresh floors, partial batch persistence, source/instrument leases, `price_publication_lag` and joint-session fund publication timing, weekday/weekend/closure/FundRock/Kernel snapshot eligibility, bounded historical recovery retries, authorized-scope predecessor lookup and revision-guarded atomic publication.
- **Excluded:** Scheduled job deployment/operator procedures (owned by [Market data and jobs operations](../operations/market-data-jobs.md) and [Deployment](../deployment.md#scheduled-jobs)), live repair execution authority (owned by [Kernel NTA repair](../operations/kernel-nta-repair.md) and operator authorization), and adopting new upstream providers or fallback endpoints without a maintained data-source decision.

## Cross-layer contracts

- [Data model — Market data foundation](../data-model.md#market-data-foundation) and [Portfolio valuation snapshots](../data-model.md#portfolio-valuation-snapshots)
- [Time policy](../time-policy.md)
- [Investment overview — Snapshot recovery](investment-overview.md#snapshot-recovery)
- [Market data and jobs operations](../operations/market-data-jobs.md) *(operational procedures, distinct from product rules)*
- [Kernel NTA repair](../operations/kernel-nta-repair.md) *(operator repair procedure)*
- [Local testing — Validation](../local-testing.md#validation)
- [TEST automatic deployment](../test-auto-deployment.md)

## Acquisition

The browser requests valuations through the API. API/jobs use typed source capabilities and batches; a business batch may use bounded per-instrument HTTP requests when the source has no verified native batch endpoint. Yahoo and Eastmoney supply intraday quotes; FundRock supplies published daily unit prices; Kernel supplies explicitly estimated NTA-derived values. Manual-only prices never cause automatic requests.

Ordinary valuation reads reuse the five-minute quote cache. Explicit refresh has a sixty-second per-instrument/source floor. Reporting-currency changes, filters, and chart-range changes do not force fresh quotes. Initial reads display the cached valuation before due acquisition. A visible dashboard schedules one automatic read from the difference between the server deadline and valuation time. On return to the foreground, run overdue work once. After errors or an unchanged overdue hint retry after three minutes or the later server deadline. Preserve eligible same-day quotes and their acquisition times through expiry and after close until the app date changes. At the app date boundary revalue from cache even without an intraday hint. Server refresh hints suppress daily-only polling and pause automatic weekend acquisition using the source market's local date. Verified listed holidays pause polling until the next eligible local day. Off-exchange funds bypass intraday cache and acquisition entirely.

Per-item results retain completed successes when another item fails or the quote batch reaches its six-second deadline. Two upstream requests per source may run concurrently; FundRock still reads one page per business batch. Source date/time, acquisition time, source identity, currency, and price kind are distinct facts. A recent acquisition timestamp does not establish that the underlying quote is recent.

Source/instrument leases coordinate concurrent Lambda requests. Expired leases can be reclaimed; stale owners cannot complete newer work. Preserve newer quote dates/acquisition instants, exact decimal boundaries, and manual-price precedence. Do not adopt another endpoint or fallback source without the maintained data-source decision.

### Fund publication timing

The [confirmed calendar design](2026-12-22-investment-market-calendars-design.md#actual-nav-publication-and-scheduled-acquisition) specifies `price_publication_lag` as `smallint NOT NULL DEFAULT 0` with a nonnegative constraint. Zero adds no business-day wait. It leaves market close checks, publication hours, source capabilities and manual-only settings intact. The following acquisition paths remain in place.

- Foundation Series US 500, NASDAQ 100 and Total World expect actual NAV around T+1 at 19:00 Auckland time. Keep the daily 20:00 Auckland FundRock document check. A later file may report an earlier valuation date.
- Kernel actual NAVs are entered manually from the authenticated dashboard, available no earlier than T+2. No entry deadline applies. Until activation the standard batch retrieves USF. After [cutover](2026-12-22-investment-market-calendars-design.md#historical-boundary), derive Kernel estimates from committed FundRock US 500 unit NAVs in the 20:00 run, retrying incomplete work even on an unchanged document.

The lag field does not change snapshot eligibility. Neither a publication holiday nor an elapsed deadline proves that the source skipped a valuation. Preserve the original valuation date, price kind and existing anchor safeguards.

With an effective [observed session policy](2026-12-27-market-sessions-design.md#fund-publication), count distinct NZX and optional underlying venues on the same date. Skip weekends and any confirmed full closure once. A shortened open session counts. An unresolved weekday that can affect the result defers the date and overdue alert. It cannot suppress a retrieval. T+0 needs no later opening. Use the historical calendars for days preceding the boundary.

For Foundation, start with the latest eligible FundRock NAV. The next valuation is the first joint opening after that NAV. Count the configured lag after this valuation before testing the 21:00 Auckland grace boundary. With no usable basis, show the missing evidence separately. Keep the outstanding valuation date in view as snapshot coverage advances. For Kernel show the latest mature valuation or the first one awaiting sufficient joint openings. Skip dates with no confirmed joint valuation. A manual entry can arrive later without triggering a request. Session corrections change these expectations on the next read. Only actual valuation inputs can change a NAV or its derived estimate.

## Formal snapshot eligibility

For new-policy dates only, the [listed selector](../../packages/shared/src/listedSessionPrice.ts) governs automatically priced active stocks and ETFs on covered venues. All snapshot writers load the effective evidence. Without a policy row or before its start, retain the dated rules below. Missing evidence blocks carry while permitting exact-price recovery. A weekend or verified closure preserves the original basis across contiguous justified gaps. An invalid mapping, unsafe action or missing FX prevents publication. Carry never creates a price.

Only a validated successful historical lookup without the required close on an open day establishes a presumed suspension. Keep the existing retry work, including after resumption. Count missing open sessions only. Keep days 1–2 silent for maintenance, remind on days 3–5 and request review from day 6. A reviewed suspension suppresses its own dated requests. A failed source requires exhausted bounded retries before provisional use. Unsupported security history remains outstanding. Eastmoney index history does not establish security history support.

The revision guard covers all writers. Queue affected dates through the next actual close inclusive for late prices and revised gaps. Recheck inferred closures independently from securities, including venues used only for fund publication. Preserve failures for retry and overlap the next open day and follow-up. A verified late bar reopens missing-price recovery. Never infer a weekday closure from uncertified public cache headers.

The [Stage A decision](2026-12-22-investment-market-calendars-design.md#stage-a-decision-for-issue-160) adds only the reviewed 2026 date and venue pairs under rule `160-v1`. Keep the general December 20 boundary. A matching listing requires the exact computed prior session. For October 26, validate the Kernel actual root and its version-2 pairing against the stored October 23 and 27 USF observations. An intervening title, changed announcement or unresolved pairing blocks carry. For November 26, retain the ordinary Adminis winner and use the equal, independently identified November 25 FundRock NAV for valuation only under the approved product checks. No other Adminis carry is allowed. Exact actual inputs retain priority. Both fund notices use `FUND_NAV_AS_OF` with the actual date and source. Preserve evidence failures separately from missing closes. December 22 remains outside the rule. Reconciliation, publication and service restoration require separate authority.


Snapshot dates retain the global Asia/Shanghai 06:00 business cutoff. A scheduled run uses its original event time to derive the last completed date.

- On weekdays, automatically priced nonzero listed holdings and pre-cutover Kernel positions require an eligible historical price for the snapshot date. From 2026-12-20, [MD-CALENDAR-001 and MD-VALUE-001](2026-12-14-market-closures-design.md#md-calendar-001) permit automatically priced listed securities on a verified full-day closure to use the immediately prior open session's unadjusted, non-estimated matching provider and symbol close. Resolve the pricing exchange first, falling back to the instrument exchange. A stale quote, early close or unknown venue/year cannot satisfy this rule. Exact prices retain precedence. From cutover, [eligible Kernel carry](2026-12-22-investment-market-calendars-design.md#daily-valuation-and-corrections) uses the latest qualifying actual or estimate. Retain its date and kind. Suppress repeat daily movement and historical acquisition for a satisfied carry.
- At every snapshot date, the configured automatically priced non-listed FundRock source uses its latest eligible published NAV on/before the date, including historical weekdays. A conflicting explicit source symbol disqualifies the winner. Its selected valuation record must be an unadjusted, non-estimated FundRock NAV; preserve actual-date provenance in informational `FUND_NAV_AS_OF` notices when carried. There is no effective-date gate or special historical simulation mode. Manual winners and disabled targets retain legacy behavior. Missing all eligible NAVs remains pending. Daily-at-most publication does not guarantee a daily file; no future NAV is shifted backward. [Correction evidence](../releases/2026-11-28-fundrock-nav-date-limit-fix.md) separates local implementation from deployment and authorized historical execution. Changing the rule does not request historical catch-up or rewrite stored values. Adminis and other late estimates retain their existing exact-date weekday requirements.
- Saturday/Sunday snapshots use the latest eligible historical price on or before that date and reconstruct that day's actual transactions, holdings, and cash. They are real weekend snapshots, not copies of Friday's complete valuation.
- Manual-only/disabled automatic-price targets retain their configured manual valuation behavior. Cash has no security-price requirement. A missing prior comparison close does not invalidate independently available asset values.
- Existing FX rules remain: use valid as-of valuation FX and exact transaction-date FX where required; never invent future FX, zeros, or partial totals.

Every write path applies the same eligibility policy, including scheduled generation, transaction-driven recalculation, and repair. Missing necessary data records a durable pending date. Existing invalidated records remain auditable but are excluded from usable history. A valid transaction is not rejected merely because a derived snapshot cannot yet publish. Publication and pending status are committed under existing ledger revision/transaction guards.

## Historical recovery

Gap state is independent of successful job execution and snapshot repair watermarks. Group consecutive dates for each source/instrument into bounded historical queries. Current Yahoo history reuses the existing daily-bar endpoint, unadjusted close parser, and exchange confirmation rules. A source without an implemented historical adapter reports unsupported history and retains an intervention-needed gap.

Successful items persist even if another date is unavailable. Source-owned corrections retain decimal before/after provenance and atomically invalidate affected snapshots. They do not remove or overwrite manual/transaction-owned prices. New dated inputs wake matching gaps and pending snapshot work.

Transient failures use bounded 5/15/60-minute recovery intervals; rate-limit delays can extend them. Historical gaps then receive daily probes, stopping automatic probing after seven unsuccessful daily attempts. Unpublished dates, unsupported history, transport failures, and intervention states remain distinct. Verified in-policy closures skip historical probes and missing prior closes target the open date. Original gap rows remain auditable. [MD-STATUS-001](2026-12-14-market-closures-design.md#md-status-001) separates source requests from calendar-day coverage.

Bound each invocation by remaining time. Persist progress and cooldowns; pending old dates must not starve newer complete dates. Snapshot maintenance reports incomplete work rather than claiming full coverage, while preserving later successful publications. Existing administrator retrieval actions can request retries; viewer reads do not gain ingestion permissions. Scheduler delivery retries and Lambda execution retries are different mechanisms and require separate operational verification.

## Reads and reports

Historical date lookup resolves the newest valid snapshot at or before the requested date in the same authorized account/purpose scope. Return requested date, actual snapshot date, fallback flag, and reason; no predecessor means unavailable. Never persist a duplicate snapshot solely to fill a query date.

Carried assets retain the predecessor's ledger/principal state and saved conversion rates. Charts identify carried segments and actual dates; they do not fabricate actual snapshot markers or count a carried value as another day's investment gain. Current live valuation remains a distinct endpoint using the latest ledger.

Monthly opening/closing asset values can carry with explicit actual-date labels. When boundaries do not cover the requested month, full-month gains, reconciled attribution, and contribution percentages remain unavailable. Requested-month transaction/activity lists remain visible independently. A repaired exact boundary restores normal calculations.

Maintenance pagination remains a list of persisted records; invalidated records are visibly unavailable. Recovery counts, earliest missing date, and intervention status appear through existing source diagnostics. Scope checks precede aggregation; do not expose hidden-account reasons. History cache identity includes persisted revision so other Lambda workers' completed repairs become visible.

## Persistence, validation, and delivery

Additive schema stores acquisition state/attempts, source-price revisions, quote occurrence timestamps, pending snapshot dates, and snapshot availability. Server-only RPCs enforce ownership and atomic writes. Backup format 13 includes durable recovery/audit state and excludes active lease ownership on restore; legacy formats remain readable.

Run the acquisition, recovery, snapshot availability/client, provider/ingestion, holdings/dashboard/account, trend/monthly, time-policy, snapshot catch-up/revision, and backup/restore checks described in [local testing](../local-testing.md), plus lint/typecheck/build. Database fixtures use disposable loopback clusters. Authenticated UI acceptance requires the user's real login and all five maintained viewports.

Preparing migrations does not authorize applying them. Deployment must not silently certify/rewrite older snapshots under stricter eligibility. Produce a read-only impact audit first, then obtain separate authorization for reclassification, repair, configuration changes, and TEST delivery through the [existing gates](../test-auto-deployment.md).

## Independent Kernel actual anchors

The following NTA pairing rules are retained for legacy operation. Active Foundation roots follow the [same-date ratio](2026-12-22-investment-market-calendars-design.md#manual-actuals-and-dated-estimates).

Actual prices remain usable before NTA pairing. A latest applicable unpaired actual root blocks its following estimate interval; no older-root fallback is generated. NTA title dates map to the same actual/estimate valuation date, including Monday. Only version-2 references pair roots; legacy shifted references remain audit-only. Publication time gates eligibility. The financial ratio and snapshot eligibility/revision protection remain unchanged. Late pairing resumes eligible estimates and pending snapshot repair. TEST migration, actual-root adoption and automatic application delivery are verified in the [rollout record](../releases/2026-11-04-kernel-independent-anchors-test.md). The user explicitly waived visual acceptance for this change, including maintenance copy and pending-pairing display (2026-11-04); record user-waived, not passed. See the [approved design](2026-11-04-kernel-pending-anchors-design.md).

## Acceptance Criteria

### Business Acceptance Criteria

- **Caching, refresh floors and partial batch resilience:** Ordinary valuation reads reuse the five-minute quote cache; explicit refresh enforces a sixty-second per-instrument/source floor; off-exchange funds bypass intraday cache/acquisition; per-item batch failures or six-second deadlines retain completed successes without losing manual-price precedence or newer timestamps.
- **Weekday, weekend, FundRock, Kernel and closure eligibility:** Snapshot dates follow the global Asia/Shanghai 06:00 cutoff. Weekdays require eligible historical prices (with verified full-day listed-market closure carry from 2026-12-20, FundRock latest-eligible-NAV carry with `FUND_NAV_AS_OF` provenance, and post-cutover Kernel carry); weekends reconstruct actual day transactions, holdings and cash using latest eligible prices on or before the date; missing required inputs record a durable pending date without rejecting valid transactions.
- **Discriminating check (authorized historical lookup):** Historical date lookup stays within the authorized account/purpose scope and selects the newest valid snapshot on or before the requested date, returning requested date, actual snapshot date, fallback flag and reason. No predecessor yields unavailable; no duplicate snapshot is persisted to fill a query date, and hidden-account reasons are never exposed.
- **Failure, recovery and revision boundaries:** Transient failures back off at 5/15/60-minute intervals and historical gaps stop automatic daily probing after seven unsuccessful daily attempts; source corrections preserve decimal before/after provenance and atomically invalidate affected snapshots without overwriting manual/transaction prices; stale leases and stale revisions cannot overwrite newer work.
- **Operational separation:** Product rule updates never silently certify or rewrite historical snapshots; migration application, reclassification and live repair require a read-only impact audit and separate operator authorization.

### Applicable Global Acceptance Criteria

- Follow [Validation](../../AGENTS.md#validation), [Review](../project-workflow.md#review), [Verification entry point](../local-testing.md#verification-entry-point) (acquisition, recovery, snapshot availability/catch-up, provider/ingestion, Kernel estimation, portfolio snapshots/trend/monthly, time-policy and backup checks plus disposable PostgreSQL fixtures where affected, and `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`), [Authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance) (when UI changes apply) and [Completion reporting](../operations/project-workflow-procedures.md#completion-reporting).
- **Verification limits:** Synthetic provider/snapshot fixtures and disposable local PostgreSQL clusters do not establish live upstream provider availability, EventBridge delivery retries, deployed Lambda execution or authenticated UI acceptance.
