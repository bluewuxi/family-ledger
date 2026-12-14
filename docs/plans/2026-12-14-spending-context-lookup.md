# Phase 4 spending import context lookup implementation plan

**Status:** Approved 2026-12-14. Implemented and validated locally. Independent review complete.

**Goal:** Use the [read-only context mode](../specs/2026-12-14-spending-context-lookup-design.md) for the existing spending pilot to locate a governing rule, relevant sources and evidence before an edit, without manufacturing a Git change.

**Governing contracts:** [Workflow](../project-workflow.md#workflow-selection), [local verification](../local-testing.md#verification-entry-point), [spending](../specs/spending.md), [catalog integrity](../specs/2026-12-14-spec-driven-spending-pilot-design.md#integrity-and-failure-behavior), [planner behavior](../specs/2026-12-14-spending-verification-planner-design.md#failure-and-authority) and [evidence currency](../operations/coding-environment.md#opt-in-version-2-evidence).

## Baseline and boundaries

The local task branch `codex/spec-driven-spending-plan` and `test` shared `1cc5ce5a938f632435a81716ae272242d996a351` at planning entry. The [Phase 3 comparisons](2026-12-14-spending-verification-planner.md#comparison-results) and [successful TEST run](https://github.com/bluewuxi/family-ledger/actions/runs/49160745928) cover the prior implementation. On the clean branch, the existing changed-path plan exited 0 with no matches. These observations provide a comparison point only.

Implementation started on the same [task baseline](../project-workflow.md#task-branches) with only the two approved Phase 4 documents untracked and no index or tracked edits. Read [root instructions](../../AGENTS.md), [script instructions](../../scripts/AGENTS.md), the applicable workflow sections and the contracts above. Recheck drift before reusing this evidence.

Use the existing package command and validated data. No new catalog rows, product or SQL changes, task handoff writes, client configuration, CI policy, authorization or execution changes. The lookup must leave the meaning of money, dates, privacy, duplicate choices and login unchanged. Do not run database checks, upload statements, contact services or modify shared data to validate this feature.

## Implementation sequence

### 1. Establish the lookup contract in fixtures

- [x] Extend [verify-verification-tooling.ts](../../scripts/verify-verification-tooling.ts). Reuse the scratch repository setup in `plannerCliFixture` and keep its plan assertions. Factor the fixed CLI invocation so tests can explicitly choose `plan` or `context` without a shell. Use the real registry comparison in `comparePlans` for the genuine pilot relationships.
- [x] Start with a failing clean-tree DATE query under the reviewed runner. Capture the unsupported-mode failure before adding the missing behavior, subject to current audit review. Test the CLI with and without `--json`. Assert the entire successful payload and empty error payloads from the [result contract](../specs/2026-12-14-spending-context-lookup-design.md#result-contract).
- [x] Use synthetic throwing fixture entries and an observable sentinel inside the scratch directory to detect accidental execution. Compare files before and after, including untracked and ignored task state. Exercise lookup outside a Git repository with otherwise valid synthetic metadata and again with unrelated dirty files. Results must be independent of Git state. Keep fixture-generated files and cleanup inside its owned temporary directory.

### 2. Resolve selectors against validated records

- [x] Add a small pure lookup helper in [context.ts](../../scripts/verification/context.ts). Accept a discriminated selector, a validated `SpendingFeature` and the relevant [registry check fields](../../scripts/verification/registry.ts). Use [path helpers](../../scripts/coding-environment/paths.ts) for lexical validation only. Keep selector strings out of filesystem calls.
- [x] Match exactly one feature, requirement or source. Project the selected rules, complete source arrays, spec fragments, contract links and optional manual references. Collect unique checks by ID and expose only ID, effect and entry points. Order by ordinal ID without mutating the feature or registry. Preserve the per-rule check order. Avoid a second index, parsing normative prose or returning the registry's executable steps.
- [x] Compare all 11 source queries with [Phase 3 matches](../../scripts/verification/selection.ts) for the same paths. Check the intersection of the two output shapes, then verify the extra source and entry-point information against the owners. Do not build an ordinary verification plan to answer a context query.

### 3. Connect the CLI and document usage

- [x] In [cli.ts](../../scripts/verification/cli.ts), route `context` immediately after reading the mode and before generic argument handling. Parse the [selector grammar](../specs/2026-12-14-spending-context-lookup-design.md#interface) and return after printing one JSON response. Keep invalid context arguments out of the existing generic exception formatter, which can include supplied text.
- [x] For valid input, load and validate the registry, then use [loadPlanningFeature](../../scripts/verification/features.ts) once. Stop on the first failing gate. Catch read and parse exceptions at their stage and use the fixed diagnostic codes. On no match or failure, exit 2 with no data rows or raw exception output. Never call Git discovery, the runner or task evidence persistence from this branch.
- [x] Update [local testing](../local-testing.md#verification-entry-point) with the supported examples, failure meanings and separation between lookup, planning and verification. Add one optional discovery link in the [documentation map](../README.md#maintained-sources). Preserve ordinary file search. Avoid a required bootstrap command, changes to skills or adapters, and modifications to existing modes.

## Acceptance matrix

| Case | Required observation |
| --- | --- |
| Feature | Exactly 12 unique rules, 11 distinct sources, 25 rule/source pairs, five contracts and three unique check records. No duplicate check descriptors. |
| DATE and parser | DATE returns parser and validator plus `verify:spending`. The parser returns AMOUNT, DATE and PARSE in that order. Forward and reverse references agree. |
| Workspace and helper | Workspace returns CHOICE and RECOVERY. The helper returns only RECOVERY with `file:apps/web/verify-interface-workflows.ts`. |
| CHOICE, PREVIEW and UNDO | Manual-only, mixed local/database and database-only results retain their distinct evidence. No SQL runs and no new runner eligibility appears. |
| Exact matching | Slash and Windows separators agree. Reject wrong case, ambiguous basenames, unrelated paths, globs, URLs, traversal, absolute, linked and private paths. Never open the supplied path. |
| Bad grammar | Missing, repeated, mixed, unsupported or empty selectors fail before repository reads. Context flags remain invalid in existing modes. |
| Failure precedence | A stale audit plus a corrupt catalog reports registry failure. With a clean synthetic registry, missing or malformed catalog data, broken fragments, missing markers or coordinated rule removal report feature failure. Unknown valid selectors report no match only after validation. |
| Isolation | Sentinel remains absent. No task or result files appear. Diagnostics and stdout/stderr omit a synthetic private input marker, source bodies, raw malformed JSON, stack traces and executable commands. |
| Compatibility | Existing list, pathless plan, changed/base plan, explicit checks, core membership, non-local rejection, audit failures, CI selection and handoff evidence tests still pass. |

### 4. Review effects and verify

- [x] Before each affected check, review changed files, imports, scratch writes and child invocations. Reconcile manually reviewed fingerprints in [registry-data.json](../../scripts/verification/registry-data.json), including the new helper and both tooling entries. Inspect the four entries that currently list `cli.ts` in their audit files. Distinguish actual runtime consumers from shared guards. Preserve `verify:checks` as a non-runner entry and leave commands, effects, deadlines and profiles unchanged. Never bypass the runner or automatically refresh hashes.
- [x] Confirm [scoped input coverage](../../scripts/verification/inputs.ts) for both scoped checks, including the scripts tree, registry, policy, contracts, markers and mapped paths. Retain whole-workspace fallback wherever coverage is uncertain. Reuse existing validation fixtures for integrity rules and add focused assertions for context-specific behavior.
- [x] Use the following reviewed commands for discovery and iteration. Reconcile any changed baseline first. Classify unresolved paths and blocked checks separately. Planning exit 2 is never a passing plan.

```powershell
corepack pnpm verify:checks -- list
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- plan --base 1cc5ce5a938f632435a81716ae272242d996a351
corepack pnpm verify:checks -- run --check verify:tooling-fixtures
```

- [x] After implementation, run the three examples in the design and check the acceptance matrix. On the final executable state, run these integration checks in order. Add focused coverage for any newly affected dependency.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --check verify:docs-tests --check verify:docs --check verify:tooling-fixtures --check verify:input-evidence --check verify:coding-environment --check verify:ci-policy
git diff --check
git diff --cached --check
```

- [x] Perform author review and one independent whole-scope [L2 review](../project-workflow.md#review) for the shared verification entry point, error handling, audit and execution boundaries. Include actual branch-range, working, staged and new files and validation evidence. Record findings and disposition here. Report blocked checks separately from unstarted ones. Preserve [completion reporting](../operations/project-workflow-procedures.md#completion-reporting).

## Evaluation and stop conditions

The manual and CLI comparisons used the same workspace based on `1cc5ce5`. Each manual route required two metadata lookups, one in the catalog and one in the registry, joined by check ID. Each query supplied both sets of references with no further metadata lookup. Both routes still require reading the governing text and locating each assertion by its marker.

| Question | Query | Observed references |
| --- | --- | --- |
| Which code and assertions govern the BNZ date? | `--requirement SPEND-DATE-001` | [DATE](../specs/spending.md#spend-date-001) links the [parser](../../apps/api/src/services/spendingCsvParser.ts) and [validator](../../apps/api/src/services/spendingValidation.ts) to `verify:spending`. The DATE marker in [verify-spending.ts](../../scripts/verify-spending.ts) was at line 72. The parser query also returned AMOUNT and PARSE. |
| What governs workspace choices? | `--source apps/web/src/components/spending/SpendingImportWorkspace.tsx` | [CHOICE](../specs/spending.md#spend-choice-001) points to [manual acceptance](../local-testing.md#isolated-import-and-drawer-acceptance) with no automated checks. Only [RECOVERY](../specs/spending.md#spend-recovery-001) points to the [standalone fixture](../../apps/web/verify-interface-workflows.ts) at line 7. |
| How is undo isolation verified? | `--requirement SPEND-UNDO-001` | [UNDO](../specs/spending.md#spend-undo-001) maps to [supabase/migrations/20260926090000_redesign_spending_imports.sql](../../supabase/migrations/20260926090000_redesign_spending_imports.sql) and only `verify:spending-db`. The [disposable fixture](../../scripts/verify-spending-db.ts) marker was at line 366. No SQL ran. |

All five example and comparison queries succeeded. The feature query returned 12 rules, 11 sources, 25 pairs, five contracts and three unique checks. The 11 source lookups agreed with Phase 3 on all pairs. No required reference was missing. All five contracts appear even on a narrow query, so use each rule's own evidence links. In the scratch rename, the old mapping blocked lookup until the existing catalog was corrected. The new path then matched and the old key returned `no-match`. No second index needed updating.

Keep the mode optional for spending imports. The comparison demonstrates fewer manual joins. It does not measure time saved or establish demand in other domains. Stop and correct any leak, implied execution, audit bypass or regression before acceptance. An authorized rollback would remove only Phase 4 routing, helper, fixtures and guidance, reconcile the reviewed metadata and rerun affected checks.

## Validation and review

The clean DATE fixture first failed with CLI exit 2 before routing existed and then passed with exit 0. The expanded tooling fixtures passed, including malformed input, audit precedence, hard-linked source rejection, missing markers and coordinated removal. The same DATE response was observed outside Git and on clean and dirty trees. Neither the execution sentinel nor task output appeared.

Both tooling entries audit the new helper. The coding-environment and input-evidence fixtures retain the shared CLI guard and do not invoke context. The scoped inventories include the scripts tree, shared audit inputs and contracts. Tooling fixtures also cover the mapped migrations explicitly. Coding-environment fixtures do not read those migrations. Commands, classifications, deadlines, core membership and fallback rules are unchanged.

The inventory listed 106 checks. Both changed and base plans exited 0 with 101 recommendations, no unresolved paths and no diagnostics. Each plan blocked the same 26 entries from runner execution, comprising nine disposable database checks, one live read, four live writes and twelve unreviewed entries. The remaining recommendations outside the six selected checks were outside this validation scope.

Author review and independent L2 review covered the empty branch range and index, five modified files and three new files. Independent review identified one medium issue. An unavailable helper could expose the module path through generic error handling. The CLI now protects the dynamic import and emits a fixed registry diagnostic. The reviewer confirmed the fix and the isolated partial-checkout test with and without `--json`. No findings remain open.

Lint, typecheck, build and the six selected checks above passed on the final executable changes. No selected check was blocked or left unstarted. The missing-helper regression passed in both forms. The design example, links, acceptance matrix and staged and unstaged whitespace checks were reviewed.

No commit, push, deployment or domain expansion is in scope. Visual acceptance is inapplicable to this CLI-only change.
