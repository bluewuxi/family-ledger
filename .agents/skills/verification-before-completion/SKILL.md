---
name: verification-before-completion
description: Verify substantive completion claims against actual check results, current workspace inputs, and governing rules before reporting.
---

# Verification Before Completion

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry, [validation](../../../docs/project-workflow.md#validation) for required checks and [completion reporting](../../../docs/operations/project-workflow-procedures.md#completion-reporting) for reporting boundaries. This skill adds no extra approval or delivery gate.

## Evidence before claims

Before stating that work is complete, fixed or passing:

1. **Match each claim to actual results.** Cite the exact commands run, their exit status and the inputs/revision they covered. Reject speculation ("should pass") and stale results from prior revisions or pre-edit states.
2. **Reuse eligible evidence carefully.** Retain valid results for unchanged inputs and scope under [evidence currency](../../../docs/project-workflow.md#evidence-currency), while always running required final checks (`lint`, `typecheck`, `build` for code/build-input changes; `verify:docs` and `git diff --check` for docs/skills; affected focused checks). Never bypass a stale effect audit or blocked runner check.
3. **Verify requirement consistency.** Compare the completion claim, draft/plan prose and actual tests against the governing rule. A passing test that encodes a contradictory expectation cannot support completion.
4. **Inspect the full task scope.** Account for committed changes since the task base plus staged, unstaged and relevant untracked files. A clean working diff alone does not prove complete coverage.

## Report outcomes accurately

- Distinguish **passed**, **failed**, **blocked**, **pending** and **not applicable** explicitly. Never report unperformed, deferred or blocked checks as passed.
- Report **implementation**, **deployment** and **authenticated UI acceptance** (real login and five viewports when applicable) separately.
- State any remaining uncertainty, missing independent review or unverified client/runtime boundary plainly.
