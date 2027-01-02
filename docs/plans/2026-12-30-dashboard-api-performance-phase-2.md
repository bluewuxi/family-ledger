# Dashboard API performance, phase 2

**Status:** Approved on 2026-12-30 and revised on 2027-01-01 for [#172](https://github.com/bluewuxi/family-ledger/issues/172) on `task/dashboard-api-performance-phase-2`. [535851d](https://github.com/bluewuxi/family-ledger/commit/535851d) is the retained implementation. [F5](#f5-test-comparison) qualified the retained build on TEST. [F6](#f6-dashboard-route-evaluation) met both primary targets on TEST. [F8](#f8-closeout) retained the root route and deferred F7 on 2027-01-02.

**Goal.** Shorten the time from a normal signed-in reload to populated investment cards and an interactive one-year trend at a cost appropriate for 1–3 household users. Judge success by the [user milestones](#performance-targets) and apply the [cost and benefit criteria](#cost-and-benefit) before adding work.

**Decision.** Retain F1 P1, F2 P1, F2 P3 and F3 P1. Keep F1 P2, F2 P2 and cached quote/session overlap rejected. F3 P2 stays deferred. The [TEST baseline](#deployed-test-latency-profile) predates these changes. Dashboard started at 2,982.5 ms against 4,122.6 ms to cards, roughly 72% by ratio of medians. Closing the entire 372 ms gap to a 700 ms warm API would save only about 9% of the reference card time with everything else fixed. [F4 results](#f4-static-delivery-results) support keeping route handling on the shortlist. [F5 results](#f5-test-comparison) support evaluating that option first.

## Performance targets

Use browser p50 in milliseconds for matched TEST windows. The reference is `857b45d`. Re-establish a current baseline before comparison. Report counts, ranges, cache mix and failures. Follow the [F0 measurement rules](#measurement-tasks-and-decisions) for tails and comparability.

| Measure | Reference (n) | Target | Stretch |
| --- | ---: | ---: | ---: |
| Primary · navigation to populated cards | 4,122.6 (20) | ≤3,000 | ≤2,500 |
| Primary · navigation to both cards and plotted trend | 4,362.8 (20) | ≤3,200 | ≤2,700 |
| Diagnostic · navigation to cached Dashboard request start | 2,982.5 (20) | ≤2,000 | ≤1,500 |
| Diagnostic · cached Dashboard request on reused workers | 1,072 (19) | ≤900 | ≤700 |
| Diagnostic · regular history miss request | 1,686 (5) | ≤1,400 | ≤1,200 |

For each navigation, take the later of the populated-card and plotted-trend paint estimates, then calculate the median. Verify interaction separately with a desktop tooltip or mobile chart readout and report the delay from plot to successful inspection. Keep the normal-reload sample representative and show hits, joins, natural misses and unknowns separately. A shift in cache mix cannot establish an improvement. Five natural misses are directional only. Report Lambda times separately from browser times.

The reference gaps to the primary targets are **1,122.6 ms for cards** and **1,162.8 ms for both**. Even a hypothetical 587.5 ms saving on every reload from eliminating theme revalidation would leave over 500 ms on each. Measure the remaining gaps after F5. Keep history hits and due or explicit quote requests free of repeatable regressions, even when the overall median improves.

The original F0–F3 evaluations used a 700 ms cached request target (500 ms stretch), 20% lower regular-miss Lambda p50 and 100 ms earlier cards. Preserve these historical comparisons in the results. Use the table above for future decisions. Missing a diagnostic or stretch target alone does not justify more work.

## Cost and benefit

For each **new** candidate, record the affected user action, frequency or unknown frequency, exposed wait, expected range and confidence, plus the evidence that would disprove it. Estimate the saving at the user milestone per affected action. Discount parallel waits, rare triggers and savings already included in the retained build. Do not add independent medians or extrapolate local timings to TEST. Compare with leaving the system unchanged.

Classify cost by the largest material burden. Consider development and AI iteration, test and review effort, ongoing maintenance, AWS and database traffic or fees, correctness and security exposure, deployment and recovery. Low cost means a small reversible change with existing checks and no new operating burden. Medium includes cross-layer coordination or extra release verification. High includes new persistent state, significant recurring cost, complex recovery or protected contracts. Resolve material unknowns before implementation.

| Expected saving per affected action | Low cost | Medium cost | High cost |
| --- | --- | --- | --- |
| ≥500 ms | Prioritize | Prioritize evaluation | Separate case |
| 200 to <500 ms | Recommend | Evaluate | Defer |
| 100 to <200 ms | Consider | Require strong evidence | Decline |
| 50 to <100 ms | Simple changes only | Decline | Decline |
| <50 ms | Normally decline | Decline | Decline |

Use the matrix to select candidates. It grants no implementation authority. When the range crosses bands, use the lower credible saving until measurements narrow it. For example, a 350–550 ms route penalty at medium cost merits evaluation only if normal deep-link reloads repeatedly expose it. A short burst of cache hits says little about household revisit intervals. Document any exception for a repeatable tail improvement, a severe infrequent delay or a net simplification.

Retain a change only with credible matched evidence for the stated benefit. Stop on inconsistent gains, noise, material tail regression or increased contention. Require exact outputs, permissions, freshness, precision, date and failure semantics, no extra provider attempts at equal eligibility, no new errors, timeouts, throttling or duplicate work, and no regression in interaction. These safeguards apply at every saving level.

## Baseline and evidence

On 2026-12-30 the clean local `main` and remote `main` were `0400652e9a3c3025d8d234abbb08f1a8d261aa7a`. The confirmed local branch `task/dashboard-api-performance-phase-2` starts there. Local and remote `test` were `857b45df44f965aae2ad683b29d9b9ce2a175992` with the same tree. Recheck before implementation and identify actual deployed SHAs independently.

- [#165](2026-12-29-frontend-performance.md) split bundles, optimized chart rendering, overlapped language and configuration, and allowed recent trades alongside preferences. `ea52b8c` already contains this work and precedes the API optimization.
- [#166](2026-12-29-dashboard-api-performance.md#local-api-results) at `f92111a` completed P0–P3 measurements, batched date resolution, bounded account reads to two workers and retained staged quotes. The earlier 365-day single-deposit CPU median fell from 339.40 to 2.46 ms. Preserve the [flag MIME and chart fixes](2026-12-29-dashboard-api-performance.md#completed-local-repairs).
- Checked subsequent commits and GitHub issues. [#167](https://github.com/bluewuxi/family-ledger/issues/167) was still open, but `307a389` already finds the earliest eligible principal date across input orders. [#168](2026-12-30-dashboard-quote-refresh.md) at `b139a5d` retained the cached early return, preserved eligible same-day quotes and fixed server-relative scheduling and US/UK movement. [#161](https://github.com/bluewuxi/family-ledger/issues/161) changed scheduled session comparisons. No runtime diff in API, web or shared sources from `2e40d73` to this baseline. Later measurement records and [#171](https://github.com/bluewuxi/family-ledger/issues/171) workflow changes do not supply a new latency sample. Both #165 and #166 were closed. Neither is a phase 2 tracking issue.

### Historical field measurements

[Original samples, release references and limitations](2026-12-29-dashboard-api-performance.md#authenticated-api-measurements) remain authoritative. Each environment had five authenticated Chrome normal reloads, CNY, one year, no throttling, all HTTP 200. No Lambda initialization duration was reported in these windows.

| Metric in ms unless indicated | TEST `f92111a` | PROD `2e40d73` |
| --- | ---: | ---: |
| Browser medians, config / session | 587 / 284 | 590 / 289 |
| Browser medians, trades / preferences | 350 / 344 | 367 / 365 |
| Browser medians, Dashboard / snapshots | 1,090 / 937 | 993 / 542 |
| Dashboard Lambda median / quote stage range | 1,029 / 60–94 | 947 / 54–102 |
| Inferred history hits, mean Lambda duration | 3/5, 717 | 4/5, 511 |
| Inferred misses, mean Lambda duration | 2/5, 2,108 | 1/5, 2,064 |
| Snapshot read plus aggregation mean on misses | 1,165 | 1,302 |

Versions, populations and cache mixes differ. The Dashboard mode was not recorded by the backend timer. These numbers motivate the work but cannot establish current mode-specific latency, a cache hit probability, cold-start cost or a causal improvement. The [results](#implementation-results) distinguish synthetic probes, authenticated local comparisons and deployed TEST observations.

## F0. Establish comparable measurements

### Startup and authorization path

1. [HTML](../../apps/web/index.html) loads the blocking theme script. The entry module and its static imports must run before [main.tsx](../../apps/web/src/main.tsx) starts bundled language initialization and runtime config together. Both settle before render. [AuthProvider](../../apps/web/src/lib/authContext.tsx) then restores a stored session via [authClient](../../apps/web/src/lib/authClient.ts). [ProtectedApp](../../apps/web/src/App.tsx) gates private routes on a full session.
2. [Preferences](../../apps/web/src/lib/preferencesContext.tsx) and [recent trades](../../apps/web/src/pages/DashboardPage.tsx) can overlap. Currency initialization waits for preferences and applies the stored selection. [Cached valuation](../../apps/web/src/lib/useValuation.ts) and `purpose=investment&includeTrend=true&trendRange=1y` can then overlap. Measure from navigation to the first painted, non-placeholder cards and to the first painted trend that responds to inspection. Track chart chunk readiness, the live endpoint and any later due acquisition separately. Do not add durations of parallel requests.
3. [Router](../../apps/api/src/routes/router.ts) establishes request context. On each protected read, [session](../../apps/api/src/auth/sessionService.ts) checks DynamoDB session then credential/version, [authentication](../../apps/api/src/services/authService.ts) reads SQL identity then active role and enforces purpose, [middleware](../../apps/api/src/auth/authMiddleware.ts) authorizes and resolves [account policy](../../apps/api/src/auth/accountAccess.ts). Selected grants add a legacy education lookup. [Session restoration](../../apps/api/src/routes/authRoutes.ts) is a separate request and allows restricted status. It does not replace the following requests' checks.

### Measurement tasks and decisions

Apply the relevant controls below when comparing versions. [Local results](#implementation-results) and the deployed baseline cover different cohorts.

- Freeze a reference and one candidate per comparison. Record runtime, machine, build SHA, browser, network, environment, time window, role/scope class, stable revision cohort, business date, currency, range, size buckets, source count, quote eligibility and reload type. Start with the historical browser procedure. Separate fresh navigation, normal reload, hard reload, in-page changes and explicit bypass. Include preflight, retries, cancelled or rejected results, failures and duplicate requests.
- For delivery comparisons, capture the legacy or hashed theme script and the hashed entry module plus static imports on the same navigation. Record request start/end, 200/304, conditional validators, transfer size, browser cache reuse and blocking time. Use browser performance traces or isolated marks to separate response end from execution. Measure theme-script execution end → `main.tsx` evaluation start and → config fetch start for each reload. Report both gaps and the exposed theme wait separately for normal reload and cold cache. The parser can wait on theme revalidation while a cached module is already available. Count only delay on the critical path and mark missing timings unknown.
- Use existing browser waterfall, Lambda REPORT and [timing helper](../../apps/api/src/utils/timing.ts) first. In isolated fixtures measure monotonic start/end, dependency calls, rows, encoded bytes, pages, concurrent peak and CPU separately. Trace the above auth steps including `repositories/{authStateRepository,appUserRepository,userRoleRepository,accountAccessRepository}.ts` under `apps/api/src`, optional preference resolution, the stages below and [response serialization](../../apps/api/src/utils/response.ts). Time synchronous work separately from awaited spans. Split transport, decode and mapping where observable. A client-side database span includes network time. Reconcile wall time against overlapping stages and leave unexplained time visible.
- If needed, separately review minimal bounded production timing before introducing it. Keep only fixed labels, non-sensitive mode/outcome classes, aggregate durations and counts. Never log keys, IDs, policies, tokens, URLs with queries, payloads, account values or traces. Avoid per-row logs, new response fields and extra dependency calls. Test redaction, failures and timing overhead with and without probes. Compare builds with equivalent instrumentation, then verify the final build. Use approved existing observations for correlation and publish aggregates only.
- Split initialization reported / confirmed warm reuse / unknown, cached / auto fresh / auto due / explicit refresh, provider success / busy / cooldown / timeout, and resolved hit / in-flight join / regular miss / bypass. Use existing execution-stream continuity where available to distinguish instance reuse from cache reuse. Record natural expiry, eviction, revision or scope change, write invalidation and new worker separately when observable. Unknown stays unknown. Neither a zero `portfolio.history` timer nor absence of init proves a hit.
- Pair identical synthetic inputs, warm up, alternate candidate order, repeat at least seven timed calls per local case and count operations separately. Compare complete serialized outputs with fixed clocks. For authorized field work use matched windows in the same environment, at least two blocks of five per primary warm cohort per version, with natural misses and refreshes collected over time. Record sample count, median, range and failures, plus p95 only with at least 20 observations as a descriptive tail check. Do not force misses by writes or trigger extra provider work. Mark sparse, unmatched or noisy cohorts inconclusive and collect more before claiming a win.

**F0 exit.** Record exposed waits and limiting dependencies in the [review record](#performance-review-record). Rank by removable wall time and [cost](#cost-and-benefit). No wall-clock assertions in CI.

## F1. Shorten Dashboard aggregation

### Critical path at the baseline

[Dashboard service](../../apps/api/src/services/dashboardService.ts) validates mode, fixes one valuation instant and [resolves currency](../../apps/api/src/services/reportingCurrencyService.ts). Explicit currency skips the preference lookup. After authorization the following stages run in order.

1. Wait for the longest of scoped [transactions](../../apps/api/src/repositories/transactionRepository.ts) through the business date, [accounts](../../apps/api/src/repositories/accountRepository.ts) and [instrument catalog](../../apps/api/src/repositories/instrumentRepository.ts). Filter investments, calculate preliminary holdings and deduplicate securities.
2. Wait for the longest of [price candidates](../../apps/api/src/repositories/priceRepository.ts), [as-of valuation and cost FX](../../apps/api/src/services/valuationMarketDataService.ts) and [performance](../../apps/api/src/services/investmentPerformanceService.ts) including exact principal FX. Run [holdings](../../packages/shared/src/index.ts) again with USD cost tracking enabled. The first result lacks that cost basis. The two [FX queries](../../apps/api/src/repositories/fxRateRepository.ts) have different date semantics.
3. [Quote acquisition](../../apps/api/src/services/priceAcquisitionService.ts) reads matching cache rows for eligible instruments. Cached mode returns there. Auto/refresh can read listed evidence, claim due work, call providers by source and persist or release leases. Record each stage. Distinguish no targets, fresh, closed, busy, partial success and failure. Inspect [quote reads](../../apps/api/src/repositories/dashboardQuoteRepository.ts) and [acquisition state](../../apps/api/src/repositories/priceAcquisitionRepository.ts) separately.
4. Build counts, [both valuations](../../apps/api/src/services/portfolioValuationService.ts), performance and [metadata](../../apps/api/src/services/valuationMetadataService.ts). Both summary builders call `calculateValuedHoldings` with identical inputs. The separate trading-day override has different eligibility. `getNextQuoteRefreshAt` awaits listed evidence and then per source awaits instrument state followed by the latest source-wide cooldown. With S active sources that is **1 + 2S serial reads**, zero for no targets. All are outside `portfolio.quotes`, including on cached requests.
5. Only after the portfolio and daily movement complete does Dashboard read [group configuration](../../apps/api/src/repositories/investmentGroupRepository.ts), build [scoped distribution](../../apps/api/src/services/groupAllocationService.ts) and serialize. [Holdings](../../apps/api/src/services/holdingService.ts) shares the portfolio but skips this RPC. Existing branch timers cover transactions, prices, performance and quotes. Instrument the remaining boundaries and any legacy price fallback before attribution.

### Local evidence on 2026-12-30

Node 24.14.0 on Windows, current TypeScript via `tsx/cjs`, network disabled in the probes, synthetic inputs, no Lambda or HTTP auth. In-memory read substitutes with 15 ms delay per response, one warmup and seven timed calls per case. Scheduler overhead is included.

| Probe | Observed dependency calls | Median ms (min–max) |
| --- | --- | ---: |
| Hint alone, zero / one / two active sources | 0 / 3 / 5, peak one | 0 / 50.08 (49.43–63.63) / 86.97 (81.91–117.46) |
| `getDashboard` cached, two sources | 13 reads, including five hint reads and one group read | 169.11 (149.94–187.45) |
| Auto, fresh quotes | 14 reads, one more evidence read | 194.20 (182.78–212.72) |
| Auto, due | 14 reads, two simulated claims, two provider calls and two simulated saves | 267.85 (250.61–291.44) |
| Explicit refresh, due | Same counts as auto due | 280.48 (250.80–285.57) |

The four Dashboard modes ran in rotation with one account, two opening positions, USD and CNY, one security per source, a fixed instant and CNY reporting. The two due cases used 11-minute-old quotes. Each simulated provider waited 40 ms, with the two sources running concurrently. Cached and fresh-auto called neither. Complete serialized outputs matched across all four modes with identical resulting quotes. A first fresh-only trial gave cached and auto medians of 172.88 and 184.77 ms. Timing variation precludes ranking the two due modes. See the [earlier synthetic breakdown](2026-12-29-dashboard-api-performance.md#p3-quote-attribution) for timeout and release cases. No live provider was contacted.

Separate synchronous probes used one account, NZD buys in descending date order, two stored closes per stock, two valuation rates per date, CNY display and no quotes. One reference call plus two warmups, nine timed calls, stable serialized results per function. Measured medians in ms and a separate count of `fromCurrency` reads during the final holdings pass follow.

| Buys / holdings / dates | Preliminary / final holdings | Dashboard / holdings valuation | Trading-day change | FX field reads |
| --- | ---: | ---: | ---: | ---: |
| 100 / 10 / 50 | 0.43 / 0.82 | 0.28 / 0.20 | 0.09 | 10,000 |
| 500 / 25 / 100 | 2.53 / 6.84 | 0.40 / 0.19 | 0.10 | 100,000 |
| 1,000 / 40 / 250 | 4.08 / 23.85 | 0.58 / 0.29 | 0.26 | 500,000 |

The final pass repeatedly scans and sorts eligible FX history. The identical valuation work is cheap in these fixtures. Neither result estimates household data size or deployed CPU share.

### F1 decisions

- [Retain P1](#f1-p1-paired-results). After reading market-session evidence, overlap at most two independent source chains. Keep state before cooldown within each chain, drain on failure and preserve deterministic errors, hint precision and provider counts. One source saves no round.
- [Reject P2](#f1-p2-paired-results). Earlier classification changed the observed group revision and did not reliably improve joint readiness. Keep the group read serial and preserve classification fallback.
- [Reject cached overlap](#cached-overlap-p1-paired-results). Reading session evidence earlier changed refresh hints during concurrent corrections. Keep stored quotes before session evidence. Defer projections and CPU work to [F7](#f7-investigate-residual-api-waits-only-if-justified) only with new evidence. Preserve separate scope checks and the distinct exact and as-of FX rules.

## F2. Reduce the cost of a history miss

### Where time goes

- [Snapshot service](../../apps/api/src/services/portfolioSnapshotService.ts) resolves currency and dates, then awaits `getSnapshotWriteRevision` before normal raw-history lookup. [History cache](../../apps/api/src/services/historyCache.ts) stores a promise in the individual process for 60 seconds from insertion, up to 64 entries. Identity includes [effective policy](../../apps/api/src/auth/accountAccessContext.ts), user, raw path, currency, end date and persisted revision. Range changes can reuse full history. Bypass skips this cache and its revision query. Preserve invalidation, rejection eviction and in-flight sharing.
- On a miss, manual principal transactions and [snapshots](../../apps/api/src/repositories/portfolioSnapshotRepository.ts) start together. The latter reads all eligible headers through the end date, including pre-range history. [Header and transaction pages](../../apps/api/src/repositories/readAllRows.ts) use 500 rows. Account reads use 50 header IDs per batch, two workers, sequential pages of 500 per batch and an extra probe after a full page. With 365 headers and fewer than 500 rows in each batch, eight reads take at least four rounds. Actual header count can exceed the requested chart days.
- Group and sort scoped rows, combine exact USD totals, convert using each header's saved rates, map accounts and warnings for **every** date. The normal Dashboard requests no `from` or `to`. It gets one resolved snapshot at most plus resolution and a full trend. `portfolio.snapshots` includes retrieval and aggregation. `portfolio.principal` covers the overlapping ledger read. Time headers, per-batch/page counts, worker wall time, row conversion, grouping, summary and account mapping separately.
- After the join, hits and misses resolve dates, filter transfers and load exact FX when required. `portfolio.history` here wraps already supplied arrays. [Trend date lookup](../../packages/shared/src/snapshotAvailability.ts) already uses a sorted cursor. [Principal calculation](../../apps/api/src/services/principalService.ts) still rebuilds an FX map and reconverts event prefixes once per stored snapshot, including outside the plotted range. Measure exact FX, event selection, principal conversion/summation, resolution, point merge, full DTO and serialization individually.

### Local evidence on 2026-12-30

Same offline Node runtime, two warmups and seven timed calls per case. Real `getPortfolioSnapshotsResponse` with a synthetic all-scope context, 365 daily headers, one account, 53 weekly NZD deposits, CNY, one year. Changed the **in-memory** revision for each miss, then reused it and tested bypass. All serialized service responses matched. No auth, SDK transport, database or Lambda was involved.

| Service path | Calls to revision / headers / account pages / principal / exact FX | Median ms, no delay | Median ms, 15 ms per dependency (min–max) |
| --- | --- | ---: | ---: |
| Regular miss | 1 / 1 / 8 / 1 / 1 | 49.32 | 183.09 (178.71–199.92) |
| Hit | 1 / 0 / 0 / 0 / 1 | 41.11 | 86.61 (77.85–102.88) |
| Bypass | 0 / 1 / 8 / 1 / 1 | 49.64 | 168.72 (163.68–172.68) |

Isolated `buildPortfolioTrend` calls used consecutive valid dates from 2023-01-01, one-year range, CNY display, fixed deposits and supplied rates. Counted FX field reads separately, with unchanged output.

| Days / deposits / source currency | Exact rates | Median ms (min–max) | `fromCurrency` reads |
| --- | ---: | ---: | ---: |
| 365 / 1 / CNY | 0 | 1.67 (1.66–2.77) | 0 |
| 365 / 53 / CNY | 0 | 5.27 (4.79–6.59) | 0 |
| 365 / 53 / NZD | 106 | 36.45 (35.81–39.28) | 38,796 |
| 730 / 105 / NZD | 210 | 148.82 (143.87–157.00) | 153,510 |
| 730 / 365 / NZD | 730 | 512.23 (506.96–516.49) | 533,630 |

For N snapshots and R rates this map construction read `(N + 1) × R` currency fields. The dense case is a stress test. Historical field evidence still points first to the combined read/aggregation stage.

### F2 decisions

- [Retain P1](#f2-p1-paired-results). Prepare exact rates and converted principal events once per invocation for distinct resolved dates. Preserve addition, rounding, missing-rate and warning order, including account detail.
- [Reject P2](#f2-p2-paired-results). Keep 50 IDs per batch and two workers. Larger batches had inconsistent benefits at page boundaries and uncertain request-size headroom.
- [Retain P3](#f2-p3-paired-results) for fewer redundant fields and smaller responses. No consistent latency gain was measured. Preserve complete snapshots, resolution values, ordering, failure handling and retries. No TTL extension, earlier FX reads, new cache or extra concurrency.

## F3. Reduce startup delay before session restoration

### Source evidence and browser experiments

[Runtime config](../../apps/web/src/lib/runtimeConfig.ts) fetches `BASE_URL + config.json` with `cache: "no-store"`. It requires successful JSON and a nonempty URL, then keeps the normalized value in memory. Only development allows Vite fallback. The [publisher](../../scripts/fl-rebuild/publish-web.ts) generates only `{ apiBaseUrl }` from the verified environment output. [CI](../../scripts/deploy-fl-ci.ts) sets `application/json` on config, `no-cache` on both config and `/theme-init.js`, and `public,max-age=31536000,immutable` on `assets/*`. It uploads assets before the entry page and waits for `/index.html`, `/config.json` and `/flags/*` invalidation.

**Publication risk.** `verifyStatic` checks SHA-256 for every published file including the head script, plus SVG MIME. The [template](../../infra/aws/template.yaml) uses private S3, same-origin scripts, an HTML 200 fallback and [CloudFront CachingOptimized](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-managed-cache-policies.html). Its one-second minimum TTL applies even with origin `no-cache` and its cache key excludes query strings. Replacing `/theme-init.js` in place leaves that path outside invalidation. An edge still serving old bytes could fail verification even if the browser can fall back. The risk depends on timing. There is no observed release failure here. The historical 588–592 ms PROD config durations do not isolate DNS, connection, edge or origin time.

On 2026-12-30, headless Chrome 159.0.8154.113 in a temporary profile used synthetic same-origin loopback frames, a blocking head script without artificial delay, an uncached module and a JSON endpoint. One warmup then five rotating trials per arm, distinct paths, config delayed 140 ms, `no-cache` response, no application bundle or session. The table measures median milliseconds from frame navigation until the module had parsed config available. Each trial issued one config request. Early fetch saved 67.7 and 148.4 ms respectively under these artificial delays.

| Artificial module delay | Fetch on module execution | Fetch preload with anonymous CORS | Early head fetch, same promise consumed by module |
| --- | ---: | ---: | ---: |
| 70 ms | 250.0 | 165.7 | 182.3 |
| 220 ms | 397.3 | 252.2 | 248.9 |

A separate same-URL sequence per arm served JSON A, unchanged A, B with wrong MIME, unchanged B with corrected MIME at origin, then changed JSON C. Conditional matches returned 304 without new type metadata. All arms saw C. **Preload reused the wrong MIME on the B correction** despite the module requesting `no-store`. Both direct `no-store` arms fetched 200 and saw the corrected type. This reproduces a metadata risk in a fixture. It does not establish deployed cache behavior or predict a 590 ms saving.

### Warm reload counterexample

A separate loopback fixture in the same Chrome version used one warmup and seven rotating `location.reload()` trials per arm in same-origin frames. The server delayed each head response by 100 ms, the initial immutable module by 70 ms and config by 140 ms. All 28 timed navigations reused the module with zero module requests and fetched config once. The figures below are medians in ms. The gap runs from head-script execution end to module start. All times measure the synthetic page before any application render.

| Head script | Config start | Head requests | Gap | Navigation to config available in module |
| --- | --- | --- | ---: | ---: |
| Revalidated | Module | 7 × 304 | 0.3 | 281.9 |
| Revalidated | Head | 7 × 304 | 0.5 | 285.6 |
| Versioned immutable | Module | 0 | 0.3 | 175.8 |
| Versioned immutable | Head | 0 | 0.3 | 167.5 |

Here the 106.1 ms difference between the two variants that fetch config at module start tracks the imposed revalidation delay. Early fetch alone showed no consistent benefit. These synthetic frames lack the production bundle, application session and CloudFront. Only F0 can establish the exposed wait on a real reload.

### F3 decisions

- [Retain P1](#f3-p1-paired-results). The [Vite build](../../apps/web/vite.config.ts) emits the [unchanged classic script](../../apps/web/public/theme-init.js) under `assets/theme-init-<content-hash>.js` and updates built HTML. Preserve pre-paint execution, base paths, CSP, local development and retained assets. Keep the legacy file byte-identical. The [publisher](../../scripts/fl-rebuild/publish-web.ts) uploads assets before HTML. Verify served bytes, JavaScript MIME, immutable caching, old HTML and the exact new URL in F5. Avoid in-place replacement and query-only versioning.
- **Defer P2.** Keep the module-only config fetch and [runtime precedence](../operations/project-workflow-procedures.md#frontend-verification-and-runtime-configuration). Reconsider a single-use, same-origin handoff only if a repeatable exposed gap justifies the coordination cost. Preserve one config request, validation, localized failure, no automatic retry, correct next-navigation updates, deep links and TEST/PROD isolation.

## Remaining work

### F4. Isolate static delivery

- [x] With read-only TEST observation authority, verify the actual deployed version, host and public asset paths. Compare **document GETs** for `/`, `/index.html` and `/dashboard` on the web host in alternating order. Treat `/index.html` as a document control, not an authenticated route. Start with public resources alone. Do not run a signed-in page or invoke the API as part of the static comparison.
- [x] Match network, edge location, browser cache state, connection reuse and time since prior request. Compare cold loads, normal reloads and conditional responses separately. Record redirect, queue, DNS, TCP, TLS, request-to-first-byte and download times, status, MIME, transfer size, validators, cache directives, Age, Vary and edge cache result where available. Record only aggregate results. Check actual distribution behavior, TTL, cache key, object metadata and invalidations only within approved read access.
- [x] Verify that all three document responses serve the same app shell. Compare the document, active theme URL, entry module and `/config.json`. Use existing or separately authorized browser traces to distinguish script execution, module availability, config discovery, parsing and i18n completion from network waits. Public GETs alone cannot establish browser blocking time.
- [x] Start with two blocks of five matched route sets under [F0](#measurement-tasks-and-decisions). Within each set compare `/dashboard` with `/index.html` and use `/` as a second control. Report median paired time-to-first-byte differences, ranges and direction by block. If samples are mismatched or the advantage changes direction, mark the result inconclusive. Only collect more if the uncertainty could change the decision.

**Hypothesis.** [Routing](../../apps/web/src/App.tsx) uses `/dashboard`. The [distribution template](../../infra/aws/template.yaml) serves `index.html` at the root and maps 403/404 to that file with HTTP 200. A deep link may pay for a failed object lookup before the [custom error page](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HTTPStatusCodes.html). Navigation to theme was 1,066.5 ms, but only one document response start was captured (1,051.4 ms). Neither that sample nor HTTP 200 proves two origin requests. If the route difference disappears under comparable connection and cache conditions, drop the rewrite proposal. Otherwise record the paired difference and uncertainty. Leave origin attribution open without direct evidence.

**Exit.** Rank exposed waits by action and confidence. Record the results in the [review record](#performance-review-record). Keep the existing theme change separate from incremental opportunities. No cache purge, forced provider request, configuration change or deployment in F4.

### F5. Compare the retained build on TEST

- [x] After F4 and separate release authority, refresh the matched baseline **before** replacement. Follow [release boundaries](#release-boundaries-and-rollback), verify actual versions and compare the retained changes with equivalent users, scopes, browser states and history outcomes. Record material differences in runtime or intervening changes and avoid attributing their effects to phase 2.
- [x] Verify that built HTML references the exact hashed theme asset, old assets remain available, MIME and caching are correct and normal reloads reuse the script. Compare cold and hard loads separately. Preserve SVG checks and [runtime precedence](../operations/project-workflow-procedures.md#frontend-verification-and-runtime-configuration). Verify one config fetch per applicable navigation, correct API binding after publication, localized failure on invalid config and zero premature private calls. Use isolated fixtures for failure cases.
- [x] Measure both primary milestones and trend interaction. In [three local miss pairs](#integrated-verification-results) history requests improved by a paired median of 77 ms while plotting was 423 ms slower by paired median. The sample was noisy. Check natural misses separately before promotion and investigate any repeatable slowdown even if cards improve.
- [x] Report paired differences where available, distributions, failures, request counts and outstanding acceptance. Recalculate the remaining user-visible gap. If the primary goals and safeguards hold, go to F8. Otherwise select only justified candidates from F6 or F7. Inconclusive samples do not establish a win.

### F6. Evaluate delivery changes only if justified

Use F4 and F5 to select **one** isolated comparison at a time. The estimates below are conditional planning scenarios for ordinary reloads on the old baseline. Replace them with measured exposed waits before deciding. Do not stack them into a forecast.

| Option | Potential saving and confidence | Cost, risk and decision |
| --- | --- | --- |
| Retained F3 P1 | [F5](#f5-test-comparison) recorded 587.8 → 0 ms for the theme on ordinary reloads. | Already counted. No incremental credit in F6. |
| Exact Dashboard route | [F6](#f6-dashboard-route-evaluation) measured a 458.7 / 471.2 ms document gap by block. Realized savings unknown. | Conditional TEST candidate only. Keep the fallback elsewhere. Defer rollout pending an independent infrastructure decision. |
| Generate public configuration in HTML at publication | 450–590 ms if nearly all of the 590 ms fetch remains exposed. Low confidence. | High cost due to the deployment contract. Defer unless a separate case shows why keeping the fetch or short edge caching at realistic household revisit intervals is insufficient. Include publisher, validation, invalidation and rollback work. |
| F3 P2 earlier handoff | Only 6 ms locally from theme application to config start and 10.5 ms on old TEST from theme response end. Different proxies. | Medium coordination cost. Defer unless a new trace shows meaningful overlap. The full config transfer is not the handoff opportunity. |

**Boundaries.** The active contract still requires one validated `no-store` config fetch. Any alternative needs explicit design and deployment-contract approval first. For a future HTML option, consider inert, correctly escaped public data with only the verified `apiBaseUrl`. Require CSP compatibility, no secrets, no stale or cross-environment binding, no premature private call, localized failure and atomic recovery of matching HTML and assets. Define the replacement request-count and validation checks before any experiment. Keep versioned assets environment-independent. Reject simple preload and long-lived browser config caching. See [publication risks](#source-evidence-and-browser-experiments).

### F7. Investigate residual API waits only if justified

After F5, choose this path only if the API still limits a primary milestone or a documented tail exception. Reassess after any retained F6 change. Keep the existing implementation when no candidate clears the [cost and benefit criteria](#cost-and-benefit).

- **Cards.** The 387 ms post-quote window includes valuation, hints, groups and response work on the old version. Split it using existing evidence first. Any new instrumentation requires review under F0. Compare with the retained two-source behavior before proposing narrower reads. Preserve observation order and security checks. No assumption that the whole interval is removable.
- **Trend.** On five natural misses the snapshot span was 967 ms and chart readiness was last in every case. Collect matched natural misses and examine paging, payload, concurrent latency and chart interaction. Preserve revision, cache scope, join, eviction, failure and bypass semantics. Neither the miss frequency nor the benefit of a new query is established.

### F8. Decide when to stop

Close the tuning analysis when both primary goals hold with the safeguards, when no remaining option justifies its cost, or when the next step needs a separate architectural or operational decision. In the latter two cases record any missed targets, unknowns and residual risk explicitly. A correctness or interaction regression blocks acceptance regardless of speed. If comparison is blocked, report it as pending. Do not infer successful deployment, UI acceptance or issue closure.

For each evaluated option record the baseline and candidate, affected action and frequency, estimated and measured benefit, cost class and rationale, decision and remaining evidence in the [review record](#performance-review-record). No requirement to exhaust options or achieve stretch targets.

## Integrated verification

For a plan-only edit use `corepack pnpm verify:checks -- run --check verify:docs`, `git diff --check` and author review of targets, dependencies, links and evidence. The following implementation checks apply to affected behavior when authorized.

Use [investment behavior](../specs/investment-overview.md), [financial precision](../data-model.md#financial-values), [snapshot semantics](../data-model.md#portfolio-valuation-snapshots), [business dates](../time-policy.md#app-business-dates), [staged reads](../api.md#staged-investment-reads-2026-10-12), [auth enforcement](../auth.md#enforcement) and [visibility](../architecture.md#account-visibility-boundary) as invariants.

| Coverage | Required regression evidence |
| --- | --- |
| Authorization and isolation | In `scripts/verify-auth-routes.ts`, `scripts/verify-account-access-context.ts` and `apps/web/verify-session-reads.ts` exercise admin, full/selected/empty viewer, missing scope, restricted, expired, revoked and changed privileges. Require fresh checks before private work, correct 401/403/404/503 behavior, scope headers, no hidden rows or group members, no cross-user/revision reuse, no new write or retry. Preserve cancellation, invalidation, sanitized failures and trusted batch separation. |
| F1 | Compare complete values and Decimal strings for NZD/USD/CNY, missing prices, distinct closes, exact versus as-of FX, settlement, generated legs, closed/reopened holdings, future trades, empty/negative assets, distributions and unavailable groups. Preserve the [movement denominator](../api.md#dashboard-read-api), same-day timestamps, 06:00 Shanghai cutoff and market-local closure rules. In `scripts/verify-dashboard-quote-timeout.ts` and `scripts/verify-valuation-client.ts` cover [acquisition](../specs/market-data-and-snapshot-recovery.md#acquisition), leases, five-minute TTL, sixty-second floor, two upstream requests per source, six-second deadline, partial success, cooldown, retry, rollover, visibility and no daily-only polling. Cached requests must make zero provider calls. |
| F2 | Extend `scripts/verify-loading-performance.ts` and `scripts/verify-portfolio-trend.ts`. Compare all six ranges, sparse/invalid/tied/shuffled history, inception, saved FX, missing exact FX, internal/one-sided transfers, zero/negative values and unmodified inputs. A deposit without a close must carry both assets and principal from the prior close. Preserve gaps, warnings, actual/requested dates, full resolution, live endpoint, account detail, currency trend, latest mode, comparisons and pagination. Exercise 0/1/49/50/51/365 IDs, candidate boundaries, 499/500/501 rows, out-of-order completion, drain on failure, 503 precedence and complete retry. |
| F3 | Extend `apps/web/verify-auth-client.ts` and `apps/web/verify-i18n-client.ts` with delayed, missing, malformed, wrong-type and HTML 200 cases. Verify that changed script bytes produce a new path, identical bytes produce a stable path and the legacy file stays unchanged. Exercise 200/304 metadata, changed bytes and retained assets in an isolated browser. Verify all seven SVGs decode with `image/svg+xml` and retain the versioned URL. Check both languages/themes, keyboard, mobile overflow, refresh, both trend tabs and first usable content under [UI guidelines](../frontend-guidelines.md). |

**Snapshot scope constraint for future comparisons.** The [API contract](../api.md#snapshot-scope-compatibility-limitation) and service distinguish omitted purpose (authorized all-account snapshots, investment trend) from explicit investment. At this baseline `routes/router.ts` defaults absent purpose to investment for ordinary requests. Pin both route and service behavior in focused cases, flag the discrepancy for separate owner resolution and keep this optimization on explicit investment reads. Do not silently broaden scope or claim contract parity for the divergent case.

Review all task changes against the recorded baseline, including staged, unstaged and untracked files. Run changed-path planning and `git diff --check`. For documentation changes include `verify:docs`. For code changes run lint, typecheck and build. Select affected checks through the [reviewed runner](../local-testing.md#verification-entry-point). Reconcile stale audits or blocked coverage through the owner. Use isolated fixtures only. The core includes Dashboard, holdings, trend, snapshots, time, auth, scope and session reads.

```powershell
corepack pnpm verify:checks -- plan --changed
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --profile core --check verify:loading --check verify:valuation-client --check verify:dashboard-quote-timeout --check verify:price-acquisition --check verify:market-data --check verify:investment-groups --check verify:investment-group-api --check verify:account-purposes --check verify:distribution-client --check verify:holding-detail --check verify:account-detail --check verify:account-secrets --check verify:transaction-table --check verify:api-error-logging --check verify:snapshot-availability --check verify:monthly-summary --check verify:i18n-client --check verify:i18n-phase2-client --check verify:chart-presentation --check verify:fl-delivery --check verify:docs
git diff --check
```

Obtain whole-scope author and independent [L2 review](../project-workflow.md#review) for cross-layer implementation, L3 review for protected auth or consequential live changes. Resolve material findings before release. For meaningful frontend changes follow [real-login acceptance](../local-testing.md#authenticated-browser-acceptance). Obtain agreement, provide the URL, keep bypass disabled and wait for user login and target-page confirmation. Test 320×740, 393×852, 430×932, 768×1024 and 1440×1000 or record the actual desktop size. Record role and coverage limits. Previous waivers do not carry forward.

## Release boundaries and rollback

1. **The initial TEST delivery is complete.** For any further [delivery authority](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), qualify the selected scope on `test` first. Capture a comparable baseline before replacement. Verify the exact [TEST](../test-auto-deployment.md#isolated-test-publication) CI run, automatic publication, target, digest, health, private denial, served config, bytes, headers and invalidation. Repeat the F0 protocol and regression checks. Stop for unexplained regressions or incomplete evidence.
2. **PROD requires separate promotion authority.** Review the accepted range, independent approvals and actual [main-only publisher](../prod-auto-deployment.md#existing-test-gates-retained-for-prod) results. Repeat the same read-only observation protocol within PROD, comparing with its own baseline. Keep production data isolated in both environments. Do not generate users, writes, forced refreshes or load tests. Even ordinary preferences can create a missing profile and due reads can acquire quotes. Use existing approved sessions and normal authorized traffic only. Keep visual acceptance separate.
3. **Independent operations.** The preferred versioned asset preserves the schema, infrastructure, public config format and publisher. Check the actual manifest diff before release. Any later SQL/index/RPC, CloudFront/S3 policy, header, invalidation, deployment script or manifest change requires separate scoped review, environment-specific authorization, operator verification, applicable [registration under lock](../test-auto-deployment.md#independent-changes), rollback preparation and durable release evidence. Verify migration state and recovery prerequisites under the [Windows procedure](../operations/project-workflow-procedures.md#applying-database-migrations-on-windows) if relevant. Register only verified revisions and complete affected manifests per environment. CI cannot apply SQL or create approvals.
4. **Recovery.** Stop promotion on leakage, financial differences, stale config, extra provider traffic, new errors or material slowdown. Isolate the last change. Restore serial hint/group behavior, original projections/batch size and principal evaluation, or restore the previous HTML/script pair and module-only config fetch. Retain previously referenced assets and never overwrite an immutable filename. Requalify the corrective revision through the authorized route. Verify fresh and returning browsers. For partial publication, reconcile actual state, approved metadata and lock ownership under [recovery](../test-auto-deployment.md#publication-and-recovery). No automatic rollback, manual bypass, stale approval replay or assumed SQL reversal.

Out of scope are prior P0–P3 work, changing financial, session, market, [job](../operations/market-data-jobs.md) or [schedule](../deployment.md#scheduled-jobs) policy, new endpoints, providers, background services, permission caches, persistent client caches, external cache infrastructure, data repair and copying between environments.

## Implementation results

The F0–F3 records below describe the original experiments under their original targets. Earlier recommendations, pauses and approvals describe those checkpoints only. Follow [remaining work](#remaining-work) for current priorities. Keep routine delivery progress on #172 and authoritative run evidence in GitHub Actions.

| Stage | Change and baseline | Validation and independent review | Decision |
| --- | --- | --- | --- |
| F0 | Local reference measured | Synthetic parity and browser timing below | Pre-phase-2 TEST baseline recorded below. |
| F1 P1 | Two concurrent source chains | [Local validation and author review passed](#f1-p1-paired-results). No independent review performed. Reassess before broader work. | Retain locally. |
| F1 P2 | Overlap classification and refresh hint | [Local comparison and author review](#f1-p2-paired-results). No independent review. | Rejected. Keep serial classification. |
| F2 P1 | Prepare principal once per trend | [Paired results and independent L2 review](#f2-p1-paired-results) | Retain locally. |
| F2 P2 | Compare 50, 75 and 100 snapshot IDs per batch | [Offline checks and author review](#f2-p2-paired-results). No independent review. | Reject larger batches. Keep 50. |
| F2 P3 | Remove three redundant account fields | [Paired results and author review](#f2-p3-paired-results). No independent review. | Retain for reduced payload. |
| F3 P1 | Version the blocking theme script | [Local browser trials and author review](#f3-p1-paired-results). No independent review. | Retain locally. Local authenticated checks below. Deployed comparison pending. |
| F3 P2 | Earlier config handoff | Not started | Defer pending evidence and confirmation. |
| Dashboard analysis | Retained version, cached requests | [Timing control and author review](#dashboard-api-residual-latency). No independent review. | Proposed cached overlap P1. |
| Cached overlap P1 | Isolated cached Dashboard candidate | [Offline pairs and author review](#cached-overlap-p1-paired-results). No independent review. | Rejected. Keep quotes before session evidence. |
| Deployed TEST profile | 857b45d, 20 authenticated reloads | [Browser and Lambda timings](#deployed-test-latency-profile). Author review only. | Pause before further work. |
| Integrated | F0 vs four retained changes | [Offline pairs and authenticated local checks](#integrated-verification-results). Author review only. | Retain locally. Dashboard target unmet. Miss-side trend risk open. |

### F0 local baseline and decision

**F0 decision before P1.** Test only the two-source hint overlap first, subject to confirmation. The shorter of the two serial state-plus-cooldown chains measured **32.99 ms** (30.73–35.47) on cached requests. This is the estimated overlap at unchanged per-read latency. The full hint took 98.84 ms and still needs listed evidence and the longer chain. With zero or one source the overlap is zero. Classification could separately hide at most 17.14 ms at the cached two-source median, 16.70 with one and effectively zero without targets. Keep it serial for the first comparison. A one-source evidence overlap could expose up to one read (19.37 ms median evidence). Defer it along with projections and shared valuation work.

Run paired, alternating reference and candidate trials before retaining any change. Keep at most two source chains, state before cooldown within each, full failure draining, deterministic error order, unchanged provider work and exact results. Check combined peak with concurrent history and changing cooldowns. The cached service range spans 44.71 ms and a separate nine-call pilot returned 168.28 ms median with the same delays. Baseline noise alone can obscure a gain. F0 alone did not demonstrate a speedup. The 293 ms historical gap to 700 ms is arithmetic on mixed modes. Both today's cached browser gap and any remaining gap after F1 are unknown.

**Method.** On 2026-12-30 UTC, Windows, i7-1165G7, Node 24.14.0, tsx/cjs, reference `0400652` only. Offline probes used real services with synthetic dependencies, outbound connections disabled, a reused process, fixed 08:00 UTC valuation on the same business date, CNY, full-session viewer with all accounts and stable policy unless specified. Each dependency slept 15 ms, each provider 40 ms. Include scheduler variance. Monotonic stage intervals, per-call counts and UTF-8 JSON sizes are local observations. No SDK transport, wire decoding, Lambda initialization, real provider, private record or deployed timing was sampled. All times below are milliseconds. Medians are calculated independently. No p95 for these small cohorts.

#### Dashboard and access

10:15:26–10:15:59 UTC, plus cooldown and timeout at 10:20:13–10:20:23. One warmup then 11 calls per case, reversing order between rounds. One account, two opening positions (USD and CNY), zero to two enabled sources, empty group configuration, one read per stub response, no pagination or fallback. Real acquisition-state repository against simulated query responses. Fresh observations at the fixed instant, stale ones aged 11 minutes. Service excludes authentication and serialization. Total includes both and excludes HTTP. Reads count valuation dependencies only.

| Sources and mode | Service median (range) | Acquisition | Hint | Group | Total median | Reads / provider attempts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 cached | 64.95 (48.87–85.18) | 0.01 | 0.01 | 16.07 | 160.68 | 7 / 0 |
| 1 cached | 147.41 (118.10–167.51) | 16.51 | 59.31 | 16.70 | 233.01 | 11 / 0 |
| 2 cached | 184.03 (168.78–213.49) | 21.55 | 98.84 | 17.14 | 283.42 | 13 / 0 |
| 2 auto fresh | 201.14 (186.23–233.24) | 47.09 | 96.45 | 18.74 | 301.40 | 14 / 0 |
| 2 auto due | 282.08 (251.15–314.97) | 132.28 | 89.40 | 18.36 | 368.70 | 14 / 2 |
| 2 refresh due | 287.65 (254.56–305.05) | 131.84 | 98.32 | 29.67 | 383.60 | 14 / 2 |
| 2 auto busy | 215.98 (199.83–268.96) | 65.00 | 85.66 | 17.49 | 312.61 | 14 / 0 |
| 2 auto cooldown | 225.50 (199.57–267.65) | 66.54 | 95.87 | 17.85 | 320.50 | 14 / 0 |
| 2 auto timeout | 302.97 (268.13–349.26) | 135.43 | 94.54 | 17.04 | 396.13 | 14 / 2 |

- Two-source cached access took 99.20 (77.52–125.66). Session, credential, identity, role and policy medians were 19.02, 15.79, 15.67, 17.23 and 15.85. The real authentication and policy functions ran inside request context with synthetic stores. A separate selected viewer with the same visible account added a legacy lookup (15.74), omitted currency added one preference lookup (18.98) in a separate case. Neither shortcutting access nor caching permissions is proposed.
- Two-source cached reads returned ten synthetic rows or objects, 1,681 bytes including empty responses encoded as arrays or null. Peak three. Transactions/accounts/catalog took 18.90/18.95/18.99 in parallel, then prices/as-of FX/exact FX 21.65/23.64/23.60 in parallel. Hint evidence took 18.17, then state/cooldown 17.43/16.26 and 15.60/17.40 serially. Subtracting both per-call parallel maxima, acquisition, hint and group leaves 2.21 (1.56–2.78) for calculation, mapping and unassigned overhead. Process CPU counters were coarse (0–46), so this residual is wall time. Serialization took 0.06 for 2,118 bytes.
- All repeated complete success envelopes matched within each case. Two-source cached, fresh, successful due, refresh, preference and equivalent selected results also matched each other. Due successes made two simulated claims and two saves. Busy and cooldown returned no leases. Injected timeout errors after 40 ms produced two releases per request and degraded responses, without testing the real timeout duration. No unexpected failures or retries. No production probes added.

#### One-year history

10:16:24–10:16:34 UTC. Two warmups and nine timed rounds, alternating block order while keeping hits after misses. Real scoped snapshot repository, cache and response service with 365 daily headers, one account, 53 weekly NZD deposits, explicit investment purpose and no date override. Only the in-memory revision changed for new loads. Complete serialized responses matched across all cases (49,290 bytes each).

| Outcome | Service median (range) | Revision / header / account pages / principal reads / exact FX | Snapshot span | Principal CPU work, synchronous elapsed |
| --- | ---: | ---: | ---: | ---: |
| Regular miss | 206.97 (177.24–261.67) | 1 / 1 / 8 / 1 / 1 | 99.68 | 52.94 |
| Resolved hit | 106.70 (92.58–125.94) | 1 / 0 / 0 / 0 / 1 | — | 54.73 |
| In-flight pair, until both finish | 266.79 (252.49–316.26) | 2 / 1 / 8 / 1 / 2 | 114.75 | 108.96 |
| Bypass | 203.64 (177.94–226.13) | 0 / 1 / 8 / 1 / 1 | 122.32 | 58.46 |

On misses, revision took 18.02, headers 16.87 overlapping ledger 16.82, two account workers 67.35 over four rounds, exact FX 20.39 and serialization 0.11. Dependency JSON was about 190 kB. Repeated principal evaluation (366 calls per response) persists on hits. Worker time and principal execution are the main F2 leads. Neither span is fully removable. The pair shares raw loading only. Natural expiry, eviction, write invalidation and new-worker frequency remain unknown.

#### Startup before authentication

10:19:14–10:19:29 UTC. Headless Chrome 159.0.8154.113, clean temporary profile, local Vite production build, public login route over loopback HTTP/1.1, no throttling. In-memory marks bracketed the classic script, first main statement, language and config completion. Theme and config responses had artificial 60 and 100 ms waits. One warmup cycle then nine cycles of cache-cleared navigation, normal reload and hard reload. Discarded an earlier run whose local server lacked the login fallback. Confirmed one successful JSON fetch per accepted navigation, no duplicate, preflight, redirect, retry or failed measured request.

| Median timing or bytes | Cache-cleared | Normal | Hard |
| --- | ---: | ---: | ---: |
| Theme request start / response end / transfer | 12.1 / 79.7 / 764 | 14.1 / 83.6 / 300 | 21.3 / 88.4 / 764 |
| Entry request start / end / transfer | 13.5 / 23.8 / 106496 | 13.6 / 13.6 / 0 | 22.8 / 28.9 / 106496 |
| React request start / end / transfer | 12.4 / 24.5 / 367214 | 13.4 / 13.4 / 0 | 23.2 / 44.0 / 367214 |
| Icons request start / end / transfer | 12.5 / 22.4 / 18314 | 13.4 / 13.4 / 0 | 23.7 / 39.2 / 18314 |
| Theme response end to execution / execution duration | 1.7 / 0.5 | 1.1 / 0.4 | 1.5 / 0.4 |
| Last module response to theme end (range) | 58.5 (49.6–73.2) | 70.5 (65.9–75.8) | 54.4 (30.0–63.1) |
| Theme end to main / config fetch start | 16.0 / 17.3 | 8.1 / 8.6 | 13.2 / 13.8 |
| Config queue estimate / TTFB / download / post-response | 0.8 / 109.0 / 0.9 / 2.1 | 0.6 / 104.3 / 0.8 / 1.8 | 0.8 / 106.4 / 0.7 / 1.8 |
| Language / config ready from navigation | 100.4 / 206.0 | 98.4 / 210.7 | 104.6 / 218.0 |

The normal reload sent If-None-Match for the no-cache theme (304), reused all three immutable modules without server requests and fetched config without a validator (200, no-store request, no-cache JSON). Cold and hard loads received unconditional 200s. DNS and connect medians were zero, no TLS or edge involved. The last-module gap bounds exposed theme wait relative to script availability. Parsing, CSS and compilation may overlap it. Exact removable blocking is unknown. Earlier config alone has little room here. Do not rank the imposed delay against real provider or database time.

**Limits and review.** F0 reference measurements only. Local waits cannot establish deployed bottlenecks or a ranking across independently delayed fixtures. No authenticated reload, in-page change, chart readiness, live endpoint, card paint, trend interaction, Lambda or edge observation. Keep those checks open until authorized. The field targets remain unevaluated. Author review covered the plan, prior-plan handoff and roadmap. F0 made no runtime or contract change. Independent implementation review remains due for later protected changes.

### F1 P1 paired results

**Keep P1 locally.** Only [the refresh hint](../../apps/api/src/services/priceAcquisitionService.ts) changed in the application. After listed evidence, process at most two source groups together. Each repository call still reads instrument state before the source-wide cooldown, using the current clock at the latter query. Wait for the entire pair and inspect outcomes in original source order. Dashboard, investment holdings and account detail share this path. No group overlap, provider policy, SQL, auth, UI or timing instrumentation change.

**Reference and method.** On 2026-12-30, compare the exact serial file from `0400652` (Git blob `f504415`) with the working P1 file. Use the F0 machine, runtime, CNY viewer fixture, fixed clock, 15 ms dependency and 40 ms provider delays. Run both through the same offline harness in one process. Warm both once per case, alternate AB/BA and reverse case order. Time service entry to result with a monotonic clock. Compare full serialized envelopes, operation counts, row counts, dependency bytes, peaks and provider attempts on every pair. Savings are the median of each pair's serial minus P1 time. This can differ from subtracting medians. Report nearest-rank p95 only for at least 20 observations per arm.

Primary repeat at 10:30:03–10:31:02 UTC, 22 pairs per row. Values in ms.

| Dashboard mode | Serial median (range) | P1 median (range) | Paired saving | Faster pairs | p95 serial → P1 | Hint p50 serial → P1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Two cached | 166.11 (149.37–193.57) | 132.81 (116.08–152.22) | 33.76 | 21/22 | 182.51 → 151.30 | 92.66 → 51.15 |
| Two auto due | 267.69 (250.87–315.74) | 234.02 (217.14–267.83) | 42.64 | 22/22 | 315.69 → 259.19 | 97.32 → 50.31 |
| Two explicit refresh | 268.03 (249.17–312.69) | 233.78 (216.66–268.59) | 33.62 | 22/22 | 285.50 → 264.33 | 85.11 → 50.78 |
| One cached | 121.16 (116.57–147.65) | 132.74 (115.94–150.51) | −4.52 | 8/22 | 136.95 → 149.14 | 49.75 → 51.40 |
| Zero cached | 50.84 (49.14–73.16) | 51.22 (48.84–96.94) | −0.48 | 8/22 | 69.42 → 68.14 | 0.01 → 0.01 |

- Two-source cached savings were 33.88 AB and 33.63 BA, with a worst pair of −0.05. Including authentication and serialization, medians were 250.07 → 217.72 and paired saving 31.65. Auth was 83.97 → 85.37. Cached acquisition was 16.94 → 17.02, due 117.59 → 117.68 and explicit 117.07 → 117.57. No HTTP or Lambda sample. The browser target of 700 ms remains unverified.
- Investigated the one-source tail at 10:31:37–10:32:04 with 60 more isolated pairs. Median 131.22 (113.99–217.17) → 133.72 (115.13–162.38), p95 150.23 → 150.37, paired saving −0.03, 30/60 faster, hint 50.92 → 51.27. The earlier tail difference did not recur. No benefit established with fewer than two sources.
- First saved block at 10:28:41–10:29:54 partially overlapped a separate local probe. Its 22-pair cached/due/refresh savings were 33.06/44.48/33.32. Secondary ten-pair service medians were auto fresh 183.95 → 153.95, busy 201.26 → 167.20, cooldown 198.69 → 166.74 and cached investment holdings 140.66 → 101.54. Corresponding paired savings were 33.42/42.46/30.67/39.53. Treat these as supporting evidence only. An earlier unsaved run was discarded.
- At 10:31:03–10:31:10, paired cached Dashboard with the F0 one-year regular miss in the same process after a shared synthetic access check. Across 12 pairs, peak dependencies stayed at five. Time until both results were available fell from 216.77 (199.61–233.49) to 182.78 (173.52–204.79), paired saving 26.67. History alone went from 191.92 to 182.68 with inconsistent order effects. Shared event-loop CPU scheduling can amplify differences. No field inference or F2 change.

**Parity and load.** All measured response pairs matched byte for byte. Cached two-source reads stayed at 13, due and explicit at 14. Provider attempts stayed at zero for cached, fresh, busy and cooldown, and two for successful due and explicit refresh. Peak hint reads rose from one to two, standalone peak stayed at three. Eight additional pairs each covered USD, NZD, injected provider timeouts with release and warning checks, and a cooldown becoming visible between state and cooldown reads while the other source required attention. The hint used the new cooldown. There were no unexpected failures. A concurrent write after a source has already been sampled can still change what a later serial read would see. Reads do not form a single atomic snapshot. A failed first source can now overlap work on the second, which must drain before rejection. No retry was added.

**Review.** The [Dashboard regression](../../scripts/verify-dashboard-calculation.ts) failed on serial dispatch (one pending source instead of two) and passed after P1. It covers no targets, batched members and status handling. The follow-up fixture checks both failures and either source failing alone, each in both completion orders. It verifies that both reads finish before rejection and that the first error in source order wins, without timing thresholds. Author review covered both callers in the portfolio path, account detail, repository predicates, fixture isolation, documentation and the two reviewed fingerprints. The fixture injects both reads and adds no external operations. This bounded API scheduling change leaves cross-layer contracts and financial and date rules intact. Reassess the independent review requirement before any broader implementation.

**P1 recommendation before P2.** Test classification overlap separately if approved, using P1 as the new reference. The median of the shorter hint/group wait was 16.37 ms for two cached sources, 16.21 for one and effectively zero without targets. That is an upper bound under unchanged timings. The added read could raise simultaneous hint-stage demand from two to three. Require exact distribution and revision parity, core-error precedence, unchanged classification fallback, and paired tail and load checks alongside history. Leave the group read serial if the gain is lost in noise or the added load is material. See the [subsequent P2 decision](#f1-p2-paired-results).

**Initial local validation on 2026-12-31 (Auckland).** Lint, typecheck, build and all 40 selected local checks passed. These comprised 15 core checks, 21 plan selections and four additional checks (`verify:tooling`, `verify:eastmoney-provider`, `verify:yahoo-finance-provider` and `verify:price-recovery`). Only two SHA-256 fingerprints changed in `scripts/verification/registry-data.json`. The initial batch therefore omitted the broader registry recommendations `verify:ci-policy`, `verify:input-evidence`, `verify:coding-environment`, `verify:docs-tests` and standalone `verify:tooling-fixtures`. The standalone tooling check runs the same fixture body as `verify:tooling`.

Changed-path planning returned exit 2 with no registry diagnostics. It left `priceAcquisitionService.ts` unmapped and flagged `verify:price-acquisition-db` as a separate disposable PostgreSQL procedure. The explicit local selection covers the service and consumers. The database fixture was not run. No database code, lease logic or migration changed. No frontend change, authenticated visual acceptance or deployment.

**Review follow-up on 2026-12-31 (Auckland).** After adding the mixed success and failure cases, the author reviewed the fixture and updated its fingerprint. Lint, typecheck, build, `verify:dashboard`, `verify:docs` and all five registry recommendations listed above passed. Changed-path planning reported the same unmapped service and separate database check. The application code and paired measurements are unchanged. Independent review remains unperformed.

### F1 P2 paired results

**Decision on 2026-12-31 (Auckland).** Reject P2 under the approved parity and load criteria. Keep P1. Starting the group RPC during refresh scheduling reliably shortened eligible Dashboard requests in isolation. It also moved the group snapshot earlier. A controlled edit produced different group revisions and rows in all eight pairs. Waiting for both Dashboard and history showed no repeatable gain. Restoring serial classification preserves the existing observation point without adding another query.

**Comparison.** Both arms used the same uncommitted P1 refresh logic (Git blob `e7b6b2c`) on `0400652`. The reference [Dashboard service](../../apps/api/src/services/dashboardService.ts) was `7ed4471`. The experimental source hashed to `f24c348` locally. These identify file contents, not deployed builds. P2 prepared the scoped valuation and metadata before starting the hint and classification. It drained both with `Promise.allSettled`, checked core failure first, then built group rows from the single RPC result. Holdings skipped classification. No change to financial calculations, providers, permissions, SQL, caches or transport.

**Method.** 2026-12-30 15:55:32–15:58:43 UTC, same machine and runtime as F0. Use fixed CNY viewer inputs with one account and two opening positions, in-memory revision 7, one group with visible and absent instruments and another without holdings. No live dependencies. Simulate 15 ms per dependency and 40 ms per provider. Warm each arm once per case, alternate P1/P2 order, reverse scenario order on each round, and time service entry to result separately from authentication and serialization. Compare full serialized responses and dependent calls per pair. Values below are ms. Positive savings mean P2 finished sooner. Calculate the median of individual differences and nearest-rank p95 separately.

| Dashboard mode, 24 pairs each | P1 median (range) | P2 median (range) | Paired saving | P2 faster | p95 P1 → P2 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Two sources cached | 134.40 (117.22–172.47) | 117.08 (101.03–142.27) | 17.36 | 22/24 | 152.08 → 140.50 |
| One source cached | 133.08 (112.60–150.61) | 117.40 (100.93–152.13) | 16.61 | 18/24 | 150.44 → 135.26 |
| No live sources | 50.65 (47.34–79.38) | 53.11 (48.11–81.52) | −1.83 | 9/24 | 75.91 → 67.35 |
| Two sources auto due | 236.59 (216.81–260.17) | 218.63 (200.38–238.91) | 19.96 | 18/24 | 253.84 → 237.78 |
| Two sources explicit refresh | 236.27 (215.31–267.15) | 217.54 (199.41–268.38) | 19.21 | 21/24 | 266.82 → 236.17 |

- Two-source cached savings were 17.36 and 19.12 by order. Auth medians were 93.90 → 84.16, acquisition 17.01 → 17.51, hint 50.50 → 52.49 and group 16.45 → 17.17. With auth and serialization, medians were 228.90 → 201.84. Differences outside the overlapped work include scheduler noise. In 32 repeat pairs group waits rose to 29.36 → 29.72 and cached service savings to 29.33 (29/32 faster). No-source repeat savings were 0.00 (16/32 faster). No cached-browser or Lambda inference.
- Secondary ten-pair service medians were auto fresh 171.54 → 155.79, busy 206.11 → 174.74, cooldown 192.12 → 156.56 and a 35 ms group delay 163.51 → 125.18. Investment holdings took 118.40 → 124.95 with no group read and conflicting order effects. Small cohorts are descriptive only.
- All 290 timed pairs with stable configuration matched byte for byte, including group revision, scoped rows, warnings and refresh metadata where applicable. History envelopes also matched. Standalone peak remained three, but the peak during hint and classification rose from two to three for two sources, one to two for one source. Cached two-source reads stayed at 13 with zero provider calls. Due and explicit stayed at 14 reads and two attempts. Fresh, busy and cooldown made no provider calls. No unexpected errors.

**Concurrent one-year regular miss.** Start both services after the same synthetic access check. Reuse the F0 365-header fixture with a new in-memory revision per miss, two workers and eight account pages. The measured peak across services stayed at five. The table measures availability of both service responses, excluding browser paint.

| Pairs | Dashboard paired saving | Both ready P1 median (range) | Both ready P2 median (range) | Both ready paired saving | P2 faster | Both ready p95 P1 → P2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 24 | 14.26 | 216.51 (168.57–272.70) | 218.56 (174.61–271.30) | −14.46 | 10/24 | 268.02 → 266.48 |
| 32 | 15.32 | 208.55 (169.89–269.48) | 215.09 (168.90–311.56) | −12.15 | 12/32 | 248.35 → 294.61 |

History remained the slower branch. Both orders showed negative paired savings for joint readiness in each block. The tail direction varied. The services shared a Node event loop and timer delays varied, so these results do not establish a production slowdown.

**Revision and failure checks.** Eight pairs per scenario. Simulate a committed rename and membership change from revision 7 to 8 at the completion of listed evidence, before the hint finishes. P2 had sampled revision 7 while P1 read revision 8. Each response was internally coherent, with no hidden members and identical core valuation. The [group RPC](../../supabase/migrations/20261106120000_investment_groups.sql) reads version and membership together. The difference is when the snapshot is taken. Edits before both reads or after both reads preserved parity. This was a controlled in-memory interleaving, not a database concurrency test.

Invalid mode and upstream valuation errors started no classification. A classification dependency error alone preserved the core and returned `classification_unavailable`. Other classification errors propagated. A failed hint prevailed over a failing group read in either completion order and waited for the outstanding read. That failure path cost P2 one group RPC that P1 avoided.

**F1 recommendation before F2.** Prefer an isolated F2 comparison of repeated principal calculation on both hits and misses. F0 measured 366 evaluations per response and about 53–55 ms synchronous time. Preserve exact rate selection, original summation order, rounding, warnings and nulls. Do not combine that trial with batch-size, concurrency or cache changes. Reconsider further F1 scheduling only with evidence of source mix and residual latency.

**Validation and review.** The P2 candidate passed lint, typecheck, build and seven isolated checks covering Dashboard, holdings, investment groups and their API, account and holding detail, and quote timeouts. Author review traced the RPC snapshot, scoped members, holdings isolation, failure order and measured load. No independent review performed. Rejected the candidate and restored the P1 Dashboard file and its reviewed fingerprint. No changes to the P1 tests or refresh logic. No database fixture, deployment or authenticated browser acceptance.

### F2 P1 paired results

**Decision.** Retain F2 P1 locally. Reusing exact rates and conversions reduced service elapsed time in both blocks without changing the measured responses or dependency counts. The regular miss p50 reduction was 19.06% across both blocks, below 20% locally. The target applies to full Lambda duration with browser readiness and hit safeguards. No field target is verified by this experiment.

**Implementation.** [Principal preparation](../../apps/api/src/services/principalService.ts) builds one exact FX index and converts events once per invocation. It memoizes formatted totals by date within that invocation. [Portfolio trends](../../apps/api/src/services/portfolioSnapshotService.ts) request totals only for resolved closes and use the existing series for dates without a close. Cash flows after a carried close do not move its principal. Missing rates still invalidate the full series. Earlier closes remain valid until the earliest missing conversion, independently of input order. Preserve warning order, duplicate-rate selection, transfer filtering, Decimal addition order and six-decimal output. The standalone calculation keeps its response shape. No cross-request state, query, snapshot projection, worker, cache key, TTL or frontend change. Summation still scans converted events for each distinct required date.

**Reference and method.** On 2026-12-30 16:08:45–16:09:46 UTC, use the F0 Windows machine and Node runtime. The reference was `0400652` plus the retained uncommitted F1 P1 (`e7b6b2c` quote service, `7ed4471` Dashboard). Compare the original principal and snapshot services (`78ee7d2`, `cb2af62`) to the local F2 P1 files (`b6e8051`, `393c828`). These are file hashes, not deployed versions. Both arms ran in the same process against the F0 offline 365-day, one-account, 53 weekly NZD deposits and 106 exact rate rows fixture, CNY, one year, investment purpose, all-scope synthetic viewer. Fixed business date 2026-12-30. Each simulated dependency waited 15 ms. Account trend used supplied rows and descending transactions, with one simulated exact FX read.

Two blocks of 24 and 20 pairs, each after two warmup rounds. Alternate version order and rotate case blocks. Clear only the isolated in-memory history cache between arms, advance the synthetic revision for misses and joins, then reuse the miss revision for the hit. Bypass skips revision and cache. Time the real service function to resolution, excluding auth, transport and serialization. Compare complete serialized responses separately. Join is elapsed time for both callers. Values below are ms. Positive paired savings are the median of reference minus candidate within each pair. Percentages use the two pooled medians. The tail measure is nearest-rank p95.

| 44 pairs each | F1 P1 median (range) | F2 P1 median (range) | Paired saving | p50 reduction | Faster pairs | p95 reference → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Regular miss | 181.46 (167.06–212.41) | 146.88 (130.47–188.89) | 39.45 | 19.06% | 42/44 | 209.36 → 169.35 |
| Resolved hit | 89.07 (70.07–185.11) | 61.51 (42.47–67.35) | 30.40 | 30.94% | 44/44 | 104.55 → 66.71 |
| In-flight pair | 222.29 (206.00–271.61) | 149.28 (137.72–183.61) | 70.94 | 32.84% | 44/44 | 233.08 → 173.04 |
| Explicit bypass | 164.41 (144.62–191.18) | 127.02 (114.40–167.55) | 37.43 | 22.74% | 44/44 | 187.24 → 153.70 |
| Account trend | 62.62 (55.81–75.50) | 29.90 (21.24–41.26) | 32.29 | 52.25% | 44/44 | 69.74 → 34.41 |

- Miss medians were 182.57 → 149.53 and 177.41 → 138.40 (18.10% and 21.99%). Hit medians were 88.62 → 60.73 and 89.07 → 62.09. Miss paired savings by version order were 38.76 and 41.99. No unexpected errors. Cohort counts were controlled and do not estimate hit probability.
- With inputs supplied directly, 24 alternating trend-only pairs took 41.41 (39.27–55.42) → 4.86 (4.08–7.52), 36.11 paired saving, all faster. These are elapsed times. Separate getter counts on the same shape showed 366 → 1 index passes and 9,752 → 53 two-rate conversions. This removes repeated work without relying on faster I/O.
- All 220 service pairs matched, including both responses per join. Portfolio envelopes were 49,290 bytes. Revision/header/account-page/ledger/exact-FX counts remained 1/1/8/1/1 on misses, 1/0/0/0/1 on hits, 2/1/8/1/2 per join and 0/1/8/1/1 on bypass. Peaks were unchanged. The 96.60 ms median candidate snapshot span included 76.33 ms for account workers. Exact FX took 24.69 ms and serialization 0.13 ms on misses. Timers varied and medians do not add.
- Another 432 full trend comparisons covered six ranges, three currencies, three transaction orders and eight scenarios including ties, gaps, missing rates, negative and zero valuations, internal and one-sided transfers, empty events and precision-sensitive amounts. Serialized outputs matched and inputs were unchanged. The [trend regression](../../scripts/verify-portfolio-trend.ts) failed on the reference with 30 rate-date reads instead of six and passed on F2 P1. The [loading fixture](../../scripts/verify-loading-performance.ts) checks isolation between calculations for the same dates with different rates.

**Review.** Author review and an independent read-only L2 review covered the F2 code, tests, fingerprint changes, baseline and paired evidence. No material findings. The reviewer flagged reversed even/odd order labels for the in-memory trial in the temporary reporting helper. Corrected the labels and checked the pooled results again. They were unchanged.

**Local validation on 2026-12-31 (Auckland).** Lint, typecheck, build and all 41 selected local checks passed. These comprise 15 core checks, the 21 integrated plan selections, `verify:ci-policy`, `verify:input-evidence`, `verify:coding-environment`, `verify:docs-tests` and `verify:tooling-fixtures`. Changed-path planning returned exit 2 with no registry diagnostics. It left the principal, portfolio snapshot and price acquisition services unmapped. The explicit selection covers their affected behavior. The planner also listed 27 restricted entries (10 disposable database, four live writes, one live read and 12 unreviewed). None was run. No deployment or authenticated UI acceptance.

**F2 P1 recommendation at the time.** The remaining regular miss cost is concentrated in snapshot reads. Compare 50, 75 and 100 header IDs per batch at the existing two-worker cap in isolation. Check encoded URL size with realistic IDs and selected scopes, 500-row page boundaries, uneven account counts, error draining, retries, memory and tails. Keep 50 if request-size headroom or a repeatable end-to-end benefit is uncertain. Do not combine with projection or cache changes.

### F2 P2 paired results

**Decision.** Keep 50 IDs. Both larger batches helped sparse snapshots. Neither reliably improved the five- and seven-account cases together, and request-size headroom remains unverified. No candidate entered the application tree. F1 P1 and F2 P1 remain the local baseline.

**Method.** On 2026-12-30 16:18:35–16:21:20 UTC on the F0 Windows host, compare the retained F2 P1 services above on `0400652` with the [repository](../../apps/api/src/repositories/portfolioSnapshotRepository.ts) unchanged (`b0e51f1`) or with only its batch constant changed to 75 (`ef7300a`) or 100 (`201048a`) in temporary copies. Use Node 24.14, the real snapshot service, history cache, repository and Supabase client with offline synthetic transport. Keep two workers and 500 rows per page. Allow 15 ms per simulated dependency plus local query building, JSON processing and calculation. Time service completion before envelope serialization. No actual network, database execution, throttling, Lambda or browser measurement.

Use 365 daily headers with UUIDs, 53 NZD deposits, 106 exact FX rows, CNY one-year investment trend, viewer, fixed 2026-12-30. Vary visible accounts per header, with repeated names and permuted row IDs. All scopes are unrestricted except the selected case. In the uneven case the first 100 headers have 12 accounts, the next 100 have five and the last 165 have one. Warm each arm once per case, rotate all six orders evenly, clear local history between arms and vary the synthetic revision for misses with identical rows. Compare serialized responses within each cohort. All 246 matched triples completed without timed failures or differences. Peak concurrent account reads stayed at two.

| Regular miss, 24 triples each | 50 median (range), ms | 75 median (range), ms | 100 median (range), ms | Paired median saved vs 50, ms (75 / 100) | Faster pairs (75 / 100) | Nearest-rank p95, ms (50 / 75 / 100) | Account page calls (50 / 75 / 100) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 189.73 (168.87–240.16) | 172.70 (138.34–194.64) | 141.10 (116.82–161.59) | 26.14 / 49.49 | 22 / 24 | 240.07 / 186.17 / 159.57 | 8 / 5 / 4 |
| 3 selected of 6 | 214.72 (183.88–247.66) | 185.71 (166.83–225.76) | 156.62 (128.71–186.54) | 28.72 / 59.46 | 23 / 24 | 228.68 / 203.08 / 182.53 | 8 / 5 / 4 |
| 5 | 217.88 (191.09–238.54) | 188.16 (166.17–216.62) | 217.89 (181.25–256.73) | 30.31 / −3.10 | 23 / 9 | 233.62 / 199.40 / 238.93 | 8 / 5 / 7 |
| 7 | 217.37 (201.12–236.52) | 250.29 (216.85–267.40) | 220.30 (204.68–238.14) | −32.60 / −1.03 | 1 / 10 | 234.07 / 266.54 / 234.82 | 8 / 9 / 7 |
| 10 | 346.29 (313.61–390.92) | 297.00 (273.18–329.30) | 294.83 (259.10–311.67) | 55.40 / 49.96 | 24 / 24 | 378.52 / 324.30 / 310.25 | 15 / 10 / 11 |
| Uneven | 248.88 (203.28–303.54) | 219.35 (191.97–263.92) | 216.18 (201.54–259.95) | 29.29 / 35.09 | 23 / 22 | 294.12 / 241.03 / 235.34 | 10 / 7 / 7 |

**Attribution.** All triples below follow 50 / 75 / 100 order. One-account median snapshot reads took 137.24 / 117.63 / 87.87 ms. Five accounts × 100 IDs filled 500 rows exactly, adding three empty probes. Seven accounts × 75 IDs needed four second pages, increasing median snapshot reads from 166.49 to 192.39 ms. Ten accounts × 50 IDs already required seven empty probes. Larger batches change the number of serial pages without materially reducing total account bytes.

- A separate 18-triple repeat per profile gave service medians of 198.15 / 173.98 / 140.18 ms for one account, 219.21 / 188.63 / 216.15 for five and 220.55 / 254.52 / 229.52 for seven. At seven, 75 lost all 18 pairs. At five, the paired saving for 100 changed sign to +4.23 ms.
- A separate one-account block of 12 triples per mode gave medians of 208.24 / 167.86 / 140.66 ms on misses, 61.46 / 61.66 / 63.12 on hits, 211.43 / 176.72 / 145.02 for two callers joining and 183.34 / 152.90 / 135.53 on bypass. Hits read zero pages. Joined callers shared one snapshot load.
- First-page encoded account URLs including host measured 2,377 / 3,352 / 4,327 bytes without scope filters and 2,512 / 3,487 / 4,462 with three grants. At 300 synthetic grants the URL plus mock headers reached 14,212 / 15,187 / 16,162 bytes. This is a stress case. Actual credentials and proxy overhead were absent. [Supabase guidance](https://supabase.com/kb/troubleshooting/fixing-520-errors-in-the-database-rest-api-Ur5-B2) flags requests around 16 KB including headers. No deployment-specific safe limit or maximum grant count was established.
- Separate fresh processes per arm and profile used a 1 ms delay, one warmup and eight runs with GC before each. At seven accounts maximum page bytes were 165,201 / 236,001 / 236,001 and largest sampled heap increases were 12.02 / 12.41 / 12.85 MB. At ten accounts peak process RSS including startup was 134,504 / 133,916 / 134,568 KiB. Samples cannot establish Lambda memory peaks.
- All three arms passed offline checks for 0/1 and adjacent batch boundaries, 499/500/501 rows, scope and purpose filters, stable paging, reverse completion, failed second page, worker drain, mixed error precedence, transient 503 retry and successful reload after a rejected cache entry. The transport checked request filters and supplied synthetic results. Database join semantics and live access enforcement remain outside this test.

**Validation.** The reviewed runner passed `verify:docs`, `verify:loading`, `verify:portfolio-trend`, `verify:portfolio-snapshots`, `verify:account-access` and `verify:account-detail`. The changed-path planner exited 2 with the same three unmapped service files (snapshot, quote acquisition and principal) and no registry diagnostics. Blocked checks were excluded. The retained executable files are unchanged since P1, so its baseline validation still applies. Author review only for this discarded experiment and documentation. No independent P2 review. The F2 P1 review above covers the retained implementation.

**F2 P2 recommendation at the time.** First measure the account-row payload and mapping cost at 50 IDs. Test a narrower projection alone only if justified. Verify all consumers, keep header metadata, ordering, joins, access filters, amounts and warnings, and compare complete snapshots and trend resolution. Leave concurrency and cache behavior unchanged.

### F2 P3 paired results

**Scope.** Compare `0400652` plus retained F1 P1 and F2 P1 (same file hashes as above) with only the [account snapshot query](../../apps/api/src/repositories/portfolioSnapshotRepository.ts) and its local row type narrowed from `b0e51f1` to `afde667`. Drop `snapshot_date`, `created_at` and `updated_at` from account rows. All three production callers use header metadata. The separate account trend projection still needs its date. Keep IDs, purpose join, access filters, warnings, monetary fields, order, 50 IDs, two workers, 500 rows and all cache behavior.

**Method.** 2026-12-30 18:27:47–18:29:54 UTC on the F2 P2 host. Reuse the six cohorts, client and 15 ms simulated delay above. Prebuild each account page during warmup according to its checked SDK projection, then return that JSON through the mock transport on every read. This removes mock server serialization from timed samples. Delay is independent of payload. Compare within this experiment only. Alternate reference-first and candidate-first after one warmup per arm. Time service completion, then compare complete serialized responses. Paired saving is the median of within-pair differences. Negative values indicate slower candidate calls.

| Regular miss, 24 pairs each | Baseline median (range), ms | P3 median (range), ms | Paired saving, ms | Faster pairs | p95 before → after, ms | Account JSON bytes before → after | Pages each |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 217.01 (170.79–245.79) | 211.90 (174.70–235.13) | 0.59 | 12 | 235.07 → 233.25 | 172,180 → 132,395 | 8 |
| 3 selected of 6 | 224.47 (193.64–250.82) | 219.78 (178.67–233.90) | 3.26 | 14 | 248.64 → 233.24 | 516,530 → 397,175 | 8 |
| 5 | 230.38 (200.96–250.14) | 233.82 (173.52–251.36) | −1.85 | 9 | 247.37 → 248.10 | 860,888 → 661,963 | 8 |
| 7 | 241.74 (222.15–280.15) | 235.46 (196.78–254.73) | 10.23 | 16 | 274.37 → 251.96 | 1,205,254 → 926,759 | 8 |
| 10 | 338.67 (287.03–402.06) | 350.19 (300.62–389.36) | −8.62 | 11 | 385.97 → 388.39 | 1,721,832 → 1,323,982 | 15 |
| Uneven | 257.02 (216.37–279.48) | 247.80 (204.10–306.85) | 7.30 | 17 | 277.01 → 274.57 | 879,123 → 675,838 | 10 |

- A second block of 20 pairs each ran in reverse cohort order. For ten accounts medians moved from 372.12 to 369.72 ms but paired saving was −8.25 ms (9/20 faster). Selected medians moved from 204.14 to 209.50 ms (paired +0.44), single from 182.48 to 183.85 ms (paired −0.10).
- One-account cache tests, 12 pairs per mode, gave median ms of 214.10 → 217.13 on miss, 63.38 → 63.62 on hit, 226.79 → 233.93 for two joining callers and 185.45 → 188.34 on bypass. Hits read zero account pages, joined callers shared one load.
- Account JSON shrank by 109 bytes per synthetic row (about 23%). Offline gzip level 6 per page reduced the summed compressed size from 7,322 to 5,200 bytes for one account and 44,974 to 40,141 for ten. Actual compression, dates and data vary. Serialized service responses stayed identical.
- Separate parsing medians over 50 pairs after five warmups fell from 1.063 to 0.963 ms for one account, 2.576 to 1.943 for three and 5.873 to 4.834 for ten. Separate in-memory medians over 25 runs after three warmups at ten accounts were 0.39 → 0.30 ms grouping, 10.90 → 10.28 aggregation, 2.06 → 2.14 summary mapping and 19.27 → 18.30 account mapping. The one-account P3 mapping cost for account DTOs was only 1.83 ms. These isolated stages are diagnostic and cannot be added to the service savings.
- Rechecked ten accounts at 18:32:25–18:33:03 UTC with the actual working tree as candidate, a byte-identical baseline copy, and candidate first in the first measured pair. At 15 ms delay, 40 pairs gave 359.72 → 358.12 ms (p95 391.29 → 392.39), paired −0.38 ms, 20/40 faster. Removing simulated delay gave 88.31 → 85.08 ms (p95 111.64 → 109.07), paired +4.92 ms, 24/42 faster. The earlier paired loss did not reproduce consistently. Tail risk remains unverified in the field.

**Correctness.** All 334 timed pairs matched with no errors, unchanged page counts and at most two concurrent account reads. Another 54 comparisons covered full snapshots, trend summaries and latest account totals across USD, NZD and CNY, unrestricted, empty and selected scopes, with explicit investment or omitted repository purpose, warnings, nulls and negative fractions. These fixtures check repository behavior only. The route discrepancy above remains unchanged. The [loading regression](../../scripts/verify-loading-performance.ts) failed on the original query for selecting `snapshot_date`. It guards all three omissions and the purpose join.

**Decision.** Retain locally for smaller database responses and simpler row shape. No repeatable service latency improvement or field target established. Snapshot reads remain dominant (154.19 of 211.90 ms for one account, 295.14 of 350.19 for ten, separate medians). Defer lazy DTOs and additional cache or concurrency changes. The next recommended step was to isolate blocking theme revalidation on normal reload with config behavior fixed, separating cold and warm trials.

**Review.** L1 author review only. This repository-only projection removal changes no financial or date semantics, permissions, public contract or review enforcement. Reviewed both affected fingerprints for the query and local fixture. There are no new imports or external effects. No independent P3 review, deployment, live access or authenticated UI acceptance.

**Local validation on 2026-12-31 (Auckland).** Lint, typecheck, build and all 41 checks passed, including the updated loading fixture. Same 15 core, 21 integrated and five additional checks listed in F2 P1. Changed-path planning exited 2 with no registry diagnostics. The snapshot repository and the three previously unmapped services required explicit coverage. All 27 restricted entries remained excluded.

### F3 P1 paired results

**Decision.** Retain the versioned theme script locally. Normal reloads avoided a blocking conditional request. Cold and cache-bypassing loads still fetch the same bytes. No claim about authenticated card readiness, deployed caches or API latency.

**Build.** On `0400652` retain F1 P1, F2 P1 and F2 P3 as measured above. Rebuild [Vite](../../apps/web/vite.config.ts) before and after (`6ccd6cb` → `40caf0f`, built HTML `98dcbec` → `caff054`, Git blob IDs). Only the parser-blocking script URL changed in built HTML. The build emits `/assets/theme-init-7b462053d98acdb23088.js` from the first 20 SHA-256 hex digits of the 417 original bytes. It preserves the base path, development HTML and [public script](../../apps/web/public/theme-init.js) (`f1f8c02`). All prior bundled assets matched byte for byte. No config, main module, cache policy, CSP, publisher, manifest or invalidation changes.

**Method.** 2026-12-30 18:42:36–18:44:40 UTC, Chrome 159.0.8154.113, separate temporary profiles per block. Serve unmodified production builds on local HTTP loopback with same-origin scripts and connections. Simulate the publisher cache directives with ETags, 60 ms theme response delay and 100 ms config delay. Use 24 pairs then 20 with reversed starting order, alternating versions within each block. Exclude a warmup per version and block. Clear browser cache before each cold navigation, then reload normally and with cache bypass. No credentials, session fixture or external API. Time from navigation to config request and response end (Resource Timing), login email input insertion (DOM observer) and first contentful paint (FCP). These measure different events. Paired saving is the median of reference minus candidate for each matched pair.

| 44 pairs per mode, ms | Cold | Normal reload | Hard reload |
| --- | --- | --- | --- |
| Theme resource duration p50 | 69.5 → 67.6 | 67.7 → 0.0 | 69.4 → 74.1 |
| Config start p50 | 92.3 → 91.0 | 97.9 → 21.8 | 95.7 → 102.3 |
| Config response end p50 | 200.2 → 198.5 | 207.0 → 131.0 | 207.9 → 209.8 |
| Login input p50 | 216.6 → 215.0 | 217.3 → 141.7 | 215.9 → 218.8 |
| Login input p95 | 227.2 → 228.0 | 223.9 → 157.7 | 230.2 → 233.8 |
| Login input paired saving | 0.7 | 69.7 | −3.8 |
| FCP p50 (range) | 234 (208–264) → 232 (212–244) | 256 (208–296) → 186 (148–204) | 248 (212–292) → 260 (204–284) |
| FCP nearest-rank p95 | 248 → 240 | 276 → 204 | 272 → 276 |
| FCP paired saving, faster pairs | 4, 23/44 | 64, 44/44 | −12, 12/44 |

- Each normal reload went from one validated 304 to no theme request and zero transfer. Login input appeared earlier in 44/44 pairs. Paired FCP savings were 62 and 70 ms in the two blocks. Cold and hard loads used one 200 per version.
- The hard reload slowdown in the sequence warrants caution. A separate 40-pair hard-only run at 18:45:14–18:45:41 UTC with balanced order gave login input 219.3 → 219.7 ms and FCP 264 → 262 ms (paired 0, p95 292 → 296). The original regression did not consistently reproduce. No hard reload benefit established.
- With no added theme delay (10 pairs per mode), normal reload still removed the 304 but paired FCP saving was 0 ms and login input saving was −0.9 ms. Paired cold and hard FCP savings were −4 and +10 ms. Gains depend on actual revalidation delay.
- Across 202 timed pairs, each navigation requested config once, no unexpected private calls occurred, and the expected theme and meta color were observed by FCP. Both languages and both themes were exercised. Separate deep-link runs checked missing, malformed, wrong-type and HTML 200 config responses in each language, followed by valid startup. Seven `/flags/*.svg?v=2` images decoded with SVG MIME. Isolated Vite builds under `/ledger/` reproduced the filename twice and changed it on a synthetic byte change while retaining the previous asset. Publication ordering and immutable asset policy were checked in source only.

**Compatibility.** In a separate instrumented signed-out run, each of 320×740, 393×852, 430×932, 768×1024 and 1440×1000 exercised the original hash, a changed script with a synthetic comment, a return to the retained hash, then legacy HTML. Checked updated config on each navigation, theme, no horizontal overflow and Tab leaving the email field. This does not cover authenticated UI acceptance.

**Validation on 2026-12-31 (Auckland).** Lint, typecheck, build and all 41 local checks passed (same selection as F2 P1). The final build reproduced the measured HTML and asset hashes. Extended [config tests](../../apps/web/verify-auth-client.ts) for production no-store, fallback exclusion and invalid responses and [startup tests](../../apps/web/verify-i18n-client.ts) for delayed success and failure. Author review only (L1 web build change, no runtime auth, publisher or policy changes). Reviewed the two fixture fingerprints, existing bundler and synthetic inputs. No new external effects or independent F3 P1 review. Changed-path planning exited 2 with no registry diagnostics. The Vite config and four prior API files were unmapped. Explicit build and fixture coverage applied. Excluded 29 blocked entries. No staging, delivery or live operations.

**F3 P1 decision.** Defer F3 P2. The candidate median gap from observed theme application to config initiation was 6.0 ms on normal reload and 14.8 ms cold. This is a proxy for possible overlap, not measured savings. Starting a config handoff now would add coordination without demonstrated card benefit. First qualify the retained changes with authorized authenticated timing, both trend tabs, keyboard, themes and the five acceptance viewports. Check deployed asset versions, MIME, headers, stale HTML and cache behavior only under separate release authority.

### Integrated verification results

**Scope.** Compare F0 at `0400652` to the uncommitted F1 P1 + F2 P1 + F2 P3 + F3 P1 version on that commit. The four API blob pairs are `f504415` → `e7b6b2c`, `78ee7d2` → `b6e8051`, `cb2af62` → `393c828` and `b0e51f1` → `afde667`. The signed-out F3 P1 builds above have the same web inputs as these two versions. Keep their browser timings separate. No F3 P2, deployment or data preparation.

**Offline paired results.** 2026-12-30 19:04:54–19:07:37 UTC on the F0 host and runtime. Reuse the F0 fixed clock and viewer, one account, 365 headers, 53 deposits, 106 FX rows, CNY, one year. Run actual services concurrently with synthetic repositories or database responses, 15 ms dependency and 40 ms provider waits, network disabled. Warm each arm once, rotate cases and alternate order. Change only the in-memory revision for a miss, prefill the same revision for a hit, and test explicit history bypass separately. Compare complete serialized response envelopes and operation counts. Both complete means elapsed time until both responses are available. Savings use paired reference minus candidate, p95 uses nearest rank.

| After synthetic authentication, 24 pairs each, ms | Dashboard p50 | History p50 | Both complete p50 (range) | Both p95 | Paired saving | Faster |
| --- | --- | --- | --- | --- | --- | --- |
| Two sources, cached, miss | 231.5 → 148.6 | 202.0 → 179.0 | 231.6 (186.8–265.8) → 179.1 (133.4–209.6) | 264.2 → 202.7 | 51.2 | 23/24 |
| Two sources, cached, hit | 213.5 → 145.3 | 102.4 → 60.4 | 213.5 (172.3–262.0) → 145.4 (126.8–164.8) | 258.3 → 163.4 | 62.3 | 24/24 |
| Two sources, cached, bypass | 243.4 → 148.0 | 200.4 → 147.7 | 243.5 (216.3–295.7) → 148.1 (117.4–186.7) | 282.2 → 182.8 | 88.2 | 24/24 |
| Two sources, auto due, miss | 329.7 → 251.9 | 214.8 → 174.8 | 329.8 (296.7–374.2) → 251.9 (218.7–296.1) | 360.3 → 294.8 | 79.3 | 24/24 |
| One source, cached, miss | 150.9 → 141.0 | 217.2 → 168.5 | 217.5 (175.9–270.8) → 168.8 (132.3–230.3) | 270.8 → 208.6 | 43.5 | 21/24 |
| No sources, cached, miss | 62.3 → 62.4 | 204.8 → 172.9 | 205.0 (163.9–267.6) → 173.0 (137.1–204.6) | 238.2 → 198.6 | 37.3 | 20/24 |

**Independent request contexts.** A second probe timed two concurrent requests from separate synthetic session, credential, identity, role and scope checks through serialization, reversing initial version order. Each row has 20 pairs of two-source cached reads. Session restoration, HTTP, SDK transport, Lambda and UI are outside both probes.

| History state | Dashboard p50, ms | History p50, ms | Both p50 (range), ms | Both p95, ms | Paired saving | Both p50 reduction |
| --- | --- | --- | --- | --- | --- | --- |
| Miss | 327.2 → 217.6 | 306.7 → 250.0 | 327.2 (284.0–374.6) → 250.0 (217.9–282.5) | 370.6 → 280.8 | 87.4 | 23.6% |
| Hit | 316.4 → 223.3 | 202.7 → 146.9 | 316.4 (272.2–351.9) → 223.3 (206.2–261.8) | 337.0 → 261.3 | 86.8 | 29.4% |

All 184 pairs matched with no failures. Both requests finished sooner in all 40 pairs of the second probe. Peak synthetic dependencies stayed at five on misses and four on hits. Each due valuation attempted two providers in both versions, cached reads attempted none. Account pages remained eight on misses and zero on hits. Miss payload dropped by 39,785 synthetic bytes. The isolated Dashboard one-source result was inconclusive (11/24 faster, paired −1.8 ms). Two-source history miss p50 including synthetic authentication fell 18.5%, below 20%. No deployed target can be assessed by adding these results to F3 P1.

**Authenticated local comparison.** On 2026-12-30 UTC use Chrome 159, CNY, one year, Chinese UI and a single real session after manual login and Dashboard confirmation. The group management link indicated admin. No policy details or ledger identifiers were collected. The local configuration matched the active isolated TEST API configuration and independent stack binding, with both auth bypass flags off. Serve the two unmodified production web builds on one loopback origin with production-style cache directives. Two separate long-running local adapters used the same bundling procedure, substituting the four exact Git sources only for F0. Each used its own port and in-process history cache, and the same TEST services. Local config selected the corresponding API. This does not measure CloudFront or Lambda.

**Protocol.** One native visibility sequence was interrupted by window occlusion and discarded in full. Chrome focus emulation kept both versions visible to the renderer for the timed comparison at 1440×1000. Use Resource Timing, aggregate fetch counts, DOM observations and two animation frames after the first numeric valuation or plotted curve as paint proxies. Move the pointer after both appear and confirm the tooltip. This measures successful interaction by the probe time, not the earliest possible hover. Avoid stacking intervals. Match history loads by the presence of the existing snapshot read span in a single-request window, confirmed history completion without that read indicates a warm hit. Absence of an initialization log alone is insufficient. Browser cold means cleared browser cache with the real session retained. Do not infer a cold process. No manual quote refresh, bypass or data writes to force misses.

**Normal reload, history hits.** 19:20:26–19:22:12 UTC. Two balanced blocks of six matched pairs each after priming. Reversed starting order, alternating within blocks. Exclude two pairs with mixed history states. Each row gives milliseconds from navigation for milestones and elapsed time for requests. Report medians, ranges and median within-pair savings. No p95 for these sample sizes.

| Measure | F0 p50 (range) | Retained p50 (range) | Paired saving | Faster pairs |
| --- | --- | --- | --- | --- |
| Theme duration | 3 (3–4) | 0 (0–0) | 3 | 12/12 |
| Config start | 29 (22–35) | 21 (19–30) | 8 | 10/12 |
| Session | 322 (295–380) | 315 (298–367) | 10 | 6/12 |
| Recent trades | 449 (433–734) | 455 (429–479) | −5 | 5/12 |
| Preferences | 432 (399–562) | 429 (408–460) | 4 | 7/12 |
| Cached Dashboard start | 836 (778–1,038) | 841 (802–925) | −1 | 6/12 |
| Cached Dashboard duration | 1,253 (1,190–1,444) | 1,085 (1,059–1,121) | 151 | 12/12 |
| History duration | 605 (550–831) | 591 (522–644) | 17 | 7/12 |
| First populated valuation | 2,276 (2,189–2,467) | 2,162 (2,036–2,367) | 82 | 9/12 |
| Plotted trend | 1,918 (1,731–2,202) | 1,849 (1,631–2,128) | 25 | 6/12 |
| Confirmed tooltip after both | 2,375 (2,276–2,567) | 2,259 (2,138–2,482) | 72 | 9/12 |

Dashboard paired savings by block were 145 and 201 ms. Populated valuation savings were 82 and 88 ms. The pooled p50 difference of 114 ms clears the 100 ms planning threshold locally for the combined version. The paired median is smaller. The local theme revalidation alone cost only 3 ms. Do not attribute the combined gain to F3 alone. Dashboard duration improved 13.4% but still exceeded the 700 ms target by 385 ms. Trend paint and history hit savings remain inconclusive.

**Cold browser.** Four pairs with warm history produced Dashboard medians of 1,241 → 1,093 ms, history 626 → 565 ms, valuation 2,319 → 2,192 ms (paired +134) and chart 2,091 → 1,986 ms (paired +89). One matched history miss had a large session imbalance (1,129 → 461 ms). Exclude one mixed pair. Too few samples for a cold-start claim.

**Natural misses.** 19:23:15–19:26:08 UTC. Wait beyond the 60 s lifetime since the latest load and require both snapshot read spans. Three normal-reload pairs produced history p50 of 1,332 (1,206–1,387) → 1,255 (1,243–1,389) ms, paired saving 77 ms. Cached Dashboard p50 was 1,441 → 1,246 ms. Card p50 was 2,643 → 2,518 ms. Plotted trend p50 was 2,628 → 2,889 ms (paired −423 ms, slower in two pairs), and the tooltip probe was 2,745 → 3,008 ms. Session durations ranged from 348 to 1,029 ms on F0. This small, noisy cohort does not establish a trend improvement or meet the Lambda miss target. Keep this risk open.

**Coverage.** The 52 completed navigations include six priming loads, 12 browser-cold loads and 34 normal reloads. Each completed six fetches with no observed failure or pending fetch at inspection, including exactly one config, session, preferences, recent trades, cached Dashboard and history request. No additional valuation completed in those observation windows. Background due refreshes outside the windows, CORS preflight, provider attempts and exact persisted revisions were not independently timed or matched. Treat the comparison as directional. No manual refresh or ledger edits. Do not combine these timings with deployed baseline medians.

**Authenticated UI.** On the candidate, ran Chinese then English at 320×740, 393×852, 430×932, 768×1024 and 1440×1000. All 20 viewport, language and trend-tab combinations showed a populated valuation and plotted curve. Arrow keys moved focus and switched between profit and assets. Narrow readers changed points and desktop hover produced tooltips. No measured horizontal page overflow, clipped chart or visible form error. Restored Chinese and closed the dedicated test page and local servers. These are DOM and interaction checks under focus emulation. No screenshot-based visual sign-off or authenticated theme preference change. Both themes were exercised separately at signed-out startup.

**Decision and review.** Retain the four local changes. Defer F3 P2. The next useful step is a separately authorized matched TEST comparison with server timings for authentication, transactions, valuation and refresh-hint waits, and more natural misses. Investigate the miss-side chart delay before promotion. No new production changes. Author review and documentation checks for this verification only, no additional independent review. The prior build, typecheck, lint and 41 checks cover the unchanged executable inputs. Pause for confirmation. No commit, push or deployment.

### Dashboard API residual latency

**Decision.** Keep the retained implementation unchanged. The cached request still exceeds the 700 ms target by 386.5 ms in this local run. Security checks and refresh scheduling together accounted for a median 54.9% of handler time. The first experiment to consider is overlapping two read-only operations in cached mode, the stored quote lookup and the trading-session evidence lookup. The analysis itself made no changes.

**Baseline and protocol.** 2026-12-30 19:37:10–19:39:06 UTC (2026-12-31 Auckland). Use the [integrated baseline](#integrated-verification-results) candidate on `0400652` with F1 P1, F2 P1, F2 P3 and F3 P1. Dashboard service blob `7ed4471`, quote service `e7b6b2c`, built HTML `caff054`. Rechecked the local runtime against the isolated TEST API and stack binding. Same user-confirmed admin session, CNY, one year, Chinese UI, 1440×1000 Chrome with focus emulation. Both authentication bypasses off. Normal reloads from one loopback origin, same production web build and two separate API processes. No synthetic delay. No deployed Lambda, CDN or cold-start measurement.

One warmup per process, then two blocks of ten pairs in alternating order with reversed initial version. Both arms measured local handler entry to completion for cached Dashboard GET only. The diagnostic build additionally wrapped fixed call sites in request-local monotonic timers. No response changes, additional application reads, payload logging or changes to tracked executable files. All 40 timed navigations completed the six expected fetches each without observed failure or duplicate valuation in the sample window. No forced acquisition. Browser resource duration includes local transport. Database and SDK spans include client and network waits and decoding, without isolating SQL execution.

| Control check, 20 per arm | Total timer only | Stage timers |
| --- | --- | --- |
| Browser request p50 (range), ms | 1,088 (1,053–1,283) | 1,086.5 (1,038–1,233) |
| Handler p50 (range), ms | 1,085.2 (1,049.8–1,279.6) | 1,083.5 (1,035.4–1,229.5) |
| Browser / handler p95, ms | 1,217 / 1,213.4 | 1,171 / 1,169.1 |

The median paired handler difference (instrumented minus control) was +1.5 ms across all pairs and −0.8 ms across 17 pairs with matching concurrent history hits. The other three had mixed history states. No clear systematic probe penalty. The paired differences ranged from −185.0 to +154.1 ms. Both arms use the same business logic. No speedup claim follows from their difference.

**Critical path.** Instrumented cached requests, n=20. Medians and nearest-rank p95 are descriptive and independent. Means in the table are additive within rounding. Each parallel group contributes its wall time once.

| Sequential stage | p50 ms | p95 ms | Mean ms |
| --- | ---: | ---: | ---: |
| Session, credential, identity, role and account scope | 325.72 | 345.21 | 326.69 |
| Explicit currency | 0.01 | 0.03 | 0.02 |
| Transactions, accounts and instruments together | 178.93 | 204.08 | 178.02 |
| Prices, valuation FX and performance together | 137.46 | 156.54 | 140.56 |
| Cached quotes | 83.65 | 92.47 | 83.74 |
| Next refresh hint | 264.72 | 289.60 | 272.63 |
| Group configuration read | 76.21 | 100.95 | 80.45 |
| Measured synchronous calculations across stages | 9.20 | 12.14 | 9.20 |
| Success envelope and serialization | 0.11 | 0.18 | 0.11 |
| Remaining handler work | 0.77 | 1.17 | 0.87 |
| **Whole handler** | **1,083.54** | **1,169.08** | **1,092.27** |

- [Authentication and scope](../../apps/api/src/auth/authMiddleware.ts) ran on every request. Session and credential checks took 32.9 and 32.7 ms. Identity, active role and scope took 86.9, 84.5 and 85.3 ms, jointly 260.3 ms. These checks are distinct from the earlier browser session restoration. Preserve current revocation, credential version, role and scope checks.
- [Ledger reads](../../apps/api/src/services/dashboardService.ts) took 172.7 / 143.3 / 133.0 ms for transactions / accounts / instruments. They finished last in 14 / 5 / 1 samples. The transaction page loop alone took 171.8 ms. Eliminating just the transaction branch's lead over the other two could save at most a median 23.0 ms with fixed timings.
- Prices, valuation FX and performance took 130.1 / 129.6 / 118.6 ms and finished last in 9 / 10 / 1 samples. Exact principal FX inside performance took 117.2 ms. The gap between the slowest and second slowest branch was 9.0 ms. Initial and final holdings passes took 2.5 and 2.6 ms. Synchronous work outside the read spans represented less than 1% at the median. This is not a process CPU profile.
- [Quote cache and refresh](../../apps/api/src/services/priceAcquisitionService.ts) used one stored quote read (83.0 ms), then trading-session evidence (78.6 ms) and two concurrent [source chains](../../apps/api/src/repositories/priceAcquisitionRepository.ts) (183.0 ms together). Each chain read state then cooldown. The per-request slower state and slower cooldown reads had medians of 94.2 and 90.0 ms. These maxima may occur on different chains. No provider latency is attributed to cached mode.
- Handler p50 by block was 1,070.2 / 1,087.6 ms. Security took 322.2 / 329.7 ms and refresh hints 264.7 / 265.2 ms. With a concurrent history hit (18 calls), handler p50 was 1,077.3 ms. Two coincident misses took 1,229.5 and 1,143.1 ms. Too few to infer contention. The server waits inside the local handler include remote TEST dependencies.
- Median browser request minus handler time was 3.3 ms. Dashboard began 834 ms after navigation. The separate session restoration took 312.5 ms, preferences and recent trades 427.5 and 442.5 ms in overlapping paths. The first populated valuation paint proxy was 2,100.6 ms, with a median 156.7 ms between Dashboard response end and that proxy. Focus emulation and two animation frames limit paint interpretation.

**Original follow-up proposal.** In explicit cached mode only, after final scoped holdings are available, test reading stored quotes alongside trading-session evidence for exactly the current active hint targets. Keep the subsequent two source chains and their state-before-cooldown order unchanged. Keep auto, refresh, classification and security behavior unchanged. This avoids adding a third simultaneous hint read in this two-source case. Preserve no-target and inactive-only behavior, quote failure precedence, draining and exact hint parity. Reject on stale observations around session changes, unacceptable speculative work on failures, increased peak load or tail regression. Do not revive early group classification.

The per-request minimum of stored quote and session evidence durations had a median of 77.6 ms. Subtracting that ideal overlap from each browser sample leaves a median 1,003.5 ms before any contention. Even subtracting all hint time leaves 820.6 ms. These are sensitivity estimates, not measured optimizations. Reassess on deployed TEST under separate authority before considering broader data access changes. Defer authentication consolidation, cross-request state and new database objects. Do not remove checks to meet the budget.

**Validation.** Author review of the retained inputs and temporary measurement code. Synthetic checks covered request isolation, fixed-label output, absence of response contents, unchanged error propagation and exclusion of non-cached requests. No independent review of this analysis. No new UI acceptance or deployment. The dedicated window and adapters were closed after sampling.

### Cached overlap P1 paired results

**Decision.** Reject the isolated candidate. Keep F1 P1, F2 P1, F2 P3 and F3 P1. The earlier session read changed the refresh hint during a concurrent correction. No candidate code entered the application tree or ran against a real account.

**Comparison.** A used the retained Dashboard and price acquisition services (Git blobs 7ed4471 and e7b6b2c). B started stored quotes and session evidence together after scoped holdings for explicit cached Dashboard requests only. It used the existing active target filter, drained both promises, preserved quote error precedence and kept state before cooldown within each source. Group classification stayed in place.

On the same Windows host with Node 24.14.0, run the service handlers offline with synthetic viewer authentication and fixed CNY data at 2026-12-30 08:00 UTC. Start one-year history concurrently. Exclude one warm-up per arm and case, alternate AB/BA and rotate the primary cases. Hit and miss refer to history reuse. The separate delay model uses fixed synthetic timers informed by the earlier local admin profile, including 83 ms for quotes and 79 ms for evidence. No network or browser timings were collected. All times below are milliseconds through serialization. Joint time ends when both responses are ready. Savings are medians of paired A minus B differences. P95 uses nearest rank.

| Active sources / history | Pairs | Dashboard p50 A → B | Dashboard p95 A → B | Paired saving | B faster | Joint p50 A → B | Joint paired saving | Joint p95 A → B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Two / miss | 24 | 237.56 → 218.35 | 261.93 → 258.32 | 14.66 | 18 | 259.80 → 275.65 | −16.78 | 289.65 → 304.21 |
| Two / hit | 24 | 238.56 → 222.07 | 271.11 → 258.29 | 17.55 | 20 | 238.57 → 222.08 | 17.55 | 271.13 → 258.30 |
| One / hit | 24 | 233.98 → 213.34 | 273.25 → 262.00 | 19.22 | 20 | 233.99 → 213.35 | 19.22 | 273.26 → 262.07 |
| Zero / hit | 24 | 160.13 → 159.21 | 179.17 → 187.94 | −2.80 | 10 | 160.14 → 159.22 | −2.80 | 179.19 → 187.95 |
| Two / hit, modeled delays | 20 | 1,155.82 → 1,062.05 | 1,164.50 → 1,078.51 | 92.49 | 20 | 1,155.84 → 1,062.07 | 92.49 | 1,164.53 → 1,078.52 |

Both arms used 13, 11 and 7 Dashboard reads for two, one and zero sources respectively, with zero provider attempts. Peak concurrency was four for Dashboard and five including history on misses (four on hits). History read eight pages on misses and zero on hits. Only 7/24 miss pairs improved joint time. The modeled saving cannot be applied directly to browser samples.

**Correctness.** All 42 stable pairs matched serialized responses and provider counts across zero, one and two sources, inactive and partially active holdings, auto and refresh, three session outcomes and both completion orders. Six injected failure pairs preserved error precedence and draining. On quote failure B spent one extra evidence read.

The session evidence query can see revised market status. At 15:00 UTC on 2026-12-30, with a fresh NYSE quote and no cooldown, change the evidence while the quote read is pending. Repeat OPEN ↔ CLOSED and OPEN ↔ confirmed listing gap five times per direction. In 20/20 scripted pairs only valuationMetadata.nextRefreshAt differed. When corrected to OPEN, A read the new revision and returned 15:05 UTC. B had read the old revision and returned 05:00 UTC the next day, 13 h 55 min later. The reverse corrections produced the opposite shift. This measures the server hint only. The client also considers rollover and other refresh triggers. These scripted cases do not estimate live incidence.

**Review and next step.** Author review only. Stop before live testing because exact hint equality failed. Preserve the existing read order. With separate authorization, profile deployed TEST on natural history hits and misses before considering a narrower transaction projection. Keep authorization checks intact. Pause for confirmation.

### Deployed TEST latency profile

**Scope.** On 2026-12-30 UTC, the TEST last-success record matched [857b45d](https://github.com/bluewuxi/family-ledger/actions/runs/52711036090). The API Lambda update at 08:29 UTC preceded the [unsuccessful publication](https://github.com/bluewuxi/family-ledger/actions/runs/52796737205) of 3dde77e at 17:00 UTC. Treat this as the deployed baseline with the original theme path and sequential hint sources. None of the local phase 2 candidates was deployed. No before/after inference across hosts.

**Method.** After user confirmation, observe 20 consecutive normal Chrome reloads in a dedicated signed-in TEST session (admin, Chinese, CNY, one year, 1440 × 1000, no throttling), with a pause after each completed observation. Use Resource Timing, a fetch success counter and double animation frames after populated cards and chart paths. No forced cache invalidation, manual refresh or ledger writes. Match existing API timing events to Lambda reports by invocation in memory, then match the unique Dashboard and history operations to each reload by order and time window. Use durations within each clock. Never subtract absolute browser and cloud timestamps. No payloads, request identifiers or raw logs in the receipt.

**Results.** 23:44:01–23:46:30 UTC. All 120 expected browser fetches succeeded, with one cached Dashboard and one history request per reload and no additional quote request. All 40 corresponding Lambda invocations matched, with no failed stage. Two log events without an invocation identifier were excluded. Milliseconds below. Medians are independent. P95 is descriptive nearest rank for 20 observations only.

| Browser stage or milestone | Median | Range | P95 |
| --- | ---: | ---: | ---: |
| Navigation to theme request | 1,066.5 | 1,056–1,136 | 1,084 |
| Theme script | 587.5 | 580–622 | 607 |
| Theme end to config start | 10.5 | 6–16 | 15 |
| Runtime config | 590 | 472–614 | 609 |
| First contentful paint from navigation | 2,280 | 2,188–2,360 | 2,344 |
| Session | 317.5 | 285–842 | 719 |
| Transactions / preferences in parallel | 352 / 364.5 | 319–550 / 293–474 | 525 / 474 |
| Navigation to cached Dashboard start | 2,982.5 | 2,857–3,678 | 3,353 |
| Cached Dashboard | 1,077.5 | 906–2,931 | 1,588 |
| Dashboard end to cards | 77.4 | 28–128.3 | 125 |
| History request | 667 | 460–1,787 | 1,761 |
| Cards from navigation | 4,122.6 | 3,888–5,974.5 | 4,973.1 |
| Chart from navigation | 3,906.2 | 3,559.9–5,285.7 | 5,187.6 |
| Both visible from navigation | 4,362.8 | 3,888–5,974.5 | 5,285.7 |

Dashboard and history requests started within 1 ms of each other. Dashboard started a median 8.5 ms after preferences ended. On the last reload only, document response start was 1,051.4 ms, end 1,051.9 ms, with no redirect. Theme transfer size was 300 bytes on all reloads, consistent with revalidation. Neither the document origin cost nor the savings from local F3 P1 can be isolated here.

**Dashboard decomposition.** The median Lambda execution across all 20 was 1,022.7 ms (859.1–2,149.6, p95 1,541.8). The following 19 invocations had earlier activity on the same execution stream and no reported initialization. Estimate boundaries from Lambda START, REPORT and timing event timestamps minus their rounded durations. The first and final windows contain multiple operations. The ledger and market windows include waits for untimed concurrent reads and calculations. Nested timers overlap and must not be summed.

| Reused Dashboard worker, n = 19 | Median | Range |
| --- | ---: | ---: |
| Browser request | 1,072 | 906–1,588 |
| Browser duration less Lambda execution | 48.7 | 45.8–63.8 |
| Lambda execution | 1,022.2 | 859.1–1,541.8 |
| START to transaction read start, including security and scope | 212 | 178–355 |
| Ledger to first market read | 143 | 120–429 |
| Within ledger, transaction read | 137 | 92–427 |
| Market to stored quote start | 142 | 105–340 |
| Within market, prices / performance | 131 / 102 | 80–304 / 60–320 |
| Stored quotes | 76 | 53–164 |
| Quote completion to REPORT, including valuation, hint scheduling, groups and response | 387 | 318–670 |

The final window was largest on all 19 reused requests. The first and last windows together accounted for a median 62.3% of execution. No separate deployed timers distinguish authentication, session evidence, due times, cooldown or groups. Transaction reads overlap accounts and instruments. Even the entire median transaction duration is smaller than the 372 ms warm target gap. Do not treat it as removable time.

Reload 9 alone reported initialization. Browser 2,931 ms, initialization 588.8 ms, execution 2,149.6 ms including 1,252 ms before transaction start. Initialization alone does not explain the outlier. A single case cannot establish a cold-start distribution.

**History.** All 20 history requests ran on workers with prior activity. Five natural loads (reloads 2, 3, 11, 12 and 18) emitted both snapshot and principal timers. Browser median 1,686 ms (1,209–1,787), snapshots 967 ms (649–991), concurrent principal 111 ms (94–156). Chart readiness was last on all five, with both visible at 5,114.5 ms (4,667.1–5,285.7). Fourteen requests had prior completed loads on the same stream without another snapshot or principal read, consistent with reuse. Their browser median was 553.5 ms (460–795), both visible at 4,107.1 ms (3,888–5,974.5). The first request had no observed preceding load and remains unclassified (662 ms). The history wrapper alone read zero throughout. No claim about precise invalidation causes, join behavior or a stable hit rate. Browser durations and Lambda reports have different end points, so their difference is not a network measurement.

**Decision and review.** Keep the local candidates already retained. Prioritize read-only investigation of document delivery and theme revalidation, then compare the retained phase 2 version under separate release authority. For API work, split the post-quote window with bounded aggregate timers before selecting another change. Check snapshot paging on more natural misses. Defer transaction projection, early config loading and any change to security or session observation order. Author review only, no independent review or new UI acceptance. The dedicated window was closed. No deployment, recovery or configuration change. Pause for confirmation.

### F4 static delivery results

**Scope on 2027-01-01 UTC.** TEST status and last-success matched [e0a3b08, successful TEST publisher](https://github.com/bluewuxi/family-ledger/actions/runs/53089269436). The stack web host matched the distribution alias. The web tree matched 857b45d and the shell still referenced the legacy theme. No phase 2 deployment. The default behavior used index.html at root, 403/404 → /index.html as 200 with zero error minimum TTL and CachingOptimized (minimum/default/maximum 1/86,400/31,536,000 seconds, gzip/Brotli variants, no additional headers, cookies or query strings). Latest invalidation completed for /config.json, /flags/* and /index.html at the release starting 04:46 UTC. No purge or change during measurement.

**Public GET controls.** One Windows machine and network, LAX54-P12 throughout. Alternate root → index → dashboard and reverse across ten sets per mode. Each block has five sets. Measure send completion to first response headers in ms. Positive paired differences mean a slower dashboard. No redirects or failed measured documents. No signed-in session, API requests or application execution.

Node 24.14.0 HTTPS from 10:16:52 to 10:18:39, 500 ms after each response, eight seed GETs and one additional root warmup. Each mode had 30 document and ten asset GETs. Reused connections with If-None-Match returned 304 throughout (zero body). Fresh connections without validators returned 200 throughout. Across each mode, median socket assignment / download was 0.3 / 0.2 ms conditional and 1.4 / 0.4 cold. Cold DNS / TCP / TLS medians were 1.0 / 131.0 / 137.1 ms. This measures client cold connections only. All three decoded documents matched byte for byte (1,223 bytes HTML, 412 Brotli bytes). Dashboard consistently reported CloudFront Error even on successful responses. Both controls mixed Hit and RefreshHit, so short-interval estimates are inconclusive for a fixed edge state.

| Mode and block | Root / index / dashboard medians | Dashboard minus index median (range) | Dashboard minus root median (range) |
| --- | --- | --- | --- |
| Conditional 1 | 586.4 / 590.6 / 1,050.1 | 459.3 (119.2–471.3) | 465.6 (132.5–615.6) |
| Conditional 2 | 586.7 / 581.1 / 1,050.9 | 476.2 (162.0–936.5) | 464.0 (163.5–481.6) |
| Cold 1 | 583.4 / 586.2 / 1,047.3 | 456.9 (152.5–479.9) | 478.7 (160.2–916.6) |
| Cold 2 | 588.2 / 585.2 / 1,040.2 | 466.0 (137.1–610.3) | 450.5 (159.0–924.2) |

**Public asset controls.** Two observations per mode per asset, separately requested. S3 metadata matched the served cache directives for HTML, theme, entry and config. All 200 responses had ETag, Last-Modified and Vary: Accept-Encoding. Conditional GETs used the seed ETags in memory. HTML, /theme-init.js (417 bytes, text/javascript) and /config.json (51 bytes, application/json) used no-cache without Age. Theme and config were RefreshHit with cold / conditional medians of 585.7 / 587.9 and 582.7 / 583.3 ms respectively. Under /assets/, index-E0xxlyVw.js, react-vendor-DNK4rPmr.js and icons-DEemHDla.js were text/javascript, public immutable for one year, all Hit (Age 227,004–805,119 seconds including seed). Brotli bodies measured 99,441 / 114,089 / 4,021 bytes. Cold medians were 136.9 / 132.4 / 132.1 ms and conditional medians 143.2 / 132.8 / 132.2 ms. These forced validator comparisons do not imply ordinary browser requests for fresh immutable assets.

**Normal Chrome reloads.** Chrome 159.0.8154.113 headless, isolated unsigned contexts with page scripts disabled. Three public document seeds per run, then ordinary reloads without cache bypass. Only document transfers enter the comparison. The first run (10:18:52–10:20:11, 1.6 s pause) was inconclusive. Chrome reported h2 for dashboard and h3 for controls. Dashboard minus index measured 469.5 (464.7–480.9, 5/5 slower) then 154.3 (−141.3–546.9, 4/5). Against root the differences were 471.1 (459.1–518.9, 5/5) and 155.5 (−139.2–540.8, 4/5). This variation crosses the cost threshold, warranting one protocol-controlled repeat.

**Matched repeat, 10:20:27–10:21:38.** QUIC disabled only in the isolated process, 1.4 s after each document, one reused h2 connection per block, no new DNS/TCP/TLS. Both Chrome runs returned 30/30 conditional 304s each with If-None-Match, no Age, controls RefreshHit and dashboard Error. In the repeat, Chrome encoded transfer totals ranged from 828–830 bytes on controls and 853–856 on dashboard. Median pre-request delay was 0.7 ms in each block and first header to completion was 0.6 then 1.0 ms. The dashboard was slower in all five pairs against each control in every matched block, including the Node comparisons above.

| Block | Root / index / dashboard medians | Dashboard minus index median (range) | Dashboard minus root median (range) |
| --- | --- | --- | --- |
| h2 1 | 579.8 / 587.5 / 1,051.2 | 466.5 (142.5–527.3) | 462.8 (161.9–820.3) |
| h2 2 | 586.8 / 584.0 / 743.7 | 448.5 (150.0–491.4) | 159.1 (155.3–467.2) |

**Decision and author review.** Prioritize the already retained theme change for F5. The [earlier browser profile](#deployed-test-latency-profile) found 587.5 ms on ordinary reloads and even a bodyless theme response here took about as long. Check actual reuse before counting any saving. Among incremental options, keep a narrow route rewrite first for possible F6 evaluation after F5. The penalty is repeatable on this connection, but its size varies even within h2. The fallback and edge result support the hypothesis without proving origin request count. Household deep-link frequency, other networks and the effect on cards remain unknown. A medium-cost change needs a credible ≥200 ms benefit or stronger evidence at the lower end. Defer high-cost config publication changes despite similar network waits. The historical 10.5 ms theme-end to config-start interval leaves little evidence for earlier handoff. No existing aggregate separates execution, module readiness, parsing and i18n. These public observations cannot establish script blocking or milestone savings. No further sampling here, deployment or authenticated acceptance.

### F5 TEST comparison

**Release scope.** Compare e0a3b08 with [67900b2](https://github.com/bluewuxi/family-ledger/actions/runs/53131009718) on 2027-01-01 UTC. The 14-file integration retains F1 P1, F2 P1, F2 P3 and F3 P1 together. No change to infrastructure, release tooling, migrations or approvals. Author and independent L2 review covered the complete integration with no blocking findings. Parallel due-time reads can still observe different instants under concurrent writes. Lint, typecheck, build, whitespace and all 41 selected offline checks passed on the integration (the F2 P1 selection). Explicit tests and build covered the four unmapped API files and Vite config. Excluded 29 restricted planner entries. The earlier isolated invalid-config and bilingual checks remain applicable to the same web inputs.

**Method.** Same dedicated signed-in Chrome window on Windows at 1440 × 1000, CNY, one year, ordinary reloads in two consecutive blocks of ten. Use the first numeric valuation and nonempty trend curve followed by another animation frame as paint proxies. Take the later milestone per navigation. Move the pointer after both and confirm visible tooltip content. This includes waiting for the other milestone and probe scheduling. Separate one cleared browser cache and one hard reload per version. No bypass of history, manual quote refresh or manufactured misses. Compare consecutive release windows, not randomized pairs. No attribution to a single code change.

Group existing API timing events with Lambda reports in memory. Match each operation by order and check relative completion windows allowing for clock offset. Use durations within each clock. Classify a history load by both snapshot and principal spans. Their absence is consistent with reuse but does not establish an individual cache hit. Confirm worker reuse from prior activity on the same stream. No private payloads or identifiers in this record.

**Reference.** 11:15:40–11:17:22 UTC. Twenty normal reloads, 120 fetches, 20 preflights, 40 matched Dashboard and history operations. All 20 Dashboard workers showed prior activity. Four natural loads included snapshot reads (median 908.5 ms) and principal reads (114.5 ms). Of the other 16, 13 had a prior load on the same stream within 60 seconds. Ordinary card medians by block were 3,781.9 and 4,298.2 ms, both ready 3,781.9 and 4,418.9 ms. Theme transfer size was 300 bytes in Resource Timing each time. Median theme end to config start was 10.5 ms.

**Candidate.** The TEST publisher verified static bytes and SVG MIME, health and unauthenticated Dashboard denial. Status and last-success accepted 67900b2. Recomputing the sorted file digest with served config matched the release digest. Invalidation completed. Both versions used Node 26.x and 512 MB for the API. Each config matched the stack API endpoint. The new shell referenced `/assets/theme-init-7b462053d98acdb23088.js` (JavaScript, public immutable for one year). Both copies matched the local 417 bytes. The old theme, HTML and JSON retained no-cache. The previous entry module remained available. All seven versioned flag images decoded.

11:30:58–11:32:20 UTC. The first post-release visit before the measured blocks took 6,284.4 ms to cards and 7,234.8 ms to both, including a first theme transfer of 150.8 ms. Keep it separate from repeat visits. All 20 normal reloads then reused theme and entry with zero transfer. Median theme end to config start was 8.5 ms. Card medians by block were 3,145.1 and 3,284.0 ms, both ready 3,145.1 and 3,421.5 ms. All 40 operations matched. All Dashboard invocations showed prior worker activity. Eleven of the 16 history requests without read spans had a recent load on that stream.

| Normal reload, ms | Reference median (range), p95 | Candidate median (range), p95 |
| --- | --- | --- |
| Document response start | 1,061.2 (452.3–1,106.9), 1,100.9 | 1,056.3 (455.6–1,111.8), 1,091.2 |
| Theme | 587.8 (579.5–607.9), 602.1 | 0 (0–0), 0 |
| Config | 586.2 (291.1–624.4), 596 | 590.4 (299.8–606.7), 599.9 |
| Dashboard request start | 2,900.1 (2,236.6–4,508.2), 3,175 | 2,270.3 (1,636.7–2,522.8), 2,465.6 |
| Cached Dashboard duration | 1,020.3 (942.9–1,922), 1,307 | 887.9 (782.7–1,318.6), 1,155.3 |
| Cards | 4,148.6 (3,256.8–6,809.1), 4,803.6 | 3,211.1 (2,582.6–3,746.6), 3,569.4 |
| Plot | 3,913.7 (2,835.2–6,809.1), 6,213.1 | 2,876.4 (2,127.5–5,315.7), 4,184.9 |
| Both | 4,298.2 (3,256.8–6,809.1), 6,213.1 | 3,211.1 (2,582.6–5,315.7), 4,184.9 |
| Tooltip confirmed | 4,413.9 (3,337.8–6,917.2), 6,340.5 | 3,292.5 (2,644.6–5,470.7), 4,321.3 |

**Interaction and request counts.** Tooltip confirmation after plot rose from 395.8 to 464.9 ms. After both were ready the probe took 115.7 → 91.3 ms. Earlier plotting increased the wait for cards before hover. No failed hovers. Each normal window recorded 120 fetches and 20 preflights. Across all 45 navigations there were 270 fetches, 53 preflights, no observed network failures or HTTP errors, one each of config, session, preferences, transactions, cached Dashboard and history, no early private requests or extra quote fetches. Cleared-cache cards / both were 4,714.1 / 4,714.1 → 4,220.3 / 4,220.3 ms. Hard reload was 4,544.6 / 5,365.3 → 3,658.2 / 3,658.2 ms. One each per version cannot establish gains.

**History.** Pair by ordinal within each observed history outcome, reference minus candidate. Without load spans (16 per version), both ready improved in 16/16 by a paired median of 722.4 ms (78.5–4,226.5). For four natural loads per version, both ready improved in 3/4 by 1,089.7 ms (−24.8 to 2,028.2). History requests on loads took 1,629.3 (1,445–2,629.2) → 1,508.2 (1,099.1–2,562.9) ms, paired 86.2 ms faster in only 2/4. Snapshot read medians were 908.5 → 870 ms. History response end to plot was 625.9 (469.6–673.4) → 425.2 (413.4–442) ms. No repeated plot slowdown here. Miss duration remains inconclusive and above 1,400 ms. Network, scheduling, cache state and business data were not frozen. The same session was retained without intentional scope changes. Exact revision and worker identity across releases were not established.

**UI and decision.** Chinese admin UI on TEST at 320×740, 393×852, 430×932, 768×1024 and 1440×1000. Both trend tabs plotted at every size with keyboard selection and focus, previous/next readings on narrow layouts and desktop tooltips. No detected horizontal overflow, chart boundary issue or form error. DOM and interaction checks only, no screenshot sign-off or additional role coverage.

Retain on TEST. Median cards and both improved by 937.5 and 1,087.1 ms but missed the targets by 211.1 and 11.1 ms. Cached Dashboard met 900 ms. Its start missed 2,000 ms by 270.3 ms. Evaluate only the narrow F6 route rewrite next if separately authorized. F4 provides a repeatable route penalty and document start remains near one second. Require matched evidence of meaningful milestone savings before retention. Defer config publication and F7. No additional infrastructure work or promotion.

### F6 Dashboard route evaluation

**Current decision.** Serve Dashboard at the existing web root through React Router. Replace legacy Dashboard navigation with `/` while retaining search and hash. Keep the API, publisher and distribution unchanged. This supersedes the infrastructure trial below. A first request to an old bookmark still uses the fallback. Client-side login does not reload HTML. See the [signed-in comparison](#f8-closeout) for measured savings and coverage limits.

**Earlier infrastructure evaluation.**

**Decision.** Keep the existing fallback in service. The only candidate worth a scoped TEST trial is an internal rewrite of the exact web path `/dashboard` to `/index.html`. Do not expand it to every extensionless path. The document penalty repeated after F5, but this comparison measures the opportunity before edge execution. It cannot establish the number of origin lookups, the gain from a deployed function or a new card median.

**Post-F5 control.** On 2027-01-01 from 16:37:25 to 16:38:12 UTC, TEST last-success was 67900b2. Two public GETs returned identical 200 bodies after decompression, matching the F5 build. Followed with 20 bodyless 304s using each path's ETag on one reused HTTP/2 connection to LAX54-P12. Alternate the starting path each pair and wait 1.4 s after each response. No failures, redirects, login or application API calls. Dashboard reported CloudFront Error and the direct document RefreshHit throughout the measured pairs. Unlike the [F4 Chrome timings](#f4-static-delivery-results), these Node 24 client intervals start at request creation. Compare within each pair only.

| Block | Dashboard median (range), ms | Index median (range), ms | Paired excess median (range), ms | Slower / at least 200 ms |
| --- | --- | --- | --- | --- |
| First five | 1,068.2 (742.9–1,086.0) | 593.1 (585.7–609.5) | 458.7 (157.2–488.4) | 5/5 · 3/5 |
| Next five | 1,052.6 (743.9–1,084.4) | 589.6 (581.4–593.3) | 471.2 (150.6–491.6) | 5/5 · 3/5 |

**Benefit and limits.** Only direct visits and reloads reaching this path can benefit. In-app navigation and the initial root document gain nothing. Household frequency is unknown. To close the F5 card gap of 211.1 ms requires a net improvement equivalent to about 45–46% of the two block medians. Four observed differences were below even 200 ms. This is a sensitivity check across separate windows. Do not subtract those medians from F5 to predict a result. One edge and short intervals leave revisit and tail behavior open.

**Offline comparison.** Model a viewer-request function returning the input request with only `uri` changed for exact GET or HEAD. Keep the address bar, query object including repeated values, cookies and validators intact. No redirect, path decoding, logging, network access or API association. A disposable Node fixture compared 38 paths × four methods × three query shapes. Six of 456 inputs changed as intended, 450 remained identical and all second passes were stable. Controls included OPTIONS, POST, root, login, other deep links, case, trailing slash, encoded paths, assets, flags, config, API-like paths and unknown resources. React Router matched 21 concrete app paths from [App.tsx](../../apps/web/src/App.tsx) with synthetic parameters, query and fragment. The browser location stays on the original route in this model. Direct index is not a client route. This fixture does not simulate CloudFront normalization, cache behavior or a deployed browser session.

**Cost and operational boundary.** Prefer an [exact ordered behavior](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-properties-cloudfront-distribution-cachebehavior.html) with an explicit method and URI guard over attaching execution to every default-behavior request. Mirror the web origin, HTTPS, methods, compression, cache and security headers. Guard against policy drift. AWS documents that [changing the URI](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/functions-event-structure.html) retains the selected behavior and origin. Preserve the existing 403/404 fallback, runtime config fetch and environment separation. Budget one function invocation per eligible viewer event, including cache hits and method pass-through. Actual fees depend on traffic and plan.

At least medium cost. The [template](../../infra/aws/template.yaml) has no such behavior. The [provisioning policies](../../infra/aws/rebuild-delivery.yaml) have no explicit function lifecycle actions. The [inventory reader](../../scripts/fl-rebuild/aws-inventory.ts) would fall back to generic tags. Verify exact global resource discovery, ownership, collision checks and least-privilege operator access for the [published function](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-cloudfront-function.html) before changing anything. Do not relax inventory checks or expand the automatic code publisher. The [publisher](../../scripts/deploy-fl-ci.ts) invalidates index, config and flags. Test freshness of both paths on change and rollback. AWS [dual-path guidance](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/invalidation-specifying-objects.html) specifically discusses Lambda rewrites. Verify applicability here before proposing a publisher change. If new standing privileges or a publisher redesign make this high cost, defer under the [cost matrix](#cost-and-benefit).

**Trial gate.** Require separate environment-specific authority, independent review, verified current TEST base, exact manifests, registration under lock and a reviewed rollback. Keep F5 code fixed. Repeat F5 before and after with equivalent session, cache cohorts and natural misses. Check one ordinary direct entry with query, hard and cold loads, shell equality, validators, CSP, config, API isolation and unchanged non-target paths. Seek at least 211.1 ms median card improvement against the F5 reference, recheck the absolute 3,000 / 3,200 ms goals and require consistent block direction. Reject a sub-200 ms typical gain without stronger evidence, regressions or stale content. Restore the prior distribution behavior and detach the association through the approved procedure, verify propagation and both paths, then retire only the isolated function if authorized. No infrastructure, IAM, invalidation, publication or F7 experiment in this evaluation.

### F6 implementation and review plan

**Proposed, 2027-01-01.** [TEST design and release gates](../specs/2027-01-01-dashboard-cloudfront-route-design.md). Hold execution. The task covers design and review. Implementation, IAM, change-set creation, approval writes and release need separate scope. The original phase 2 approval does not cover these changes.

1. **Prove feasibility first.** On a reconciled TEST base, prepare a private operator packet binding the reviewed role and caller, exact allowed actions and refusals, tagged creation, change-set transport, ownership, journal, writer isolation, approved rollback and a proven service-role return on both outcomes. Require a safe empty-preview case and verified revocation. Stop before infrastructure implementation if this needs permanent privilege expansion or publisher redesign.
2. **Offline candidate.** Extend [delivery checks](../../scripts/verify-fl-delivery.ts) and [resource checks](../../scripts/verify-fl-resources.ts) first. Use a synthetic request harness against the actual inline source extracted from [template.yaml](../../infra/aws/template.yaml). Repeat the 456 cases, explicitly testing queries, path boundaries, OPTIONS and the independent API host. Test all 32 condition combinations and resolve SAM before comparing the complete behavior, expected resources and tags. Keep unrelated fixture baselines intact. Recheck [registry fingerprints](../../scripts/verification/registry-data.json) after auditing actual effects. No new live calls in the verification runner.
3. **Fail closed.** Verify denial of same-suffix identifiers in another service, wrong account, role, stack, distribution, stage, function code or tags, name collisions, stale head or ETag, unknown preview details, replacements, unauthorized deletion, missing prior parameters, stale or lost lock, approval overflow, mismatched hashes and interrupted rollback. Assert unchanged PROD resolution, six Lambda configurations, five schedules, endpoints and migrated state. Prove [ordinary delivery](../../scripts/fl-rebuild/delivery.ts) rejects unregistered changes. Compare pinned and candidate manifest collectors against the same exact tree. The collector covers .ts, .yml and .yaml files under scripts/fl-rebuild recursively and follows local publisher imports. Require independent review of the whole actual implementation and operation packet before approval.
4. **Only under later authority.** Follow the [release sequence](../specs/2027-01-01-dashboard-cloudfront-route-design.md#release-sequence-and-stop-conditions). Record the approved forward and reverse revisions, lock and version checks, observed deltas, owner reconciliation and readbacks in dated release evidence. Repeat F5 with fresh before/after cohorts of at least 20 normal reloads each and separate cache states. Report paired medians by history outcome, errors, tails, interaction, both languages and themes, five real-login viewports and unanswered questions here. Stop for correctness or freshness failures regardless of speed.

Planned offline commands for the actual candidate, in addition to applicable reviewed checks from changed-path discovery, using a freshly verified base:

```powershell
corepack pnpm verify:checks -- plan --base origin/test
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --profile core --check verify:fl-targets --check verify:fl-resources --check verify:fl-delivery --check verify:ci-policy --check verify:input-evidence --check verify:docs
git diff --check
```

**Design evidence.** The checked-out and TEST distribution configurations matched despite the runtime difference. An in-memory model using the actual 67900b2 condition definitions selected only the bound, enabled, resolved custom-domain TEST case out of 32. All 31 controls preserved the distribution. The pinned release-manifest and test-infrastructure helpers matched TEST byte for byte. This checks assumptions only. No candidate template, IAM simulation, CloudFormation preview or live change was tested.

**Review disposition.** Author and independent read-only review covered the proposal, plan, roadmap and deployed TEST controls. Added the exact regional SAM transform, separate recovery and code-role return authority, revocation checks and exact global identity tests. Accepted as a held design only. A read-only comparison of infrastructure record 14 found the five expected top-level keys and 56/56 recorded repository paths matching 67900b2 Git bytes. The protected target digest was present but not independently recomputed. This comparison does not establish complete candidate coverage. Current size leaves 748 bytes under the encoder limit before recompression. No implementation, live preview or execution clearance. Require fresh review of the actual candidate and effective permissions.

## Performance review record

Record F4 observations and each F5–F7 comparison separately, including rejected or inconclusive options. Include F8 disposition and any unmet targets. Keep deployment and authenticated UI acceptance separate.

| Stage / environment / versions | Action, frequency, window, cohort and n | Estimated saving, confidence and costs | Measured milestones, spread, errors and request counts | Decision, rationale and gaps |
| --- | --- | --- | --- | --- |
| F4 · TEST e0a3b08 | [Public deep links](#f4-static-delivery-results), Jan 1 UTC, household frequency unknown | Medium cost, consistent h2 direction, uncertain savings | 89 Node GETs and 66 Chrome document GETs including seeds, no document failures. Matched reload penalty vs index 466.5 / 448.5 ms by block | Mixed protocol inconclusive. Revisit routing after F5. No origin attribution or card timing |
| F5 · TEST e0a3b08 → 67900b2 | [Jan 1 normal reloads](#f5-test-comparison), 20 per version, household frequency unknown | Existing changes, high confidence in theme reuse, moderate in combined direction, sparse misses | Cards 4,148.6 → 3,211.1 ms, both 4,298.2 → 3,211.1 ms. No observed failures in 240 normal fetches | Keep on TEST. Both targets open. Consider F6 route handling only |
| F6 · TEST 67900b2 | [Exact Dashboard deep link](#f6-dashboard-route-evaluation), Jan 1 UTC, 2 seeds and 10 conditional pairs | At least medium cost. Repeated document gap, uncertain milestone gain | 458.7 / 471.2 ms paired median excess, 150.6–491.6 ms overall, no failures | Keep fallback. Consider a scoped TEST trial only after operational review and authorization |
| F6 root route on TEST | [Jan 2 comparison](#f8-closeout), 20 reloads per version | Low recurring cost, household reload frequency unknown | Cards saved 523.5 ms, joint readiness saved 515.5 ms at p50 | Retain. Defer F7 |

## F8 closeout

On 2027-01-02, retain the root route and stop phase 2. [TEST publication](https://github.com/bluewuxi/family-ledger/actions/runs/53253069436) integrated 1c26b1d in 40433a7. The [comparison](https://github.com/bluewuxi/family-ledger/issues/172#issuecomment-8299817397) used the same signed-in Chrome window at 1440 × 1000, with 20 ordinary reloads on each canonical path in consecutive windows. Times are milliseconds from navigation. The first numeric valuation and plotted curve plus one frame approximate paint. Joint readiness takes the later event on each reload.

| Measure | Old /dashboard p50 | New / p50 | Old / new p95 (nearest rank) | New range |
| --- | ---: | ---: | ---: | ---: |
| Document response start | 1,057 | 589.5 | 1,073 / 620 | 294–674 |
| Cards | 3,255.5 | 2,732 | 3,671 / 2,957 | 2,275–3,024 |
| Joint readiness | 3,285.5 | 2,770 | 4,150 / 3,582 | 2,275–3,642 |

Both medians met the 3,000 and 3,200 ms targets. The 2,500 and 2,700 ms stretch goals remain unmet. All 40 reloads reached both milestones and showed tooltip content. The old link retained its query and fragment and the root menu item was active. No five-viewport sign-off or PROD timing is claimed.

The change reuses existing delivery with no extra edge function, duplicate HTML or publisher changes. The first legacy bookmark request still pays the fallback cost. The comparison does not measure login latency or isolate API, worker and history cache effects. F6 did not remeasure API diagnostics. Defer F7 and config changes. Revisit only if repeated measurements show a material visible regression or costly tail linked to post-quote work or snapshot paging. Preserve the existing observation order and cache rules.
