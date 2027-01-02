---
name: brainstorming
description: Explore material uncertainty in requirements or design before implementation, using the repository workflow and existing approved decisions.
---

# Brainstorming

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry and [workflow selection](../../../docs/project-workflow.md#workflow-selection) to determine whether design exploration is needed. Clear, bounded work can proceed directly; an explicit design-only request ends with the design result.

Repository workflow and maintained contracts govern capability selection, authorization, validation, and completion. This skill adds no independent approval, delegation, commit, or delivery requirement.

## Explore unresolved decisions

Read the affected maintained contracts before asking questions. Reuse approved decisions and current task context. Establish the desired outcome, success criteria, constraints and non-goals; distinguish established facts from proposals and isolate unresolved choices or contradictions between stated goals, rules and examples before proceeding.

Ask only questions that materially affect the work. Apply [benefit and maintenance cost](../../../docs/project-workflow.md#benefit-and-maintenance-cost) before narrowing options. For latency, identify which user actions are affected and which visible milestones are delayed. Base forecasts on evidence of removable delay. Reassess further work when goals are met. When multiple viable approaches remain, explain their concrete trade-offs and recommend one. Resolve material uncertainty or contract changes with the user before implementation. Reuse settled decisions without routine approval requests.

## Capture the result

Summarize the chosen approach, rationale, affected contracts and remaining decisions proportionally. A short conversation summary is enough for bounded work. Where a formal design is warranted, follow [documentation maintenance](../../../docs/project-workflow.md#documentation-maintenance) and use `docs/specs/YYYY-MM-DD-<topic>-design.md`, with explicit status and links to the affected contracts.

Use [writing-plans](../writing-plans/SKILL.md) only when meaningful dependencies, cross-layer effects or handoffs warrant a formal implementation plan under the selected route. Otherwise continue the authorized work. Design approval does not grant commit, push, deployment or live-data authority.
