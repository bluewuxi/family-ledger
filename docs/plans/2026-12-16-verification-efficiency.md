# Phase 6.2 · Verification efficiency implementation plan

**Status:** Implemented locally · 16 December 2026. The user confirmed the [design](../specs/2026-12-16-verification-efficiency-design.md) and plan, authorized implementation and allowed local read-only comparison and independent review.

[Roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Planner contract](../local-testing.md#planning-and-running-checks) · [Validation](../project-workflow.md#validation) · [Review](../project-workflow.md#review)

## Scope

Recover every registered owner of a changed entry point. Evaluate a compact view independently against the corrected full plan. The owner fix reuses the registry. Maintaining a second presentation is worthwhile only if it reduces reading effort without losing information needed for decisions.

The planning baseline is `codex/workflow-optimization-baseline` at `65f247c` with existing uncommitted Phase 6 work. Before implementation, confirm the checkout, ownership and current inputs. Preserve earlier work, including other edits in the roadmap. Authorization covers local implementation, reviewed audit reconciliation and validation. Live operations, delivery and external reader sessions remain out of scope.

Keep runner selection, audit scope, fixed core, CI policy, context lookup and evidence reuse unchanged. No new catalog, dependency graph, cache, automatic audit update or executable batch. No product, financial, date, permission, database or UI behavior changes.

## Work and acceptance

### 1. Establish the comparison inputs

- [x] For recurring CI, extend `comparePlans` and the temporary Git `plannerCliFixture` in [tooling fixtures](../../scripts/verify-verification-tooling.ts). Use a small synthetic registry for exhaustive single-path cases. Derive expected pairs independently from its entries. Keep ordinary selection plus catalog enrichment as the reference before the additive owner pass. Demonstrate the single-path omission with the reviewed tooling check below.
- [x] For the one-time comparison, read the 59 names with `git diff --name-only --no-renames aff2749 3fd0f6a`. Pass those paths directly through the validated selection and enrichment functions in CLI order. Use the same inputs for both presentations. Avoid `--base` for this historical comparison because it includes current local work. Keep historical Git objects and frozen counts out of recurring CI fixtures.
- [x] For the same one-time comparison, derive distinct paths from the validated repository registry and replay each alone before and after the fix. Keep this full sweep and its path list out of recurring CI. Confirm the [recorded baseline](../specs/2026-12-16-verification-efficiency-design.md#current-behavior), including 14 missing pairs out of 114 across 113 paths and 1,082 original reasons on the range. Record any registry drift before comparing results.

### 2. Correct path-based selection

Depends on the reference cases in step 1. This change must stand on its own if the summary is dropped.

- [x] In [selection.ts](../../scripts/verification/selection.ts), add a pure path-plan finalizer. In [cli.ts](../../scripts/verification/cli.ts), apply it after ordinary selection and optional enrichment, before presentation. Handle usable plans with failed validation as provisional and preserve their errors and empty catalog matches. Keep fatal failures closed. Leave pathless selection and `run` untouched.
- [x] Normalize separators, compare case-sensitively, retain both rename endpoints and visit owners in registry order. Append only absent IDs. Add one exact reason per distinct owner/path pair, including already-selected owners, without duplicating existing entry reasons. Preserve prior checks and reasons in order. Rebuild blocked IDs from final effects. Leave domains, baseline commands, unresolved paths and catalog membership intact.
- [x] Use the table below for one-time acceptance against the corrected full plan. In recurring fixtures, check the same selection rules with synthetic overlaps, wider owner domains and restricted effects. Also cover duplicate inputs, Windows separators, case mismatch, multiple owners and an owner already selected explicitly or through a profile.

| Case | Required result |
| --- | --- |
| Each registered path alone | Zero missing pairs. Preserve the original selection as a prefix. Append only missing owners. Every non-local addition stays blocked. A wider owner domain adds no sibling checks. |
| `scripts/verify-snapshot-catchup.ts` | Preserve all 15 original IDs and append only `verify:snapshot-catchup`, for 16 total. Only `verify:price-acquisition-db` stays blocked. No unresolved path. |
| Fixed range | 79 IDs including 75 local, three disposable DB and one unreviewed. Keep 20 unresolved paths, exit 2 and zero catalog matches. All nine fixture owners have exact reasons. |
| Shared currency allocation and spending parser, separately | Keep all 75 local fixtures for the shared file. Keep three rule matches, one spending check and 15 core fallback IDs for the parser. |

### 3. Trial the optional summary

Use the corrected selection from step 2. Keep summary-specific changes separable from the owner fix.

- [x] Accept `--summary` only on `plan --changed` or `plan --base <ref>`, including mixed profile and explicit IDs. Preserve the early context parser and reject invalid modes before execution. Use one discovery, validation and selection pass. Keep the default `presentPlan` field order and conditional `checkGroups` behavior.
- [x] Collect typed cause records at each selection, catalog and exact-match decision alongside existing reasons. Keep these records outside the default serialized plan. Group paths only where cause details and affected IDs agree. Assign deterministic references and verify expansion recovers every ID/cause/path association. Distinguish broad shared and tooling triggers, domain heuristics, fallback, direct matches, profile, explicit, documentation, skill and coding-environment selections.
- [x] Render versioned JSON with diagnostics and unresolved paths first after the version, then baseline commands, workflow references, causes, local and blocked rows and manual references. Give each ID one row with its effect and all cause references. Preserve catalog anchors and distinct manual procedures. Group audit diagnostics by path without losing individual messages, affected IDs or global failures. Keep blocked status separate from planning errors.
- [x] Compare decoded summaries with full plans in tooling fixtures. Cover the synthetic cases from step 2, manual and DB matches, clean and mixed changes, documentation, unknown paths, renames, invalid catalog, stale unrelated audits, unusable registry and missing base. Check exit parity, safe errors, no child check execution or evidence writes, and unchanged pathless, context and runner behavior. Preserve the partial-module context fixture.

### 4. Decide what to retain

- [x] Compare the same corrected full and compact results on the fixed range and the three narrow inputs in step 2. Use equivalent reader questions from the [adoption criteria](../specs/2026-12-16-verification-efficiency-design.md#acceptance-and-adoption). Include a manual-procedure example. Alternate presentation order when possible and record prior exposure. Score answers against the actual selector and contracts.
- [x] Record errors, missed obligations, extra lookups, planning calls, fixture reruns and their reasons. Separate output characters, comparable reading time and audit review time. Leave unobserved measures unknown. Keep sanitized results here without adding ongoing telemetry.
- [x] Retain the owner fix only on correctness and compatibility. Retain the summary only with preserved accuracy, fewer lookups or lower comparable reading time on the range and no higher narrow-case effort. If evidence is missing or inconclusive, remove only the trial-specific code, tests and audit changes. Recheck the retained implementation.
- [x] Update [local testing](../local-testing.md#planning-and-running-checks) for the retained interface, limitations and examples. Record both decisions here and update the design status and roadmap together. Leave Phase 6.4 conditional.

## Verification and review

These commands apply during authorized implementation. Before each runner invocation, follow [command effects](../local-testing.md#command-effects). Review changed executable inputs, imports, subprocesses and steps, then manually reconcile only reviewed fingerprints in [registry-data.json](../../scripts/verification/registry-data.json). Include fixture-only edits before the failing regression run. An audit failure is a blocker and cannot demonstrate the intended regression. Stop for unresolved audit findings. Never bypass the runner.

Use the standalone tooling check during iteration. It compiles verification types and runs the fixture body. Capture the failing assertion and corrected outcome. Inspect actual workspace recommendations separately, including unrelated Phase 6 paths. Resolve any exit 2 before relying on the affected evidence.

```powershell
corepack pnpm verify:checks -- run --check verify:tooling
corepack pnpm verify:checks -- plan --changed
```

On the retained executable state, run the root checks in order, finish the build before fixtures and batch the reviewed local checks. Root typecheck already compiles verification types. The batch covers planner and runner regressions, CI isolation, input evidence and documentation. Add affected checks identified during review under their owning procedures.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --check verify:tooling-fixtures --check verify:ci-policy --check verify:input-evidence --check verify:docs --check verify:coding-environment
git diff --check
```

Review staged, unstaged and new task contents, including links and semantic consistency. Treat implementation as L2 given the interaction of recommendation coverage, restricted effects and audit diagnostics. Obtain one independent whole-scope review of the retained behavior, validation evidence and compatibility. Verify corrections and record remaining blockers. No database, live or authenticated browser check is expected for this scope.

## Results

### Entry-point coverage

**Retain the correction.** At `65f247c` plus the local Phase 6 changes, the staged synthetic snapshot entry failed the reviewed tooling check with a missing reason before the fix. It passed after the finalizer. The fixed historical comparison used the two committed endpoints in step 1, independently of the local working tree. No recommended check ran as part of replay.

| Input | Before | Retained result |
| --- | --- | --- |
| 113 individual paths | 14 missing pairs | All 114 pairs present. Each original ID and reason sequence remained a prefix. Only missing owners were appended. |
| 59 paths | 79 IDs and 1,082 reasons, three exact owners | Same 79 IDs, 1,088 reasons, nine exact owners. Same four blocked, 20 unresolved and no catalog matches. |
| Catch-up | 15 IDs | 16 with only catch-up added. Acquisition DB remained the only blocked ID. |
| Shared file and parser | 75 and 16 IDs respectively | Unchanged, including all three parser rules and 15 fallback checks. |

### Compact output trial

**Keep the full output alone.** The temporary summary passed tooling fixtures. Two fresh read-only Codex readers received the same questions and sanitized JSON from the same corrected plans, without the previous conversation. A saw the full historical case followed by four summaries. B saw the summary first followed by four full plans. Both began with a raw read per case under the normal command output limit. Count each additional query against a file or cached result, even when one tool call covered several files.

| Input | Full / summary characters | Full / summary extra queries |
| --- | --- | --- |
| Historical range | 149,546 / 18,184 | 2 / 2 |
| Catch-up | 14,360 / 2,777 | 0 / 1 |
| Shared file | 76,672 / 9,715 | 1 / 1 |
| Parser | 18,827 / 4,676 | 0 / 1 |
| Manual choice | 16,864 / 3,080 | 0 / 1 |

Both readers recovered the baseline commands, direct owners, broad inputs, blocked effects, unresolved counts, fallback, catalog matches and manual procedure without a material error. Both inferred the range's exit status conditionally from unresolved coverage. The full range required two rereads after truncation. Its summary required two cached queries. Neither reader reran planning or fixtures. Comparable reading times were unavailable. The shorter view did not reduce broad-case lookups, and reader differences limit attribution. The trial did not meet the adoption rule. Removed its flag, cause tracking, presentation, fixtures and fingerprint changes. No second-domain lookup need emerged from this comparison. Defer expansion until a concrete maintenance question arises.

### Validation and review

The three changed audited inputs were `selection.ts`, `cli.ts` and `verify-verification-tooling.ts`. Reviewed their selection logic, imports and synthetic Git and CLI subprocesses before updating their hashes. No additional execution effects or audit scopes. Time spent on audit review was unmeasured. Standalone tooling ran on the failing fixture, the correction and the trial. Final validation covers the retained code and strengthened assertions. Workspace planning included existing Phase 6 documents and returned 75 local candidates and 26 blocked recommendations (nine disposable DB, one live read, four live writes and twelve unreviewed). None of the restricted checks ran. The general domain and tooling paths explain the broad selection. The affected local checks cover the CLI, selection consumers, evidence, CI policy and documentation.

Root lint, typecheck and build passed. The final batch passed tooling fixtures, CI policy, input evidence, documentation and coding environment checks. Author review covered task diffs, new documents, links and whitespace. The independent read-only review found no blocking issues and confirmed path-only scope, preserved ordering and restrictions, the three fingerprint changes and the trial decision. No commit, push or deployment was requested. Browser acceptance is inapplicable.
