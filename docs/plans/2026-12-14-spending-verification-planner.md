# Phase 3 spending import verification planner implementation plan

**Status:** Approved 2026-12-14. Implemented, validated and independently reviewed locally. Tracked in [issue #155](https://github.com/bluewuxi/family-ledger/issues/155).

**Goal:** Make spending import rules and evidence discoverable through path-based local planning while retaining the conservative baseline. See the [approved design](../specs/2026-12-14-spending-verification-planner-design.md), [spending contract](../specs/spending.md), [verification entry point](../local-testing.md#verification-entry-point), [review policy](../project-workflow.md#review) and [input evidence](../operations/coding-environment.md#opt-in-version-2-evidence).

## Scope and entry

Planning baseline is `fcb1e44ea35c3521f73e5a9ce3e905a9dffd02a4` on `codex/spec-driven-spending-plan`. Reconfirm branch, HEAD and staged, unstaged and untracked ownership before implementation. Preserve the local pilot commit and both approved documents. Reconcile any intervening changes under [task branches](../project-workflow.md#task-branches). Read [root](../../AGENTS.md) and [script instructions](../../scripts/AGENTS.md), the core workflow and relevant contracts before changes.

Limit changes to local planning, its regression fixtures, effect audit and documentation. Preserve the [catalog format](../specs/2026-12-14-spec-driven-spending-pilot-design.md#catalog-and-authority), check effects and all financial, date, access and import semantics. No check skipping, new execution mode, hosted policy change, shared data operation, browser interaction or delivery. No product or SQL edits. Keep the [prior pilot evidence](2026-12-14-spec-driven-spending-pilot.md#local-observations) separate from Phase 3 results.

## Implementation sequence

### 1. Capture selection behavior

- [x] In [verify-verification-tooling.ts](../../scripts/verify-verification-tooling.ts), compare ordinary selection with enriched planning on the same path arrays, registry, profile and explicit IDs. Start with the parser case below. Demonstrate the missing recommendation before implementing the change, subject to current audit review. Use synthetic path inputs so a real source edit cannot invalidate the effect audit during comparison.
- [x] Preserve the original plan for comparison. Assert check records, baseline commands, prior reasons and blocked IDs survive. Test repeated paths, several rules for one check and a check already selected explicitly. Use a small synthetic registry for failure cases and the checked-in registry for real paths. No mapped fixture may execute during these tests.

### 2. Expose validated catalog data once

- [x] Refactor [features.ts](../../scripts/verification/features.ts) to return either typed validated feature data or diagnostics. Preserve the existing diagnostic interface for [docs-cli.ts](../../scripts/verification/docs-cli.ts) and miniature fixtures. Share the fixed real ID inventory from [verify-docs-consistency.ts](../../scripts/verify-docs-consistency.ts) across planning and real inventory tests. Keep miniature catalogs independent and retain an independent assertion of the agreed set.
- [x] Verify corrupted JSON, coordinated rule removal, orphan markers, missing sources, invalid fragments, unknown checks and private or linked files. Fail the entire enrichment on any error. Ensure the returned data came from the validated read. Preserve the offline path restrictions and sanitized error messages.

### 3. Add path-based planning

- [x] Keep [selection.ts](../../scripts/verification/selection.ts) usable without filesystem access. Add a pure planning helper taking the ordinary selection, changed paths, registered checks and validated feature. Return the [approved output](../specs/2026-12-14-spending-verification-planner-design.md#matching-and-output). Deduplicate path and rule pairs and check IDs independently. Keep all existing fallback checks even when an exact match resolves the path. Avoid mutating registry objects or the comparison baseline.
- [x] In [cli.ts](../../scripts/verification/cli.ts), call the helper only for plan mode with changed or base paths. Reuse [cli-git.ts](../../scripts/verification/cli-git.ts) and registry validation. Load the documentation policy and catalog only after a clean registry check. Combine diagnostics, preserve failures and return exit 2 on unresolved paths or invalid metadata. Keep list, run and pathless planning independent of feature reads beyond existing audit validation.
- [x] Extend the temporary Git fixture to verify working, indexed, untracked, deleted, renamed and merge-base inputs. Exercise plan JSON and exit status through the CLI boundary with synthetic files and no check execution. Test a stale registry before feature loading, missing base, pure docs, empty change set, explicit selection and mixed sources. Preserve the runner's existing non-local rejection tests with zero process starts. Update [local testing](../local-testing.md#verification-entry-point) with examples, exit semantics and evidence limits.

## Acceptance and review

Use paths from [features.json](../../scripts/verification/features.json). Compare clean metadata unless a row specifies a failure. Check every displayed spec and manual fragment and the five related contract links.

| Input | Expected result beyond ordinary selection |
| --- | --- |
| `spendingCsvParser.ts` alone | DATE, PARSE and AMOUNT, one added `verify:spending`, all 15 core checks retained, unresolved count falls from one to zero |
| `spendingImportService.ts` | PREVIEW, VERSION, COMMIT and CANCEL, local spending plus blocked spending DB, correct per-rule reasons |
| Original redesign SQL | DUP and UNDO, blocked database evidence, no new executable database step |
| `statementCommit.ts` | RECOVERY links the standalone `file:apps/web/verify-interface-workflows.ts` check |
| `SpendingImportPage.tsx` and workspace separately | Page shows manual CHOICE only. Workspace also shows RECOVERY. Neither invents an automated CHOICE check |
| Shared spending DTO, then all catalog sources together | Broad shared selection survives. The full set yields twelve distinct IDs, with no missing mappings or duplicate path and ID pairs |
| Parser plus unrelated unknown file | Parser resolved, unknown path and fallback retained, exit 2 |
| Rename with stale catalog, then corrected catalog | Stale input disables enrichment. Corrected destination matches and former path retains ordinary handling |
| Spec, fixture and unrelated paths separately | No source matches. Existing selection and exit rules stand |
| Invalid metadata or audit | No partial matches or suppressed unresolved paths, sanitized diagnostic, exit 2 |

### Comparison results

The first parser-only CLI fixture reproduced exit 2 before enrichment. With the change, both working and indexed changes and the merge-base comparison returned exit 0. The following comparisons used synthetic path lists against the real registry with a current audit. Each retained the complete original check list, baseline commands, blocked IDs and prior reasons.

| Source | Unresolved before → after | Additional check IDs or manual evidence |
| --- | --- | --- |
| Parser | 1 → 0 | `verify:spending` once alongside the 15 core checks, with three distinct reasons |
| Import service | 1 → 0 | `verify:spending` and blocked `verify:spending-db` |
| Original redesign SQL | 1 → 0 | Blocked `verify:spending-db` |
| Recovery helper | 1 → 0 | `file:apps/web/verify-interface-workflows.ts` |
| Import page | 1 → 0 | Manual CHOICE only |
| Workspace | 1 → 0 | Manual CHOICE and `file:apps/web/verify-interface-workflows.ts` |
| Shared spending DTO | 0 → 0 | Blocked `verify:spending-db` plus manual CHOICE. Existing local coverage retained |

All 25 source and rule pairs across 11 paths reached the twelve pilot IDs. No misleading link or newly resolved unknown path was observed. The scratch rename disabled enrichment while stale. After correction the destination matched while the old name and an untracked unrelated file stayed unresolved, correctly returning 2. A multi-rule parser edit needs no new index. A rename still requires reviewing every affected catalog row, scoped input paths and effect fingerprints.

The actual Phase 3 changes contain only verification tooling and documentation. Both planning modes selected 101 checks including 26 blocked from runner execution, with no unresolved paths, matches or diagnostics. These broad recommendations are separate from the focused execution below. Neither the planner nor these comparisons establish spending behavior or live state.

### Review and limitations

Author review covered the working and index diffs, both new documents, synthetic subprocess arguments and registry inputs. The temporary CLI invokes only planning against a scratch Git repository. The real comparison reads maintained sections and fixture markers and checks source metadata. Both tooling entries include the validator and its dependencies. Registry contracts and the existing trees cover the documentation, web, shared and API inputs. The tooling input definition explicitly includes both SQL files. Review these lists with future catalog changes. Whole-workspace fallback and non-local execution restrictions remain in force.

Independent L2 review found that an unreadable audit input could prevent an otherwise usable baseline from being returned. The CLI now distinguishes an unavailable registry from an audit read failure. The latter preserves recommendations and unresolved paths with an empty match list, sanitized diagnostic and exit 2. Independent follow-up confirmed the correction and regression coverage. No material findings remain.

The pilot improves lookup precision while preserving broad selection. It still requires current effect reviews for audited sources, and an obsolete rename endpoint can require manual assessment. Keep this bounded to spending imports until another domain shows a concrete discovery gap.

### 4. Review effects and validate

- [x] Throughout implementation, inspect changed imports, runtime reads, scratch files and subprocesses before updating reviewed hashes in [registry-data.json](../../scripts/verification/registry-data.json). Cover both tooling entries, both docs entries and any other affected checks. Review [input coverage](../../scripts/verification/inputs.ts), including policy, catalog, mapped paths and contracts. Preserve conservative workspace fallback if dependencies cannot be bounded. No automatic refresh, direct bypass or relaxed fingerprints. Record blocked and unstarted checks separately.
- [x] Use the reviewed runner for focused iteration. Inspect actual baseline recommendations separately from the synthetic comparisons. Use the recorded baseline below if still applicable. Classify unresolved paths individually. Never count exit 2 as a passing check.

```powershell
corepack pnpm verify:checks -- list
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- plan --base fcb1e44ea35c3521f73e5a9ce3e905a9dffd02a4
```

- [x] Run final integration checks in order, expanding only for affected dependencies. The coding-environment and input-evidence fixtures also consume selection. The CI policy fixture protects the separate hosted boundary.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --check verify:docs-tests --check verify:docs --check verify:tooling-fixtures --check verify:input-evidence --check verify:coding-environment --check verify:ci-policy
git diff --check
git diff --cached --check
```

- [x] Perform author review and one independent whole-scope L2 review of selection, diagnostics, effects, audit currency and evidence. Inspect all working, index and new files against the baseline. Record the comparison matrix results, review disposition, maintenance cost and outstanding limitations here before recommending expansion. If the design loses baseline coverage or obscures unresolved paths, stop expansion and retain the Phase 1 and 2 pilot. Any rollback should remove only Phase 3 changes and reconcile audits before rechecking.

Root lint, typecheck and build passed in sequence, followed by all six checks above. The earlier lint failure on error handling was corrected before the successful run. Registry listing returned 106 checks. Both path plans exited 0. All 37 design and plan links resolved and both Git whitespace checks passed. Deployment was outside scope and authenticated visual acceptance was inapplicable under [completion reporting](../operations/project-workflow-procedures.md#completion-reporting). Delivery scope is limited to a local task-branch commit. No push or deployment.
