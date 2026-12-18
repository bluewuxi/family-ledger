# AI-native, spec-driven workflow evaluation

**15 December 2026 · Phase 6.0 baseline**

[Optimization roadmap](../roadmaps/ai-native-workflow-optimization.md) · [Product roadmap](../roadmap.md) · [Issue #156](https://github.com/bluewuxi/family-ledger/issues/156)

## Recommendation

Keep the risk-based workflow and its independent review and release checks. Start by measuring the cost of resuming a task after context loss. A recovery improvement is worthwhile only if the next contributor can still identify the correct revision, decisions, permissions and outstanding checks.

The original assessment was **8.5/10**, a qualitative judgment from one delivery. Correctness and review had the clearest supporting evidence. Execution efficiency and user interaction were the weakest areas. There was no matched run under the previous workflow, timing breakdown or token accounting. The score cannot establish a productivity gain.

The original dimension ratings are preserved below for context. They reflect reviewer judgment on a ten-point scale. The overall assessment was a separate judgment.

| Dimension | Rating | Basis |
| --- | ---: | --- |
| Requirements and product decisions | 9.5 | The audit exposed several causes behind a single holiday explanation. |
| Specification-driven development | 9 | Rule IDs connected design decisions to regression examples. |
| Autonomous execution | 8.5 | Work continued across layers and resumed after compaction. |
| Code quality and correctness | 8.5 | Several consequential defects required review and correction. |
| Data safety and authorization | 9.5 | Read-only diagnosis, historical writes and environment promotion stayed separate. |
| Automated verification | 9 | Broad local evidence was available, with live behavior still to check. |
| Independent review | 9 | Review found financial and operational risks and confirmed corrections. |
| Git and automatic delivery | 9 | Both environments published the same reviewed file tree. |
| Execution efficiency and token cost | 6.5 | Repeated reading and audit work were visible. Token use was unmeasured. |
| User interaction | 7 | Issue authorization interrupted an otherwise approved TEST delivery. |

## Case and evidence

The [spending pilot](../plans/2026-12-14-spending-pilot-evaluation.md#evaluation-record) tested how a contributor locates a rule and its fixture. This case tested a larger task spanning shared calculations, API, jobs, web, review and two releases. The user approved the design before development and chose 20 December 2026 as the first eligible date for the new listed-market rule.

| Milestone | Observed result |
| --- | --- |
| Diagnosis | The [14 December read-only audit](../plans/2026-12-14-market-closures-and-currency-allocation.md#prod-read-only-evidence) found 190 matching days, 14 pending and two other unavailable days out of 206. A successful retry could process zero days. |
| Development | [Task commit 3fd0f6a](https://github.com/bluewuxi/family-ledger/commit/3fd0f6afc61b6424f15ec11bfcc74e31aafa7e52) changed 59 files, with 1,474 additions and 99 deletions relative to `aff2749`. Two specifications covered seven named rules. No schema change was needed. |
| Local verification | [Implementation evidence](../plans/2026-12-14-market-closures-and-currency-allocation.md#local-evidence-and-limitations) records successful lint, typecheck, build, 53 selected offline checks, six disposable PostgreSQL checks and independent review. These are check counts, not counts of individual assertions. |
| TEST | [Run 49388615138](https://github.com/bluewuxi/family-ledger/actions/runs/49388615138) passed CI, validation and automatic TEST publication for `3fd0f6a`. |
| PROD | [Merge 47ba53d](https://github.com/bluewuxi/family-ledger/commit/47ba53dd2c84e09f0922948cc783b70ca5584002) passed [run 49391251407](https://github.com/bluewuxi/family-ledger/actions/runs/49391251407). The TEST and PROD commits have the same Git tree, `92573dd390997d30bb98333b9859e8f0ed6a418f`. |

The implementation plan records the local checkpoint. The two subsequent runs establish publication. The user deferred authenticated visual acceptance. End-to-end latency and the first eligible closed session remained unobserved at this cutoff. Historical repairs remained subject to the [separate execution decision](../plans/2026-12-14-market-closures-and-currency-allocation.md#separate-historical-execution-gate).

## What changed the outcome

- **Diagnosis changed the design.** The initial holiday explanation missed London and Shenzhen, a delayed fund input and a separate NAV eligibility question. [Market closure rules](../specs/2026-12-14-market-closures-design.md) separated venue evidence, valuation eligibility and operational status. This kept prospective release approval separate from historical writes.
- **The specification settled disputed behavior.** [Currency rules](../specs/2026-12-14-currency-allocation-design.md) defined the denominator, exits and FX attribution. A later review questioned whether reassigned accounts leaked into history. The [membership regression](../../scripts/verify-portfolio-snapshot-calculation.ts) confirmed current purpose governs both transactions and anchors and unmatched positions fail reconciliation. The calculation stayed intact.
- **Independent review caught errors after green checks.** Corrections aligned the valuation winner across writers, moved the revision check past reconstruction, matched same-day FX selection to the writer and allowed recovery to reach open sessions behind 500 closed requests. Follow-up review checked the changed paths. The reviewer used code and sanitized specifications only.
- **User review added different coverage.** Canonical UTC keys already sorted correctly. The 50-row cap could truncate attempt counts. A [57-attempt fixture](../../scripts/verify-snapshot-catchup.ts) now exercises paging. Removing an ignored browser cache option preserved [reauthorization after concurrent reads](../../apps/web/verify-session-reads.ts).
- **A simpler design was testable.** Reusing stored inputs avoided a new snapshot table and backfill. Two recorded in-memory runs over 1,826 synthetic days took 153–158 ms cold and rounded to 0 ms on a hit, with 27 simulated cold reads and one on a hit. Matching account totals cannot prove the original currency split. These measurements exclude network, database, Lambda startup and browser costs.

## Baseline for comparison

Use these observations to choose the next experiment. Preserve unknown values as unknown.

| Area | Evidence at the baseline | Useful comparison on the next task |
| --- | --- | --- |
| Recovery | After context compaction, instructions, contracts and code were revisited. The avoidable share was not counted. | Separate required drift and authorization checks from repeated reads of unchanged material. Count repeated sections and any lost decisions. |
| Verification | A replay produced 79 recommendations, 20 unmapped paths and zero catalog matches. The registry diff added six file fingerprints and changed 29 existing ones. | Record why a recommendation was selected, any missing necessary check, time spent reviewing fingerprints and repeat invocations on unchanged inputs. |
| User interaction | One delivery interruption occurred when automatic review rejected Issue creation until the user explicitly authorized it. | Count interruptions by cause. Keep decisions about valuation, access, environment and writes distinct from repeated requests for an already settled scope. |
| Traceability | All seven rule IDs appear in fixtures. A contributor still needed to locate the assertion and judge its meaning. | Compare direct search and catalog lookup on the same question. Count unrelated hits, missing assertions and maintenance edits. |
| Safety and delivery | Independent review produced material fixes. Both releases passed. No unauthorized shared-data operation was observed. | Record missed scope or correctness issues and publication outcomes separately from UI and operational acceptance. |

### Reproducing the planner observation

The Phase 6.0 replay used the repository at `3fd0f6a` and `corepack pnpm verify:checks -- plan --base aff27492bbbfeffdea89a54a2b94ad5b8179496f`. The [planner](../local-testing.md#planning-and-running-checks) reported unresolved coverage. Its 79 entries comprised 75 local fixtures, three disposable database checks and one unreviewed entry. The latter four were blocked from the local runner. Planning executed no checks. The original verification also included separately selected database work. Subtracting executed checks from recommendations would give a misleading estimate of waste.

The counts above can be checked against Git and the linked fixtures. Repeated reading and the approval interruption were observed during the session. No complete event log or private transcript is required for this evaluation. Use the [phase decisions](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) to track later changes and leave this baseline dated.
