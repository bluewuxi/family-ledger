# Phase 6.2 · Verification efficiency

**Design confirmed · 16 December 2026.** The [implementation results](../plans/2026-12-16-verification-efficiency.md#results) retain exact entry-point matching. The compact view was evaluated and removed. The [current CLI contract](../local-testing.md#planning-and-running-checks) retains full output.

[Roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Baseline](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#reproducing-the-planner-observation) · [Planning and running checks](../local-testing.md#planning-and-running-checks) · [Validation](../project-workflow.md#validation)

## Recommendation

Make every changed registered entry point visible in path-based plans, even when its filename already matches a domain. Offer an optional compact view of the same plan so a contributor can identify required work, explain broad recommendations and see restrictions before choosing a batch. Decide on the two changes independently. The first addresses demonstrated omissions. The second needs evidence of lower reading effort.

## Current behavior

The following observations describe the baseline before the correction.

The investigation used checkout `65f247c` with the existing Phase 6 documentation changes. The verification sources, registry and application inputs matched `3fd0f6a`. The [CLI's Git discovery](../../scripts/verification/cli-git.ts) unions local changes with committed paths, so running `--base` here would mix phases. Instead, pass the names from `git diff --name-only --no-renames aff2749 3fd0f6a` or each single path below to the [selector](../../scripts/verification/selection.ts). Use the validated [registry](../../scripts/verification/registry.ts), then the [planning catalog](../../scripts/verification/features.ts), enrichment and presentation in [CLI order](../../scripts/verification/cli.ts). Registry validation returned no diagnostics and the catalog loaded. These are in-memory selection observations. No recommended check ran during replay.

| Input | Observed plan | What a contributor needs to know |
| --- | --- | --- |
| 59 committed paths | 79 IDs, 75 local fixtures, three disposable DB and one unreviewed. 20 unresolved paths, zero catalog matches. | The CLI would exit 2. All nine changed fixture owners appear, only three with explicit entry-point reasons. |
| `scripts/verify-snapshot-catchup.ts` | 15 IDs, including one blocked DB check. No unresolved path. | The snapshot heuristic misses `verify:snapshot-catchup`. Broad coverage in the 59-path case hides this omission. |
| `packages/shared/src/currencyAllocation.ts` | All 75 local fixtures, no blocked IDs. | Shared scope alone triggers the entire local set. This gives no assurance of database coverage. |
| `apps/api/src/services/spendingCsvParser.ts` | Three rule matches, one direct `verify:spending` and 15 core fallback IDs. | Enrichment clears the unresolved path and preserves the original fallback reasons. |

The large plan has **1,082 reason occurrences** across 79 IDs. Of these, 768 say “Affected domain”, 300 come from 20 paths selecting the same 15 core checks, 11 concern documentation and three identify entry points. Five shared files and the registry file each trigger broad local selection. The existing `checkGroups` appears only with catalog matches. Its `fallback` means everything outside the catalog, including explicit requests. It cannot distinguish the causes above.

The selector checks filename patterns before looking up entry points. Replaying each distinct registered path alone and testing membership of every owner exposed **14 missing pairs out of 114 pairs across 113 paths**. Three local owners were missing (`verify:holding-detail`, `verify:snapshot-catchup`, `verify:transaction-price-backfill`). The other 11 comprised two disposable DB, one live read, three live writes and five unreviewed entries. A missing restricted entry obscures the need to inspect its procedure. It grants no execution authority.

The [original verification](../plans/2026-12-14-market-closures-and-currency-allocation.md#local-evidence-and-limitations) included 53 offline and six disposable DB checks. Only acquisition and investment groups overlap the three DB recommendations. Kernel estimation, snapshot revision, signed snapshots and backup restoration illustrate the need for contract review beyond entry-point matching. Historical execution alone cannot establish necessity or waste. The registry diff confirms six new and 29 changed file fingerprints. Review minutes and unchanged-input reruns are unknown.

## Proposed behavior

### Exact matches

For path-based `plan`, independently match every registered `entryPoints` value against normalized paths, case-sensitive after separator normalization. Preserve ordinary selection, enrichment, order and reasons. Append missing owners once in deterministic registry order and add the exact path reason once per matching pair. Keep multiple owners and both rename endpoints. An added owner contributes no new domain expansion and clears no unresolved path. Recompute blocked membership from the final IDs and their actual effects. Preserve the existing catalog grouping semantics.

Keep [runner](../../scripts/verification/runner.ts) selection, pathless plans, context lookup, CI policy and the fixed core unchanged. No new catalog, glob rules or inferred import graph. Changing heuristic precedence alone could remove existing domain coverage. A display-only fix would leave the narrow omission intact.

### Compact view

This section describes the evaluated candidate. The [comparison](../plans/2026-12-16-verification-efficiency.md#compact-output-trial) did not meet the adoption criteria.

Propose `plan --summary` for path-based planning only, including combinations with explicit IDs or a profile. Use the same discovery, validation, enrichment and exit status in one invocation. Return a versioned JSON summary in place of verbose records for this option. Preserve default full output and its field order subject to the exact-match correction. Reject the option on other modes and pathless plans. Avoid a second mandatory planning call.

| Question | Summary content |
| --- | --- |
| Is selection reliable? | Show diagnostics and unresolved paths first, independently of blocked IDs. Keep exit 2 for existing error conditions. A failed audit leaves recommendations provisional. Invalid registry or catalog evidence cannot produce trusted matches. |
| What must I verify? | Show existing baseline commands separately and link to the workflow for affected checks, explicit requests, documentation review, independent review and applicable browser acceptance. An empty baseline cannot waive those obligations. |
| Why did each check appear? | List each ID once with its effect and references to shared causes. Record explicit/profile requests, catalog rules, exact entries, documentation/skill and coding-environment rules, domain heuristics, broad shared or tooling inputs and unmapped core fallback. Preserve all overlapping causes. |
| What needs separate handling? | Separate local candidates from blocked IDs by effect. Preserve catalog anchors and distinct manual procedures. Never emit an executable batch or suggest that a successful plan authorizes a restricted operation. |

Capture causes where the rule fires, without parsing English strings. Group identical causes and path sets once, with stable references from IDs. For example, the 20 unresolved paths can share one fallback list referenced by 15 IDs. Keep the full plan available for investigation. An audited file, a domain match and a proven runtime dependency have different meanings. Describe the selector's actual trigger and make no transitive coverage claim.

### Audit and reuse

Follow [command effects](../local-testing.md#command-effects) and [evidence reuse](../project-workflow.md#shared-task-bootstrap). Group repeated audit diagnostics by path for reading while preserving each affected ID, message and global failure. Keep stale reviews blocking, including unrelated stale inputs. No automatic fingerprint updates, audit narrowing, result cache, execution shortcut or new evidence store. Planner and fixture sources are themselves audited. Any later executable change requires manual effect review and reconciliation of changed fingerprints.

Use existing successful evidence only within its valid scope. Retain affected and downstream reruns, fail-fast remainder, final code checks, build-before-fixture ordering and CI. Count a repeated planning call separately from rerunning a fixture. A shorter display alone cannot establish fewer runs or faster verification.

## Acceptance and adoption

- **Correctness.** Replay the fixed range and every single entry point against the same registry. Require zero missing owner pairs, zero lost IDs or prior reasons and no duplicate IDs. Expect 79 IDs and 20 unresolved paths on the range, unchanged shared selection and unchanged spending fallback. Verify blocked effects for every added restricted owner.
- **Catch-up regression.** For `scripts/verify-snapshot-catchup.ts` alone, the current plan returns 15 IDs and omits `verify:snapshot-catchup`. The corrected plan must return exactly 16 IDs in total, retaining the original 15 in order and appending only `verify:snapshot-catchup`. In both plans, `verify:price-acquisition-db` is the sole blocked ID and no path is unresolved.
- **Domain isolation.** Include a case where a missed owner's domains are broader than the filename heuristic. The independent match must leave the original domains unchanged and add only the missing owner, with no other checks from its domains.
- **Compatibility.** Compare full and compact results for equivalent cause coverage, IDs, effects, manual references, diagnostics, baseline and status. Include mixed explicit/profile paths, multiple owners, rename, documentation, empty changes, unknown paths, stale audits, invalid catalog and missing base. Retain [tooling fixtures](../../scripts/verify-verification-tooling.ts) for default output and runner isolation. No planning case executes a check.
- **Usefulness.** Compare full and compact views of the same corrected plan on the range and narrow cases. Ask readers to identify baseline obligations, direct owners, broad triggers, fallback, unresolved paths, blocked effects and any manual work. Check answers against the selector and contracts. Record incorrect or missed items, follow-up lookups, repeat invocations and comparable reading time when available. Count output characters separately from elapsed time or token use.
- **Cost.** Record changed audit paths, time spent on effect review when observed, and repeated checks with their reasons in existing evaluation evidence. Separate changed-input and required reruns from avoidable repetitions. Unknown observations stay unknown. Do not introduce recurring reporting work.

Keep the exact-match correction if correctness and compatibility hold. Adopt the compact option only if it preserves accuracy and reduces follow-up lookups or comparable reading time on the broad case without increasing narrow-case effort. If inconclusive, retain full output alone. A second-domain mapping remains a [Phase 6.4 decision](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) requiring a real lookup problem after these changes.

This design preserves the [verification entry point](../local-testing.md#verification-entry-point) and [risk-based review](../project-workflow.md#review). No delivery, live operation or automation change is proposed.
