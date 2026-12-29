# Frontend startup and rendering performance

**Status:** Implemented option E for [#165](https://github.com/bluewuxi/family-ledger/issues/165) and deployed it to TEST. The [follow-up corrections](#test-follow-up) are local.

Local branch `task/frontend-performance` starts at `main` (`535ff4a9059eb530d03dccb86ee9de21b90b84e4`). The clean baseline production build emitted a 540.57 kB entry, 399.48 kB gzip initial JS including charts and 19.61 kB gzip CSS. The original login PNG occupies about 527 kB. Reuse the [#162 cash selection fix](2026-12-28-bank-cash-transfers.md#cash-selection-performance-review) unchanged.

## Original implementation constraints

Keep the [UI glossary](../specs/ui-internationalization.md#ui-glossary), [formatting](../specs/ui-internationalization.md#formatting-and-callers), [time policy](../time-policy.md), [investment views](../specs/investment-overview.md), [cashflow routes](../specs/spending.md#statement-import-workspace), [session lifecycle](../auth.md#password-and-session-lifecycle) and [staged reads](../api.md#staged-investment-reads-2026-10-12). No dependency, server, financial, authorization, deployment or infrastructure change. No commit or publication. Selective splitting keeps the dashboard data path eager with fewer boundaries to maintain than splitting every page.

## Sequence and acceptance

1. In `apps/web/src/App.tsx` lazy-load maintenance, transactions, monthly summary, spending import, account detail, daily expense and holdings inside the existing shell. Preserve redirects and draft identity. In `pages/DashboardPage.tsx` defer trend and distributions independently of reads and cards. Use localized loading and explicit reload on failed imports without automatic retries.
2. Scope `styles.css` artwork to standalone screens. Encode responsive transparent WebP derivatives in `apps/web/src/assets`, retaining originals. In the Vite build report deduplicated static JS dependencies for login, transactions and dashboard including charts. Target decimal kB below 500 per JS chunk, 400 entry, 250 gzip login and transactions, 370 gzip dashboard, 30 gzip initial CSS and 150 per background. Keep Vite's default warning. Verify chart exclusion from login and transactions.
3. Reuse bounded Intl formatters in `lib/numberFormat.ts` and `lib/timeFormat.ts`. In `components/InvestmentTrendChart.tsx` compute the active series and indexes once per input, reuse dashboard profit data and evaluate frame scheduling. Preserve gaps, carries, crossings, precise dates, latest values and touch inspection.
4. In `main.tsx` overlap bundled language initialization with configuration while waiting for both before rendering. In the authenticated dashboard start currency-independent recent trades alongside preferences. Keep valuation and history gated on known currency, retain invalidation, refresh and deduplication. Avoid speculative reads.
5. Extend focused fixtures for startup order and delayed preferences. Review changed fixture effects and reconcile only affected audit entries in `scripts/verification/registry-data.json`. Record evidence here after verification.

## Verification

Run `corepack pnpm verify:checks -- plan --changed`, `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`, then the reviewed local batch below and `git diff --check`. Review the complete change including new files with an independent L2 reviewer for loading, private read timing and fixture audit changes.

```sh
corepack pnpm verify:checks -- run --profile core \
  --check verify:docs --check verify:loading --check verify:account-detail \
  --check verify:account-secrets --check verify:transaction-table --check verify:dashboard-quote-timeout \
  --check verify:api-error-logging --check verify:account-purposes --check verify:distribution-client \
  --check verify:chart-presentation --check verify:i18n --check verify:i18n-resources \
  --check verify:i18n-client --check verify:i18n-phase2-client --check verify:i18n-phase3 \
  --check verify:i18n-phase3-state --check verify:i18n-phase4 --check verify:valuation-client \
  --check verify:i18n-phase2 --check verify:i18n-phase3-accounts --check verify:i18n-phase3-client \
  --check verify:i18n-phase4-client --check verify:i18n-phase4-cashflow --check verify:i18n-phase5 \
  --check verify:family-cashflow-ui --check verify:monthly-summary --check verify:spending \
  --check verify:education-reserve --check file:apps/web/verify-interface-workflows.ts --check verify:investment-groups \
  --check verify:investment-group-api --check verify:investment-groups-client --check verify:tooling-fixtures \
  --check verify:input-evidence --check verify:ci-policy --check verify:coding-environment \
  --check verify:docs-tests
```

Compare cold and warm public login builds locally. Exercise delayed and missing chunks with isolated fixtures. Check retained old assets and explicit reload recovery independently of deployment. Follow [real-login acceptance](../local-testing.md#authenticated-browser-acceptance) for both roles, languages and themes at all five viewports, including dashboard and transaction readiness, charts, holdings, cashflow and maintenance. No bypass or shared writes. Separate synthetic results, real browser acceptance and deployment.

## Local evidence

The Vite 6.4.2 production build reports decimal kB. Sum each minified file once per static dependency graph, compressing files separately. Both builds exclude the unchanged standalone theme script (0.26 kB gzip). The dashboard graph includes all chart modules. The measurements exclude headers and API responses.

| Resource | Baseline | Option E |
| --- | ---: | ---: |
| Entry JS | 540.57 | 342.37 |
| Largest JS | 540.57 | 410.41 |
| Login JS gzip | 399.48 | 231.95 |
| Transactions JS gzip | 399.48 | 243.07 |
| Dashboard JS gzip | 399.48 | 360.31 |
| Initial CSS gzip | 19.61 | 19.52 |
| Mobile background | 526.71 | 45.84 |
| Desktop background | 526.71 | 54.30 |

Headless Chromium on loopback, 393×852, five samples per build after one warmup, fresh contexts followed by a second navigation in each context. Median navigation to login input insertion went from 256.6 to 194.7 ms cold and 92.7 to 82.3 ms warm on the initial candidate. These noisy timings predate the mobile cursor adjustment and do not measure field Web Vitals. The final public login loaded one matching WebP per viewport and no chart chunk. A simulated release retained previous hashed assets so an already open tab could import its previous transaction and dashboard modules before reloading.

The isolated 366-day investment fixture exposed a drag starting on a filled path or active dot that missed pointer capture. Moving the inspection surface to the Recharts cursor layer and suppressing mobile hover dots fixed it. Both views passed simulated touch taps, drag, release, cancellation, step and return to latest without extra reads. A blocked chart import kept recent trades and the header visible. Explicit reload after removing the block recovered the plot. Isolated fixtures also rendered account detail, holdings, transactions, monthly review, cashflow, import and maintenance. No real user credentials or shared writes were used.

Independent L2 review covered the full change and a focused cursor follow-up. No blocking findings remained. The report now labels Vite JS explicitly. Reviewed effect changes are limited to in-memory formatting, presentation, controlled startup and request fixtures, simulated import rejection and assertions. The path planner returns 2 for unmapped web paths with no audit errors. Explicit local selection covers them. Price acquisition and investment group database checks are blocked by the runner and outside this frontend scope.

Root lint, typecheck, production build and all 52 selected local checks passed across the original batch and focused reruns. The documentation check passed after correcting the plan status format. The tooling timeout fixture initially observed an exited child still present under the container init process. A temporary Linux subreaper collected orphaned children of the unchanged runner on retry. No runner or timeout assertion changed.

## TEST follow-up

[TEST publication](https://github.com/bluewuxi/family-ledger/actions/runs/52450724765) succeeded at `ea52b8c`. The user confirmed the signed-in Dashboard layout at all five widths, both trend tabs and historical inspection. The [local flag and ring corrections](2026-12-29-dashboard-api-performance.md#completed-local-repairs) still require TEST delivery and fresh authenticated acceptance. The [API performance proposal](2026-12-29-dashboard-api-performance.md#performance-evidence) records the browser, Lambda and synthetic measurements separately from the original frontend scope. PROD remains on hold.
