---
name: writing-plans
description: Write a concise implementation plan when explicitly requested or when meaningful dependencies, cross-layer effects, or handoffs warrant one under the repository workflow.
---

# Writing Plans

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry and [workflow selection](../../../docs/project-workflow.md#workflow-selection) for planning scope. Reuse approved requirements and design decisions; surface material unresolved choices before planning their implementation. Routine bounded corrections need no retrospective plan.

Repository workflow and maintained contracts govern capability selection, authorization, validation, and completion. This skill adds no independent approval, delegation, commit, or delivery requirement. It works across coding clients using their available tools.

## Write a reviewable plan

Follow [documentation maintenance](../../../docs/project-workflow.md#documentation-maintenance). Save formal plans to `docs/plans/YYYY-MM-DD-<topic>.md`; update an existing plan in place for the same uncommitted scope.

Include only detail needed to implement and review the work:

- Explicit status, goal, authorized scope and non-goals.
- Links to the approved specification/design where one exists and affected maintained contracts; do not invent an approval or require a separate design document when the selected route does not need one.
- Chosen approach and the financial, date, permission or data-integrity constraints relevant to the change. For material complexity or control choices, capture the concrete benefit and lifecycle-cost trade-off under [benefit and maintenance cost](../../../docs/project-workflow.md#benefit-and-maintenance-cost), using the existing plan rather than a separate report.
- Small vertical tasks with concrete file paths, dependencies and interfaces where needed. For dependent tasks, state the completion condition and where verification evidence will be recorded in the existing plan or result.
- Acceptance criteria, exact verification commands and their coverage, required review, blockers and authorization boundaries. Keep disputed expectations or unresolved contradictions open in the plan rather than encoding them in executable assertions.

Select verification under [validation](../../../docs/project-workflow.md#validation) and the [verification entry point](../../../docs/local-testing.md#verification-entry-point). Prefer a focused failing-then-passing check for regression-prone business logic. Prose and styling use appropriate evidence rather than artificial unit tests. Code completion retains root lint, typecheck and build; UI changes retain applicable authenticated acceptance. Classify command effects before execution.

Do not add automatic per-task commits, branch/worktree menus, agent dispatch or live operations. If delivery is explicitly authorized, describe its separate gates using [delivery scope](../../../docs/operations/project-workflow-procedures.md#delivery-scope-and-workflow).

## Review and continue within scope

Check requirement coverage, dependency/interface consistency, concrete acceptance criteria and alignment with maintained contracts. Apply [review](../../../docs/project-workflow.md#review) where required; plan self-review does not replace independent review.

For a plan-only request, report the plan path, open decisions and checks, then stop. For an implementation request, continue the necessary authorized tasks after resolving any material decision or authorization boundary. Use inline execution by default for bounded or coupled work; delegation requires actual host support and user/applicable-skill authorization. Do not require the user to choose an execution method merely because a plan was written.
