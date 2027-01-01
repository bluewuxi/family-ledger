---
name: sync-specs
description: Sync verified changes to maintained specs at feature closeout or on request. Preserve history and flag conflicts.
---

# Sync Specs

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry and [documentation maintenance](../../../docs/project-workflow.md#documentation-maintenance) for ownership rules. Use `sync-specs` on request or when a completed feature or refactor may have changed a maintained contract, after focused implementation checks and before final verification and review.

This method is optional and works with or without a formal plan. Skip it for internal refactors or restoring fixes with no contract impact. An explicit audit or review request stays read-only and reports differences without editing. It adds no automatic skill chain, archive folder, bulk cleanup, commit, issue closure, publication or deployment authority.

## Inspect task-owned changes

Inspect task-owned committed, staged, unstaged and relevant untracked changes against the task base. Reuse approved intent and current test evidence. Limit reading to affected sections; use [writing-specs](../writing-specs/SKILL.md) only when formal authoring is warranted.

Compare the approved intent, complete task diff and current verification evidence with affected maintained sections. Identify added, changed, renamed and removed rules. Apply only authorized, verified differences. Preserve unrelated rules, exceptions, stable identifiers and working links. If owners already agree, leave them unchanged.

## Resolve conflicts and update owners once

- **Resolve differences:** A passing test can encode a defect. If intent, implementation and evidence disagree, preserve the governing rule, flag the discrepancy and keep the affected criterion pending. Continue independent verified changes. Never promote planned, deferred or unsupported behavior to current behavior.
- **Update each owner once:** Reconcile observable behavior, examples, failure cases and business or functional acceptance in the maintained spec. Update affected API, data, auth, time or operational contracts at their owners, then repair [docs/specs/README.md](../../../docs/specs/README.md) and inbound links. Use the existing plan or diff as input, with no separate delta file.
- **Register a new product domain:** Use [product-spec.md](../../../docs/templates/product-spec.md), link the owner and its acceptance section from [docs/specs/README.md](../../../docs/specs/README.md), add the path to both `maintained` and `productSpecs` in `scripts/verification/docs-policy.json`, add it to `expectedProductSpecs` in `scripts/verify-docs-consistency.ts`, and review changed inputs and effects before updating only affected fingerprints in `scripts/verification/registry-data.json`. If the task excludes tooling edits, report the outstanding registration and leave it pending.

## Archive in place and verify

- **Archive in place:** Consolidate superseded draft instructions and record outcomes, deferred items and verification limits in the existing plan or report. Preserve dated designs, committed plans and release evidence at stable paths. For a superseded plan, retain history and link its replacement. Remove redundant task-owned temporary drafts only when cleanup is authorized and no unique evidence or references remain; otherwise retain them and report needed cleanup.
- **Verify final state:** Recheck meaning, links (`corepack pnpm verify:checks -- run --check verify:docs`), whitespace (`git diff --check`) and affected evidence after edits. Report changed owners or no change, unresolved discrepancies and retained history.
