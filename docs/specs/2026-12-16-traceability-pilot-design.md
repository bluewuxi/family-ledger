# Phase 6.4 · Traceability pilot

**Deferral confirmed · 17 December 2026.** Keep the existing [spending import catalog](../../scripts/verification/features.json) and its optional lookup. Use ordinary search for FX history and listed closures. No second domain or implementation plan is needed. Phase 6.5 remains paused.

[Phase 6 issue](https://github.com/bluewuxi/family-ledger/issues/157) · [Roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Spending evaluation](../plans/2026-12-14-spending-pilot-evaluation.md#evaluation-record) · [Phase 6.2 findings](../plans/2026-12-16-verification-efficiency.md#compact-output-trial)

## Decision and scope

The spending lookup joined a source, check, effect and fixture, but its marker still required a search for the actual assertion. Phase 6.2 corrected entry-point coverage and found no new demand for a second catalog. This comparison revisits two [actual review questions](../plans/2026-12-14-market-closures-and-currency-allocation.md#local-evidence-and-limitations) from #156. Neither source has a pending change in this checkout. A historical replay can show where lookup helps. It cannot establish recurring demand or a time saving.

## What a maintainer needs to find

Both questions lead to [the snapshot calculation fixture](../../scripts/verify-portfolio-snapshot-calculation.ts), registered as `verify:portfolio-snapshots` with effect `local-fixture`. The following search terms identify the relevant assertions within that file. Line numbers describe the inspected revision only.

| Question | Governing rule and implementation | Assertion to inspect |
| --- | --- | --- |
| Can a reassigned account remain in reconstructed history after the revision changes? | [FX-HISTORY-001](2026-12-14-currency-allocation-design.md#fx-history-001), paragraph beginning “Use available formal dates”, applies current purpose and grants to both transactions and anchors. Compare [loadCurrencyTrend](../../apps/api/src/services/currencyHistoryService.ts) with [listCurrencyAnchors](../../apps/api/src/repositories/portfolioSnapshotRepository.ts) and the [API](../api.md#currency-allocation-and-snapshot-coverage). | Search `readMembership` and `missingAnchor.points` (356–380). The fixture changes purpose and revision, compares the result with the original trend, then restores the account without its anchor and expects unreconciled points and no effects. The fixture supplies synthetic anchors. Database filtering and browser reauthorization require separate evidence. |
| Can a disqualified winning price be bypassed for a listed closure? | [MD-VALUE-001](2026-12-14-market-closures-design.md#md-value-001), first paragraph, requires winner precedence before carry. Inspect [withSnapshotEligibility](../../packages/shared/src/snapshotAvailability.ts) and [formal eligibility](market-data-and-snapshot-recovery.md#formal-snapshot-eligibility). | Search `adjustedWinner` and `checkClosure` (60–90). The mixed exact-date case expects pending despite another unadjusted row. The December 25 case accepts December 24 and reports that required date when given December 23. [Calendar coverage](../../scripts/verify-snapshot-availability.ts) alone cannot prove winner selection. Preserve the [activation boundary](../time-policy.md#simplified-market-availability-local-implementation). |

## Comparison

At `65f247c` plus the local Phase 6 work, the two sources and snapshot fixture matched HEAD. Search the rule IDs in TypeScript under `scripts` and `apps/web`, then inspect the design heading and assertion body. For a source-first comparison, search calls to the exported function in `*verify*.ts` under the same directories and join the entry paths to the [registry](../../scripts/verification/registry-data.json).

| Starting point | FX history | Listed closure |
| --- | --- | --- |
| Rule ID | Five comment hits in four files. One directly identifies the membership example. The others cover adjacent concerns. | One comment hit in one file, immediately above the relevant cases. |
| Function call | `loadCurrencyTrend(` occurs in one fixture file. | `withSnapshotEligibility(` occurs in two files. The second is `verify:snapshot-audit`, a live read. A symbol hit alone gives no execution authority. |
| Current single-source plan | The history service is unresolved. Its 15 core fallback IDs include the snapshot fixture. | The shared eligibility source selects all 75 local fixtures, including the snapshot fixture. |
| Illustrative source mapping | One rule, four checks and ten entry paths. The composite auth check alone contributes seven. | One rule, one check and one entry path. The result directly identifies the local fixture and its effect. |

The comparison used registry validation and the existing selector, enrichment and finalizer on each source alone. Neither has a current catalog match. For the illustrative rows, pair each source with its rule and all checks whose TypeScript entry files mention that ID. Pass one temporary record at a time to the in-memory [lookup function](../../scripts/verification/context.ts) to inspect its projection. This models a possible result using known matches. It does not establish catalog validity, actual CLI support, full coverage or independent discovery. No registry, catalog or fixture changed. No recommended check or live audit ran.

The mapping supplies effect metadata without a separate registry join. It still requires reading the rule and assertion. For FX it exposes six additional entry paths beyond the four files with ID hits. For MD it avoids the live-read distraction when starting from a symbol, while an ID search already isolates the right file. Neither record identifies the assertion within a file. Historical hit counts, entry paths and planner recommendations measure different things.

## Cost and reconsideration

The [validator](../../scripts/verification/features.ts) expects one spending feature, its maintained specification, a fixed rule inventory, anchors and fixture markers. These candidates use separate design documents and ordinary ID comments. Supporting either would require changing validation, maintaining source and check associations, testing lookup and planner failures, and reviewing affected audit fingerprints. The [existing entry-point procedure](../local-testing.md#verification-entry-point) already covers effect checks. Keep the current selection, unresolved paths, audits and required verification intact.

Reopen one candidate when a real source edit exposes a missed assertion, repeated manual joins or confusion between local and restricted checks. Prefer the narrow closure question if that specific ambiguity recurs. Compare the same task with ordinary search and a minimal mapping. Record exact rule and assertion found, unrelated entries, missing coverage, additional lookups and mapping or audit edits. Adopt only if the improvement persists after those costs and preserves restrictions. A missing assertion calls for a regression decision before a navigation change.

If the gap recurs, record it in the affected task's existing evidence. The deferral adds no recurring report, financial rule, market-data operation or delivery action.
