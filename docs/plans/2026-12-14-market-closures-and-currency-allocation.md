# Daily snapshot coverage and currency allocation implementation plan

**Status:** Approved on 2026-12-14 and implemented locally on 2026-12-15. Listed-session rules start on 2026-12-20 inclusive. Historical execution, publication and Kernel opt-in remain separate. The user deferred visual acceptance.

**Baseline:** `codex/market-closures-currency-allocation` from confirmed `test` at `aff27492bbbfeffdea89a54a2b94ad5b8179496f`. The starting main checkout was clean and had an identical tree. This plan covers the [closure proposal](../specs/2026-12-14-market-closures-design.md) and [currency proposal](../specs/2026-12-14-currency-allocation-design.md). Existing [recovery](../specs/market-data-and-snapshot-recovery.md) and [investment](../specs/investment-overview.md) contracts remain in force.

## Approved decisions

| Decision | First release | Consequence |
| --- | --- | --- |
| Closed sessions | Reviewed venue calendars for listed prices, with a distinct USF/NZX decision for Kernel | Eleven prior dates are candidates for a separate review. The Kernel decision could add one after evidence review. |
| November 26 fund input | Preserve the [Adminis boundary](../operations/market-data-source-archive.md#manual-api-backfill-scope) and seek dated evidence | The date stays pending even if all US closes qualify. A durable scoped exception would require new approval. |
| Currency definition | Instrument denomination plus cash across all held currencies | A NZD fund remains NZD regardless of its holdings. Three reporting currencies continue to be available. |
| FX comparison | Sum daily opening-balance FX effects on consecutive complete dates | Separates translation from remaining balance changes. A gap suppresses the full-period amount. |
| Historical storage | Reconstruct on demand and reconcile to account snapshots | Avoid migration and full-history writes. Validate accuracy and cost before enabling historical charts. |

The currency slice can proceed independently of historical repair. Incomplete dates remain visible gaps. Product approval does not authorize a historical activation date, specific live operations or publication.

## PROD read-only evidence

On 2026-12-14 at 21:30–21:32 Pacific/Auckland, checked the original PROD database only. The previous [December 9 checkpoint](../releases/2026-12-09-isolation-runtime-acceptance.md) is historical context. No current TEST equivalence claim. Used the verified operator identity, bound original project, TLS verification, repeatable-read read-only transactions and rollback. Ran the [existing calculation and comparison](../../scripts/fundrock-snapshot-audit-model.ts) in memory over selected exact ledger export fields. No provider retrieval job, catch-up, repair, configuration change or saved private export.

| Observation | Evidence and implication |
| --- | --- |
| Completed dates from May 22 through December 13, 2026 | 206 = 190 available and matching + 14 pending + 2 other unavailable dates. No required valuation FX blockers among pending dates. Latest available December 10. December 7 is now available. |
| Prior repairs | Both nine-date Adminis sets have the expected provider, NZD currency and unadjusted, non-estimated flags. Found 18 distinct instrument/date revision pairs in the window. All [22 recalculated days](../releases/2026-11-28-bounded-snapshot-recalculation.md) remain available and match. |
| Acquisition work | 45 daily-history requests need attention. 38 have confirmed-closure labels, including June 1 and July 10 which already have usable snapshots. Three are unsupported and four have other reasons. Requests, unique dates and failed attempts are separate measures. |
| December 11 | Latest stored version-2 USF observation was December 10. [NZX published the December 11 NTA](https://announcements.nzx.com/announcement/485480) on December 14 at 10:04 NZDT, after the latest observed standard price job on December 12. Treat as awaiting ingestion. Check the next regular price cycle, pairing, actual estimate date, then repair progress. |
| December 12–13 | Both headers unavailable, currently computable under ordinary weekend rules. Repair starts December 11. Recalculate against fresh inputs after the delayed NTA before drawing final conclusions. |
| Executor | Enabled daily 06:30 Asia/Shanghai, flexible window off, correct target and scheduled time/ID placeholders. Delivery retry limit two within 3,600 seconds. Lambda active, latest update successful, no reserved-concurrency hold or explicit async retry override observed. |
| Execution | Three scheduled events correlated over 72 hours. Auckland December 12 failed twice then succeeded with zero dates. December 13 succeeded with one. December 14 failed once then succeeded with zero. The database also records individual date attempts. Execution works, historical coverage remains incomplete. |

The comparison covers account sets and numeric results, derived totals, availability and saved display FX. It excludes warning equality, original source-document revalidation and an independent SQL view comparison. The read-only checks are separate observations. No exact calendar-to-instrument mapping was activated. The historical candidate list is a classification of blockers, without a simulation of the proposed rules. These figures neither certify a backup nor establish an apply manifest.

### Historical candidates under review

All dates below are in 2026. A prior stored value alone cannot establish eligibility. Verify official coverage, prior open session, winner, actual currency and all remaining inputs before proposing publication.

| Pending date | Missing source or venue | Prior input observed | Proposed treatment |
| --- | --- | --- | --- |
| May 25, July 3, September 7 | Nasdaq and NYSE Arca | May 22, July 2, September 4 respectively | Listed closure candidates |
| June 19 | Both US venues and Shenzhen | June 18 | Require independent confirmation for all three |
| August 31 | London | August 28 | Listed closure candidate |
| September 25 and October 1, 2, 5, 6, 7 | Shenzhen | September 24 and September 30 respectively | Six listed closure candidates |
| October 26 | Kernel via USF on NZX | October 23 actual anchor | Verify reference closure and anchor applicability separately |
| November 26 | Both US venues and non-listed NZ fund | November 25 US closes and Adminis NAV | US closure alone cannot release the date |
| December 11 | Kernel via USF on NZX | December 10 estimate | Normal late-source path first |

## Implementation sequence

Each rule links to an observable outcome. During development add a failing synthetic example to the named fixture before the business change, record its passing result here and retain the rule ID beside the assertion. The [existing lookup catalog](../README.md#maintained-sources) covers spending imports only. No catalog expansion or new automation is required by this proposal.

1. **Calendar and eligibility.** For [MD-CALENDAR-001](../specs/2026-12-14-market-closures-design.md#md-calendar-001) and [MD-VALUE-001](../specs/2026-12-14-market-closures-design.md#md-value-001), add a pure venue/date resolver in `packages/shared/src` and extend [snapshotAvailability.ts](../../packages/shared/src/snapshotAvailability.ts) and shared warning types. Test unknown mappings, early closes, mixed venues, stale winners, holiday chains, blocked Kernel roots and Adminis in `scripts/verify-snapshot-availability.ts` and `scripts/verify-portfolio-snapshot-calculation.ts`. Exit when every writer agrees on publication status, missing inputs and actual-date notices, including pre-activation dates.
2. **Recovery and diagnostics.** Trace [MD-STATUS-001](../specs/2026-12-14-market-closures-design.md#md-status-001) through `apps/jobs/src/services/{portfolioSnapshotGenerationService,snapshotRepairService,priceRecoveryService}.ts`, `apps/api/src/services/{atomicTransactionWriteService,snapshotRecalculationService}.ts`, the repair simulations and maintenance views. Preserve bounded selection and useful retry capacity, including when obsolete gaps precede real work. Check pending, deadline, correction, replay and token conflicts in `scripts/verify-snapshot-catchup.ts` and `scripts/verify-price-recovery.ts`. Verify notices survive backup, restoration, scoped reads and bilingual rendering. Reconcile [time policy](../time-policy.md), [market data](../data-model.md#market-data-foundation), [scheduling](../deployment.md#scheduled-jobs) and recovery documentation. Use same-date Kernel rules from the time policy and shared code where older deployment prose says following-date.
3. **Current currency allocation.** For [FX-ALLOC-001](../specs/2026-12-14-currency-allocation-design.md#fx-alloc-001) add shared DTOs and accumulate unrounded native and reporting values in `apps/api/src/services/portfolioValuationService.ts`. Attach the same `currencyDistribution` shape to investment dashboard and holdings through `dashboardService.ts`. Include reporting currency, valuation instant, total, validity reason and rows keyed by native currency with securities, cash, net and percentage as decimal strings or null. Compare matched responses with mixed accounts, pooled cash, hidden losses, disabled groups and missing prices in `scripts/verify-dashboard-calculation.ts` and `scripts/verify-holdings-calculation.ts`.
4. **Historical proof before UI.** Implement [FX-HISTORY-001](../specs/2026-12-14-currency-allocation-design.md#fx-history-001) and [FX-IMPACT-001](../specs/2026-12-14-currency-allocation-design.md#fx-impact-001) in a focused service beside `portfolioSnapshotService.ts`. Use opt-in `GET /portfolio-snapshots?purpose=investment&includeCurrencyTrend=true&trendRange=1y&currency=NZD` through `apps/api/src/routes/router.ts`. Validate the raw purpose before the router defaults it to investment. For this flag require explicit investment purpose, accept range, optional completed end date and reporting options, reject pagination and comparison combinations, and preserve legacy behavior when absent. Cover omitted purpose at the HTTP boundary as well as the service. Return requested and actual bounds, dated point status, native currency rows, reporting amounts, shares, actual FX dates, period components by currency and total, and unavailable reasons. No global account diagnostics. Exercise synthetic multi-year histories, exits, zero balance, daily flows, parity failures, mixed scopes and stale revisions in `scripts/verify-portfolio-trend.ts` and account-access fixtures. Record cold and cached duration, payload size and query count. Require no per-date database round trips, no changed ordinary read path and completion within existing request limits. Stop the history slice if reconciliation or latency fails.
5. **Investment pages.** For [FX-VIEW-001](../specs/2026-12-14-currency-allocation-design.md#fx-view-001) extend `apps/web/src/components/InvestmentDistributionPanel.tsx`, share the panel with `pages/HoldingsPage.tsx` and wire `pages/DashboardPage.tsx` under the same web source root. Use existing API/session, chart, URL and typed language resources. Test keyboard navigation across three tabs, links, reset, request counts, theme and language state. Update [investment overview](../specs/investment-overview.md), [API](../api.md#holdings-read-api), [snapshot storage](../data-model.md#portfolio-valuation-snapshots) and [testing](../local-testing.md#validation) with approved behavior and examples. Change roadmap status only as milestones actually complete.

## Verification and review

For this proposal, perform author review of the evidence, formulas, links and full new-file diff, run `corepack pnpm verify:checks -- run --check verify:docs` and `git diff --check`. This documentation-only check applies to the proposal phase.

For implementation, run `corepack pnpm verify:checks -- plan --changed` and inspect actual effects and current audits under [local testing](../local-testing.md#verification-entry-point). Add any affected checks beyond this baseline. Review changed fixture dependencies before reconciling fingerprints. Do not bypass blocked checks. Run the following on the finished executable scope.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --profile core --check verify:docs --check verify:snapshot-availability --check verify:snapshot-catchup --check verify:price-acquisition --check verify:price-recovery --check verify:market-data --check verify:yahoo-finance-provider --check verify:eastmoney-provider --check verify:stock-etf-price-ingestion --check verify:fundrock-provider --check verify:fundrock-ingestion --check verify:kernel-price-estimation --check verify:transaction-price-backfill --check verify:transaction-table --check verify:monthly-summary --check verify:account-detail --check verify:investment-groups --check verify:investment-group-api --check verify:investment-groups-client --check verify:valuation-client --check verify:chart-presentation --check verify:i18n-phase3 --check verify:i18n-phase3-client
```

Confirm the core covers holdings, dashboard, trend, account scope, time, snapshots, sessions and backup. Separately run disposable loopback procedures with synthetic data only.

```powershell
corepack pnpm verify:price-acquisition-db
corepack pnpm verify:kernel-price-estimation-db
corepack pnpm verify:snapshot-revision-db
corepack pnpm verify:signed-snapshots-db
corepack pnpm verify:backup-restore-db
```

Use [independent review](../project-workflow.md#review) for the L2 financial/date implementation and L3 repair scope, including all new files, working/index diffs and actual evidence. Review any new permission or migration effect separately as applicable. After user agreement, provide the local login URL with bypass disabled and wait for real login and target-page confirmation. Follow [browser acceptance](../local-testing.md#authenticated-browser-acceptance) for both languages and themes at 320×740, 393×852, 430×932, 768×1024 and a recorded desktop size such as 1440×1000. Record implementation, deployment and visual results separately.

### Local evidence and limitations

Local checks passed on the implementation branch, including lint, typecheck, build, all 53 selected offline checks, and six disposable PostgreSQL checks covering acquisition, Kernel estimates, revision control, signed snapshots, backup restoration and investment groups. The independent reviewer confirmed the fixes to the remaining FX and queue findings. Authenticated browser checks and live request timing remain unverified.

The first allocation and availability examples failed with an absent currency result and missing calendar module, then passed with the shared implementation. The [snapshot fixture](../../scripts/verify-portfolio-snapshot-calculation.ts) covers pre-activation, an open venue on a closed day, an adjusted winning row, actual-date notices, deposits, full exits, reconciliation failures, FX source precedence and a revision change during reconstruction. The [route fixture](../../scripts/verify-auth-routes.ts) exercises the real handler with synthetic transports, including a missing purpose, a scoped investment holding, an absent snapshot, a changed grant revision and denied access to global coverage.

A Windows run of the five-year fixture reconstructed 1,826 daily points with two priced securities, recurring cash movements, two daily FX series and an excluded account. The JSON measured 581,069 bytes. In-memory cold runs took 153–158 ms and a cache hit rounded to 0 ms. Using the real 500-row paging helper with synthetic sources counted 27 simulated reads on a cold load and one revision read on a hit. Prices and FX use opening selections plus the requested window. These figures exclude database, network, Lambda startup and browser time. Verify those costs with an authorized deployment before claiming end-to-end latency. Reconciliation cannot recover the original per-currency split with certainty.

The [coverage fixture](../../scripts/verify-snapshot-catchup.ts) counts 57 attempts across pages, excludes malformed event keys and keeps the latest successful attempt's zero processed days. The currency fixture changes an account's current purpose across ledger revisions and rejects unmatched holdings. The [session fixture](../../apps/web/verify-session-reads.ts) verifies concurrent deduplication and a fresh authorized read after the response completes. The browser has no completed private-response cache. The 60-second result cache is server-side.

The L2 reviewer inspected code and sanitized specifications offline and confirmed the current-purpose, event pagination and browser authorization behavior. Fixes aligned closure eligibility with the valuation winner, paged recovery past 500 retained requests, separated manual and scheduled runs, and prevented invalid closure inputs from creating new closed-day probes. Currency fixes preserve focus, period, end date and return navigation, distinguish verified zero balances from missing history, match the snapshot FX ordering and recheck the revision after reconstruction. The user deferred authenticated visual acceptance. No delivery, migration, job activation or shared data writes were performed.

## Separate historical execution gate

1. Recheck normal ingestion, affected dates and executor health independently for each authorized target. Compare current and proposed rules in a fresh private read-only manifest with exact revision, inputs, hashes, expected account sets, warnings and outside-date controls. Distinguish real missing open-session inputs from calendar-only work. No TEST-to-PROD copying.
2. Request explicit scope by environment, dates, input ownership and permitted writes before enabling historical eligibility anywhere. Separate source repairs, snapshot publication and acquisition-state edits. Keep the current policy for all unapproved dates. No IAM, infrastructure, schema, schedule change or manual run is assumed.
3. Follow [operator recovery](../operations/market-data-source-archive.md#separately-authorized-historical-recovery), [backup](../operations/backup-restore.md) and [delivery](../operations/project-workflow-procedures.md#delivery-scope-and-workflow). Verify a fresh exact backup and restore preflight, writer containment, active jobs, locks, manifest drift and rollback rehearsal. Stop on conflict. Publish only approved complete dates in revision-guarded batches of at most 30. Preserve newer tokens and all unrelated values. Reconcile an uncertain result before retrying.
4. Compare exact account sets and values, family view, saved FX, canonical warning multisets, pending removals, revisions and unaffected rows. Repeat audit to prove zero additional writes. Observe the next normal maintenance cycle. Report residual blockers individually. Claim full coverage only if every expected completed day is available and reconciled.
