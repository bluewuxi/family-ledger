# FundRock NAV Eligibility Without a Date Cutoff

Status: correction, required validation and independent scoped review complete; subsequently [deployed to TEST](2026-11-28-fundrock-test-delivery.md) under separate delivery authorization. No live snapshot recalculation, source backfill, migration, financial job invocation, or database write is part of this correction or its delivery. The thirteen user-confirmed holiday/closure dates remain untouched by this work.

## Problem and behavior

The previous local implementation made normal FundRock as-of eligibility start on November 27 and required a special audit option for earlier dates. That incorrectly tied the valuation rule to historical execution authorization. After the bounded June 1/July 10 repair, a later normal recalculation could therefore mark those dates pending despite eligible published NAVs.

The correction removes the effective-date constant, the conditional gate and the separate `historical_review`/`prospective` calculation option. Every caller of the shared eligibility function now uses the same FundRock as-of rule at any snapshot date. The offline calculation/audit adapter uses that same path; its reconstructed previous strict policy remains a comparison baseline only.

The actual selected valuation record must still be an unadjusted, non-estimated FundRock NAV for a configured automatically enabled target. Manual precedence, disabled targets, missing prices/FX, future-price rejection, listed securities/Kernel and Adminis weekday carry eligibility are unchanged. Adjusted-winner protection now applies consistently to historical weekends too. No older favorable record is substituted for an unsuitable selected winner. Actual carried dates remain in account/aggregate `FUND_NAV_AS_OF.priceDate` notices; repeated calculation does not duplicate notices or mutate source prices.

Historical execution authorization remains in the operator/job invocation boundary. Removing a date test does not request catch-up, change maintenance date selection, or rewrite persisted rows. This request explicitly excludes further historical recalculation and any write to the thirteen excluded dates.

## Regression and verification

The focused regression was observed failing under the old code (`pending` instead of `ready` on an ordinary historical FundRock call), then passing after the correction. Synthetic coverage includes:

- Ordinary June 1/July 10 generation with May 29/July 9 NAV dates retained in account and aggregate notices, without a special mode.
- Earlier dates and dates on both sides of the former November 27 cutoff.
- Idempotent eligibility/warning propagation, preserved input price records, exact applicable FX and monetary output.
- Adminis dated-price eligibility without adding weekday carry, manual/estimated/adjusted winners, disabled and unrelated targets, missing inputs and existing weekend/date protections.
- Injected normal job generation through maintenance, limited to its selected dates, without an implicit historical catch-up request or live dependencies.

The initial new monetary fixture expectation was corrected to use its already-supplied later as-of FX rate; no FX calculation implementation changed. Effect review covered the exact modified fixture/shared/adaptor files, with no new live calls/import effects or blanket audit refresh.

Completed checks: lint, typecheck, build, all fifteen reviewed core checks, and six additional reviewed fixtures (snapshot availability/catch-up, monthly summary, account detail, market-close repair, transaction price backfill). Documentation consistency/link/metadata and diff checks passed. Independent scoped review found no Critical or Important issue; one stale monthly-summary documentation sentence was qualified to preserve the FundRock exception. No live/DB/operator verification command was run.

Scoped review used the saved pre-edit working-tree baseline in ignored `.local/fundrock-date-limit-fix/`, not only a HEAD diff, because the earlier implementation was uncommitted when reviewed. The executable increment is limited to the shared gate, two pure audit/calculation adapters, the existing snapshot fixture, and reviewed effect fingerprints. The reviewer explicitly excluded live database correctness, historical data recovery/recalculation, deployment/configuration activation, UI acceptance and pre-existing unrelated changes; those exclusions describe that review's scope. Separately authorized deployment verification is recorded in the delivery evidence and does not establish historical data or UI acceptance.

## Delivery and historical evidence

Implementation was committed and automatically deployed as `2389a81cdcebcdb66c640d449c0fa75fb44f37f8`; [CI run 46074820286, attempt 3](https://github.com/bluewuxi/family-ledger/actions/runs/46074820286/attempts/3) passed publication checks. No frontend code or warning shape changes belong to this increment; visual acceptance is not applicable to this increment. The earlier implementation subsequently passed scoped real-login notice acceptance at all five required viewports; the delivery evidence records its coverage limits.

The preceding [twenty-two-date data repair](2026-11-28-bounded-snapshot-recalculation.md) remains historical evidence of what was calculated and persisted under its then-current operator option. The old one-time historical rule limitation is superseded by this deployed correction. That does not alter the [withdrawn Adminis extension](../plans/2026-11-28-verified-fund-nav-eligibility.md) or authorize additional recalculation. Prior private manifests retain their original calculation hashes; do not replay them against changed code without fresh input/value review.
