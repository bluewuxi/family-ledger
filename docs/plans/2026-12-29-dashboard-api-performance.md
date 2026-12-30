# Dashboard API performance and TEST follow-up

**Status:** Implemented and reviewed under [#166](https://github.com/bluewuxi/family-ledger/issues/166). See [authenticated measurements](#authenticated-api-measurements) and the [#165 frontend plan](2026-12-29-frontend-performance.md).

**Goal.** Reduce time to the first usable trend without delaying the first valuation, changing a financial result or increasing provider traffic. Start with the repeated date lookups. Evaluate database concurrency and quote changes separately so each improvement can be measured and reversed independently.

## Completed local repairs

Baseline `task/frontend-performance` at `ea52b8c8b33b98f6a2e3f415f1c457137047ecf8` matches the [successful TEST run](https://github.com/bluewuxi/family-ledger/actions/runs/52450724765). The user confirmed the signed-in Dashboard layout, both trend tabs and historical inspection at 320×740, 393×852, 430×932, 768×1024 and 1440×1000 **before** the corrections.

| Finding | Local correction | Evidence |
| --- | --- | --- |
| The public NZD flag returned HTTP 200 with `application/octet-stream` and `nosniff`. The publisher checked only bytes. | [Publication helpers](../../scripts/fl-rebuild/publish-web.ts) map SVG, PNG, WebP, ICO and web manifest types. [Shared CI publisher](../../scripts/deploy-fl-ci.ts) invalidates `/flags/*` and requires `image/svg+xml` for served SVGs alongside the byte check. [CurrencyFlagIcon](../../apps/web/src/components/CurrencySelect.tsx) uses `?v=2` to replace stale browser metadata. | [Delivery fixture](../../scripts/verify-fl-delivery.ts) covers mapping, missing and incorrect headers and charset parameters. In isolated Chrome, 0/7 built flags decoded with the old type, 0/7 after unchanged-byte HTTP 304 responses and 7/7 after a fresh versioned request with the corrected type. |
| The two percentage-sized distribution rings initially received Recharts dimensions of `-1`. | [DistributionPanel](../../apps/web/src/components/DistributionPanel.tsx) uses responsive `PieChart` directly inside the existing CSS square. Trend geometry and data are unchanged. | The [dense fixture](../local-testing.md#mobile-investment-fixtures) reproduced the warning. After correction both rings retained their sizes at all five viewports, with zero size warnings, broken icons or horizontal overflow. Selection and clearing worked without extra reads. |

Root lint, typecheck, build, 32 distinct local checks across the original and focused batches, diff review and independent L2 review passed for the repairs. Four audited inputs were reconciled in [the registry](../../scripts/verification/registry-data.json). The path planner left the two components and the CI publisher unmapped. Focused checks covered them explicitly. Live inventory was outside scope. These results do not cover future API changes.

Both publishers cover these corrections in their [delivery manifests](../prod-auto-deployment.md#existing-test-gates-retained-for-prod). Each environment received independent registration before publication. See [verification results](#authenticated-api-measurements).

## Performance evidence

One user-reported reload had six successful fetches with no observed duplicates. Only five durations were supplied.

| Browser request | Duration | Dependency |
| --- | ---: | --- |
| Session | 2.50 s | Restores the authenticated shell |
| Preferences | 2.38 s | Starts alongside recent trades |
| Recent trades | 2.01 s | Independent of reporting currency |
| Dashboard | 1.73 s | Starts after currency initialization, cached first and refreshed if due |
| Portfolio snapshots | 3.83 s | Can overlap valuation once currency is known |

Start times and request identifiers were unavailable. Do not total concurrent durations, infer the sixth request or match the reload to a specific Lambda invocation.

| TEST completion on 2026-12-29 UTC | Lambda execution | Separate initialization | Snapshot read and aggregation | Principal read |
| --- | ---: | ---: | ---: | ---: |
| 05:14:20 | 5,190 ms | 784 ms | 2,294 ms | 152 ms |
| 05:16:20 | 3,297 ms | None reported | 1,855 ms | 289 ms |

The existing `portfolio.snapshots` timer includes transport and aggregation. Principal reads overlap it. The later `portfolio.history` timer reports zero because this route passes already loaded arrays. Seven `portfolio.quotes` samples ranged from 65 to 2,132 ms without mode attribution. These observations isolate neither database execution nor provider latency.

**CPU experiment.** Node 24, one year requested, consecutive valid NZD snapshots from 2021-01-01, one initial NZD deposit, injected empty FX rates and no network. Each series had one warmup and three timed calls to `buildPortfolioTrend`. A separate run counted property reads, including comparisons and sorting.

| Daily snapshots | Median trend time | Row visits across the two lookup passes | Reads of `snapshotDate` |
| ---: | ---: | ---: | ---: |
| 90 | 29 ms | 16,200 | 49,766 |
| 180 | 106 ms | 64,800 | 196,736 |
| 365 | 433 ms | 266,450 | 804,091 |

The visit count follows from two full-history lookups per plotted date. In a separate 365-day CPU profile, 697 of 753 samples were in `assertDate`. These local measurements cannot predict TEST savings.

## Local API results

The [#166](https://github.com/bluewuxi/family-ledger/issues/166) work continues on `task/frontend-performance` at the baseline above. It retains the uncommitted #165 repairs. The following measurements use synthetic inputs only. No changes were made to the API response, principal formula, auth checks, history cache policy, quote handling or database.

### P0 and P1. Trend lookup

The new operation-count check failed on the original lookup at 49,768 date reads for 90 rows including two fixture reads. The batch resolver now validates the full input, stably sorts a copy and advances through it once for all distinct targets. The service merges dates before resolving them and keeps the resolved close for principal. Both account-detail paths retain their existing outputs.

These paired Node 24.14 samples use the earlier daily input with an initial deposit of 300 and a constant valuation of 321. The weekly case repeats the deposit every seven days. Each run warmed up once, timed three calls and then counted date reads separately. All five serialized trend results matched their pre-change digests. The six-range fixture compares complete results with a single-date reference on sparse, shuffled history.

A further 192 deterministic comparisons across all six ranges matched complete responses from the service at `ea52b8c` and left the inputs unchanged.

| History days | Deposits | Points | Before median and range (ms) | After median and range (ms) | Date reads before → after |
| ---: | --- | ---: | ---: | ---: | ---: |
| 90 | Initial | 90 | 21.34 (20.69–23.11) | 1.74 (1.09–2.78) | 49,766 → 985 |
| 180 | Initial | 180 | 81.76 (80.54–83.07) | 1.36 (1.17–1.39) | 196,736 → 1,975 |
| 365 | Initial | 365 | 339.40 (337.63–339.87) | 2.46 (2.36–2.54) | 804,091 → 4,010 |
| 730 | Initial | 366 | 677.51 (671.14–680.11) | 3.46 (3.44–5.13) | 1,877,558 → 6,933 |
| 365 | Weekly | 365 | 342.60 (340.04–344.07) | 8.80 (5.56–9.41) | 823,071 → 4,010 |

### P2. Bounded snapshot reads

Retained two workers per history load. With 365 IDs, one selected account, eight calls and an artificial 20 ms delay per call, median elapsed time after warmup fell from 263.9 ms (233.5–267.3) to 118.1 ms (117.2–122.0) across three trials. The ordered row digests matched. The loading fixture checks reverse completion, scope filters, page boundaries, failures, draining and cache retry. Supplying an isolated SDK token callback kept SDK session scheduling out of the page ordering test.

A separate synthetic service run used 10 ms dependency delays. A cache miss took 150.5 ms, including 24.5 ms for revision, 16.6 ms for headers, 68.3 ms across eight account pages, 12.0 ms from the last page through aggregation, 21.0 ms for exact FX and 5.0 ms after FX. The 16.3 ms principal read overlapped snapshot retrieval. A hit took 44.4 ms with no account pages. Both bypass and revision change fetched eight pages. All four complete responses matched. These are single observations including local timer and scheduling overhead.

### P3. Quote attribution

An isolated run exercised the real quote and refresh-hint functions with one synthetic holding, 8 ms repository delays, a 25 ms successful provider delay and a 60 ms test-only timeout. Cached, fresh, closed and daily-only inputs made no provider calls. The daily-only case also skipped quote storage and refresh-hint reads. A due refresh spent 21.8 ms in cache lookup, 15.6 ms in market evidence, 13.4 ms claiming work, 30.0 ms in the provider and 9.3 ms saving. Its separate hint took 31.8 ms including a second market evidence read and the due-state read. A timed-out request released the lease, saved nothing and returned a warning. The provider deadline fixture separately exercises the actual six-second policy.

The synthetic run identified repeated market evidence reads but could not establish interchangeable inputs. The implementation preserved the staged path and added no production instrumentation.

## Implementation and acceptance

Preserve the [API response and date defaults](../api.md#portfolio-snapshots-read-api), [scope compatibility](../api.md#snapshot-scope-compatibility-limitation), [visibility boundary](../architecture.md#account-visibility-boundary), [session enforcement](../auth.md#enforcement), [saved FX](../data-model.md#portfolio-valuation-snapshots), [decimal arithmetic](../data-model.md#financial-values), [business dates](../time-policy.md#app-business-dates) and [investment views](../specs/investment-overview.md#dashboard-composition-and-trends). No new endpoint, schema, provider, dependency, persistent cache, scheduler, infrastructure or shared-data operation. Keep the API proposal separate from the original frontend issue scope.

### 1. Establish a comparable baseline

- Extend [trend fixtures](../../scripts/verify-portfolio-trend.ts) with a deterministic reference using the existing single-date resolver. Exercise all six ranges, 90/180/365/730 days and inception, in-order and shuffled input, sparse, empty and invalid history, and both sparse and frequent principal events. Capture complete outputs and operation counts before editing the hot path.
- For each candidate use the same runtime, inputs and machine. Separate warmup from measured runs. Record median, spread, history length, target count and output equality here. Use operation counts for regression assertions. Avoid machine-time thresholds in CI.
- For authorized TEST comparison, capture browser start, first byte, finish and first usable cards/trend, separating session, preferences, trades, cached valuation, due refresh and history. Compare matched cold and warm cohorts with the same role, scope, currency and range. Record sample counts and medians. Use existing Lambda reports and timers first. Measure revision, cache hit/miss, header pages, account pages, aggregation, exact FX and trend CPU in isolated fixtures where deployed timing lacks detail. Keep diagnostics local and synthetic. Any additional deployed instrumentation needs separate review. Never retain credentials, raw requests, account data or financial values.

### 2. Resolve all trend dates in one pass

1. In [snapshotAvailability.ts](../../packages/shared/src/snapshotAvailability.ts) add a pure batch lookup alongside `resolveSnapshotAtOrBefore`, reusing its calendar validation and [fallback semantics](../specs/market-data-and-snapshot-recovery.md#reads-and-reports). Keep single-date callers unchanged. Validate every input date once per sequence, including rows outside the range and rows with missing values. Sort copies when needed. Never mutate cached inputs.
2. In [portfolioSnapshotService.ts](../../apps/api/src/services/portfolioSnapshotService.ts) combine range boundaries, in-range stored dates and principal-point dates before lookup. Walk ascending targets and the complete authorized history with one cursor. Retain the first valid row on equal dates, skip null values and preserve zero and negative values. Keep a predecessor before the range. Preserve requested dates, actual dates, missing predecessors, live fields and every stored point.
3. Use the same lookup for standalone `buildSampledPortfolioPoints` without adding principal dates there. In `buildPortfolioTrend` remove the second scan from merging. Keep existing principal calculation and exact transaction-date FX. Bind carried principal to the resolved snapshot date, preserving the existing no-snapshot branch. Exercise both [account detail](../../apps/api/src/services/accountDetailService.ts) paths and their warnings.
4. Compare with the old resolver including malformed dates, leap days, ties, gaps, scope changes, missing FX, internal and one-sided transfers. For a carry regression, start with assets and principal of 1,000. A deposit of 500 on day 2 with no close leaves both carried values at 1,000. A day 3 close of 1,500 restores both to 1,500 with zero period profit.

**Exit.** Exact response equality, identical invalid-input rejection and one forward traversal after sorting. For 365 daily points the cursor should advance through at most 365 rows and emit 365 results. Require a repeatable reduction in median trend time before retaining the change. Binary search also avoids rescanning, but a cursor fits already ordered chart dates. Avoid a cross-request index and its invalidation costs. Reprofile before considering any separate change to [principal calculations](../../apps/api/src/services/principalService.ts).

### 3. Test bounded snapshot reads independently

Using the step 1 baseline, isolate the database experiment from step 2. [portfolioSnapshotRepository.ts](../../apps/api/src/repositories/portfolioSnapshotRepository.ts) reads headers first and then 50 snapshot IDs per account query, paging by 500 rows. For 365 IDs and fewer than 500 rows per batch this takes eight serial account calls. Two concurrent batches could reduce that to four equal-duration rounds with the same request count.

- In [loading fixtures](../../scripts/verify-loading-performance.ts) compare sequential reads against two workers per history load using controlled delayed page responses. Within each batch keep sequential pages, stable ID ordering, all existing filters and account scope on every page. Reassemble batches in input order before the existing account sort. Preserve header selection, latest mode, pagination, comparisons, omitted purpose and the separate currency trend route. Keep [history cache](../../apps/api/src/services/historyCache.ts) identity, revision, expiry, bypass and rejection eviction intact.
- Test 0/1/49/50/51/365 IDs, 499/500/501 account rows, reverse completion, empty and selected grants, failed pages and retries. On failure stop scheduling, settle outstanding reads, reject the whole load and never cache partial history.
- **Exit.** Equal rows, order, amounts and warnings, unchanged successful query count, observed peak at most two, lower elapsed time under simulated latency. Retain serial reads if measured benefit is negligible or errors, throttling or tail latency rise. Avoid larger URLs, unbounded fan-out and a new SQL function. Validate any release against matched TEST samples before claiming improvement.

### 4. Separate quote work from initial rendering

Trace [useValuation](../../apps/web/src/lib/useValuation.ts), [dashboardService](../../apps/api/src/services/dashboardService.ts) and [priceAcquisitionService](../../apps/api/src/services/priceAcquisitionService.ts). Measure cached quote lookup, session evidence, lease/provider work, persistence and `getNextQuoteRefreshAt` separately. The last operation falls outside `portfolio.quotes`. Compare due, fresh, closed-market, daily-only and timeout cases.

If repeated market-session reads dominate, evaluate reuse only within one request for identical target sets, dates and policy evidence. Keep due-state reads after acquisition. If provider wait dominates, retain the [staged response](../api.md#staged-investment-reads-2026-10-12). Preserve [quote policy](../specs/market-data-and-snapshot-recovery.md#acquisition), including five-minute caching, the sixty-second refresh floor, two upstream requests per source, six-second deadline, partial success, leases and fallback. No speculative downloads or relaxed authentication. Close this step with measured attribution or explicitly leave it unresolved.

## Verification and decisions

Reviewed the effects of five changed API, shared and fixture inputs before updating their fingerprints alongside the four earlier repairs. The [reviewed runner](../local-testing.md#verification-entry-point) uses synthetic inputs and an injected transport for the new tests. Changed-path planning left the snapshot repository and service, both web components and CI publisher unmapped. Explicit checks below cover these paths. Live, database, operator and unreviewed checks remain outside this local run.

```powershell
corepack pnpm verify:checks -- plan --changed
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --profile core --check verify:snapshot-availability --check verify:account-detail --check verify:account-purposes --check verify:loading --check verify:dashboard-quote-timeout --check verify:price-acquisition --check verify:market-data --check verify:chart-presentation --check verify:distribution-client --check verify:i18n-phase2-client --check verify:fl-delivery --check verify:docs --check verify:snapshot-catchup --check verify:monthly-summary --check verify:api-error-logging --check verify:transaction-table --check verify:account-secrets --check verify:docs-tests --check verify:ci-policy --check verify:input-evidence --check verify:tooling-fixtures --check verify:coding-environment
git diff --check
```

Root lint, typecheck, build, all 37 selected local checks and diff checks passed. The planning command separately returned a nonzero status with the five unmapped paths above and no audit diagnostics.

Whole-scope author and independent L2 review identified one concurrent failure case. A returned query error could mask a [dependency outage](../api.md#response-contract) from another worker. The regression reproduced the lost 503. After draining both workers the repository now propagates exceptions before handling returned errors. The focused test preserves the 503, checks that no further batches started and verifies a complete retry after cache eviction. Independent follow-up confirmed the fix with no outstanding findings.

The measured results support retaining the batch lookup and two-worker limit. The quote experiment did not justify a policy change in #166.

## Authenticated API measurements

The [TEST release](https://github.com/bluewuxi/family-ledger/actions/runs/52495871807) and [PROD promotion](https://github.com/bluewuxi/family-ledger/actions/runs/52500327911) both accepted `f92111a`. All seven public flags returned HTTP 200, matching bytes and `image/svg+xml` in both environments, including TEST cache misses and hits. The user reported separate cloud visual acceptance and waived repeat visual checks during both API reviews. These measurements do not establish new viewport, role, language or theme coverage.

Five normal Chrome reloads per environment used a signed-in Dashboard, CNY, one year and no network throttling. TEST ran on December 29 at 10:17–10:18 UTC on `f92111a`. PROD ran on December 30 at 04:12 UTC on `2e40d73`, after subsequent valuation and refresh changes. Each reload showed one configuration fetch and five API fetches. All 60 returned HTTP 200 with no observed duplicates. Values below are browser durations in milliseconds in reload order.

| Request | TEST runs | TEST median | PROD runs | PROD median |
| --- | --- | ---: | --- | ---: |
| Configuration | 594, 296, 301, 587, 592 | 587 | 588, 591, 592, 588, 590 | 590 |
| Session | 1170, 329, 264, 284, 275 | 284 | 289, 310, 228, 310, 226 | 289 |
| Recent trades | 737, 347, 350, 347, 354 | 350 | 375, 428, 330, 367, 354 | 367 |
| Preferences | 294, 400, 429, 328, 344 | 344 | 473, 428, 330, 365, 307 | 365 |
| Dashboard | 1230, 1090, 1130, 967, 909 | 1090 | 1080, 900, 971, 993, 1180 | 993 |
| Portfolio snapshots | 2530, 757, 1700, 937, 577 | 937 | 626, 533, 503, 542, 2070 | 542 |

Lambda reports in the sampling windows showed no initialization duration. Classify history reuse by the absence of snapshot and principal reads on the trend path. The zero-duration history timer alone cannot identify reuse. Times below are rounded milliseconds.

| Lambda measurement | TEST | PROD |
| --- | ---: | ---: |
| Dashboard median, five calls | 1029 | 947 |
| Quote stage range | 60–94 | 54–102 |
| History reuse, mean full invocation | 717 (3) | 511 (4) |
| Fresh history read, mean full invocation | 2108 (2) | 2064 (1) |
| Snapshot read and aggregation, mean on fresh reads | 1165 (2) | 1302 (1) |

Compared with the two earlier TEST reads, mean snapshot read and aggregation fell from 2075 to 1165 ms. Mean full execution fell from 4244 to 2108 ms. One earlier invocation also had separate initialization. The original 3830 ms browser observation was a single reload.

PROD browser medians were 8.9% lower for Dashboard and 42.2% lower for snapshots than TEST. PROD reused history more often. Its fifth snapshot request took 2070 ms, with 2064 ms in Lambda including 1302 ms for snapshot retrieval and aggregation. The 99 ms principal read overlapped retrieval. Fresh-read execution was similar across environments. Versions, data, timing and cache mix differ, so these small samples cannot isolate an environment effect, establish cold-start behavior or predict tail latency.

### Follow-up priorities

1. Profile Dashboard aggregation around the one-second median. Separate session and scope checks, database round trips, calculations and refresh hints. Measure cached and due quotes separately before changing provider behavior.
2. Investigate the roughly two-second history misses. Separate revision checks, header and account pages, aggregation, exact FX and trend CPU. Compare more matched hits and misses on the same revision before changing concurrency or cache lifetime.
3. Trace the roughly 590 ms PROD `config.json` request against first usable valuation and trend. Check revalidation and startup dependencies while preserving environment isolation and configuration freshness.

Keep these as separate investigations. No new cache, authentication or provider policy follows from these samples.
