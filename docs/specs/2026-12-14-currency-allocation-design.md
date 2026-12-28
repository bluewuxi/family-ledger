# Dedicated currency allocation

**Status:** Approved on 2026-12-14. [Implementation plan](../plans/2026-12-14-market-closures-and-currency-allocation.md). The existing [investment overview](investment-overview.md), [API](../api.md#dashboard-read-api) and [financial model](../data-model.md#financial-values) own the maintained behavior.

## Questions for a family member

1. How much of my investment portfolio is priced in each currency, including cash?
2. Which positions make up the USD share, and how has that share changed?
3. How much of the change in my chosen reporting currency comes from exchange rates?

### FX-ALLOC-001

Classify each security by its instrument price currency and each cash position by its own denomination. A NZD-priced US equity fund contributes to NZD. Look-through exposure, currency hedges, tax, trading returns and account base currencies fall outside this measure. Prominently label the basis with `By holding currency, including cash` in both languages.

Include all held currencies supported by `CurrencyCode`, currently NZD, USD, CNY, HKD, GBP and EUR. Keep NZD/USD/CNY as reporting choices. A reporting switch changes amounts and the FX comparison, while the allocation shares stay the same before display rounding. For each held currency return securities, cash and net amounts, plus its share of all visible investment net assets including cash. Compute using Decimal before cash pooling or row rounding. Cash appears once. A multi-currency custom group contributes to several currencies according to its underlying holdings. Reuse the [group distribution](investment-overview.md#custom-investment-groups) presentation and validity rules without using its pooled cash row, changing membership, requiring the admin directory or inventing historical group assignments.

Apply current [account grants](../auth.md#account-scope) and investment purpose before aggregation, warnings, historical predecessors and cache reads. Hidden positions cannot affect composition or expose names, missing inputs or counts. Empty access yields the ordinary empty state. An unavailable required value makes its subtotal and the overall total unavailable. Suppress all shares and the pie for incomplete valuation, a negative contributing position even within a positive bucket, or a non-positive total. Retain known signed amounts and a reason. Never normalize surviving rows to 100%. Missing cost or principal alone does not invalidate independently available allocation.

### FX-VIEW-001

- **Dashboard.** Add `Currency allocation` as the third distribution tab after securities and groups. Keep securities as the default, the account panel unchanged and the existing range and profit tabs independent. Preserve `distribution=currency` on refresh. Reuse the accessible pie and rows with stable currency IDs. A separate action on a row opens Holdings with the original currency selected. Preserve the existing pin and keyboard interaction.
- **Holdings.** Place a compact expandable currency panel after the overall metrics and before the existing filters. Reuse the existing currency selector. A currency choice focuses its trend and narrows the table, intersecting with account and asset filters. Reset restores all currencies. Neither the panel denominator nor the headline changes with table filters. Keep `Filtered results` for the narrowed table. Use a validated `holdingCurrency` URL value distinct from reporting `currency`. Unknown values fall back to all. Keep selections and back navigation through language, theme and reporting changes.
- **Trends and FX.** Both views share a lazy history panel. Start at one year and support the existing range choices. Show share over time, a currency selector, amount and share at each accessible point, and a period summary with total value change, FX effect and change at constant FX. Default to all currencies with a consistent legend. Focus highlights one series and its own contributions without changing the denominator. Distinguish the latest completed comparison from the live summary with actual dates. Do not splice a live quote into a historical FX interval.
- **Interaction.** Tab, focus, language and range changes never force quote acquisition. Deduplicate scoped requests, cancel or ignore obsolete responses and isolate history errors with retry. Keep the current panel available when history or group configuration fails. Support keyboard, touch, text alternatives, both themes, translated reasons, 44px targets and [mobile table behavior](../frontend-guidelines.md#mobile-layout).

### FX-HISTORY-001

Existing [account snapshots](../data-model.md#portfolio-valuation-snapshots) store signed USD totals and saved USD-to-NZD/CNY display rates. A mixed account cannot be split from those totals alone. Use a read-only server reconstruction for this small ledger, using bounded bulk reads of authorized transactions, instruments, historical prices and dated valuation FX. Reuse shared holding and snapshot selection rules. Include pre-range balances and a predecessor where needed. Exclude dashboard quotes. No per-day database requests or new snapshot writes.

Use available formal dates as anchors. Resolve both transactions and anchors using the same [current account purpose](../api.md#account-purposes-and-overview-api) and current grants. A purpose change updates membership across the entire history. For a retained account, any position with no matching account snapshot makes that date unreconciled. Reconstruct each account's native amounts and USD values at its actual date. Compare to its saved USD market value at storage precision and verify the applicable saved conversion rates using the writer's precision. Always use the saved display rates for reporting. For other native currencies the original conversion factors are not saved individually. Label the series as reconstructed, use the actual as-of valuation rates, and disclose that parity of totals cannot prove the original split. Reject a point on missing evidence, changed revision during computation or mismatch. Do not allocate a residual to a currency or infer weights from today's holdings.

Show a gap for irreconcilable or unavailable history. If displaying an existing read fallback, label both dates and exclude it as an independent observation. An approved [closure snapshot](2026-12-14-market-closures-design.md#md-status-001) retains its own activity and saved FX. Default the end to the latest completed target date. State actual coverage when the range begins before inception or ends with an unavailable day. A continuous subrange may be selected explicitly. Never silently shorten a requested comparison or bridge missing dates.

The browser shares concurrent requests and reauthorizes subsequent reads. The API may cache results for up to 60 seconds by user, effective scope revision, investment purpose, ledger revision, reporting currency and range, with the existing session invalidation rules. Measure the full range before committing to reconstruction. If parity or performance is inadequate, return the current distribution with history unavailable and propose separately reviewed per-account currency snapshots with migration, backup and historical adoption costs.

### FX-IMPACT-001

Use a daily decomposition using opening native balances. Let `N0` and `N1` be a currency's beginning and ending native market values including cash. Let `R0` and `R1` be the reporting units per native unit at those dates, using the USD cross rate and identity 1 for the reporting currency.

| Component | Formula | Meaning |
| --- | --- | --- |
| FX effect | `N0 × (R1 − R0)` | Revalue yesterday's native balance at today's rate |
| Native value change at ending FX | `(N1 − N0) × R1` | Includes prices, transactions, deposits, withdrawals and cash movements |
| Total value change | `N1 × R1 − N0 × R0` | Sum of the two components |

Sum adjacent daily contributions over the range for each currency, then across currencies. Assign the interaction to native change. Include currencies exited during the period. A verified absent balance equals zero. New positions have zero opening FX effect. For a zero term no unused rate is required. An exit with an opening balance still needs an ending rate. Use full Decimal precision through aggregation. Round for display only and expose any rounding difference against the displayed change. Keep the FX metric separate from profit, daily movement and realized gains. Withhold the full-period result if fewer than two consecutive endpoints exist or any required interval, balance or rate is missing. Keep independently available shares and amounts.

## Acceptance examples

- **FX-ALLOC-001.** USD 80 of securities plus USD 20 cash at NZD 1.50 per USD and NZD 50 cash give NZD 200 total, USD 75% and NZD 25%. Switching to CNY preserves the shares. Add HKD and it receives its own row. A hidden missing GBP price has no effect. A visible liability suppresses all shares.
- **FX-IMPACT-001.** Next day USD assets reach 110 at NZD 1.60 and NZD cash remains 50. Total NZD 226, change +26, FX +10 and native change +16. If the extra USD 10 is a deposit, the same decomposition applies. At unchanged native balance FX explains the entire change. At unchanged FX the effect is zero.
- **FX-HISTORY-001.** Two accounts with the same USD total and different native mixes give different shares. A revised input or inaccessible account cannot leak through the cache. A missing middle day breaks attribution even with both endpoints available. A valid closed day with a deposit contributes once.
- **FX-VIEW-001.** Selecting USD shows the same share on both pages at matched valuation inputs. A filter leaving one holding does not turn that share into 100%. Group failure, stale responses and empty scope each leave the applicable independent controls usable.
