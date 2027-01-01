---
name: requesting-code-review
description: Prepare a scoped whole-task review packet and resolve findings when independent review is required or requested.
---

# Requesting Code Review

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry and [review](../../../docs/project-workflow.md#review) for triggers and reuse rules. All changes receive author review. Independent review is required for L2/L3 effects, explicit requests or specific maintained contracts; ordinary L0/L1 work adds no default dispatch.

This skill adds no per-task review chain, recursive reviewer dispatch or delivery authority. Follow [delegation](../../../docs/project-workflow.md#delegation) before invoking a reviewer.

## Assemble one whole-scope review packet

Include all task changes since the recorded task baseline — committed changes, staged and unstaged diffs, and relevant untracked files (`BASE...HEAD` alone misses local work). Isolate task changes inside shared files without adopting or reverting unrelated edits.

Supply the reviewer with:
- Original user request, authorized scope and explicit boundaries.
- Starting branch, base SHA, current HEAD and work ownership.
- Applicable root-to-target instructions, maintained contracts and design/plan criteria.
- Exact validation commands run, actual results, coverage limits and known risks.

## Handle findings and missing capability

- Triage every finding against maintained contracts and actual behavior. Resolve material correctness, security, authorization or semantic-preservation issues before claiming completion.
- After fixes, verify the finding and affected behavior. Ordinary wording or receipt edits need focused author readback; changed permissions, enforcement logic, targets or unresolved material findings need focused independent follow-up.
- Author review never substitutes for required independence. If an independent reviewer is unavailable or blocked by host/authorization limits, record the gate as **pending** or **blocked** and continue only unaffected work.
- Record review scope, reason, findings and disposition in the existing plan or final report.
