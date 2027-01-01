---
name: grill-me
description: Stress-test a design or plan through dependency-ordered decision rounds when the user explicitly requests a deep challenge.
---

# Grill Me

Use only when the user explicitly asks for a deep design challenge (for example `/grill-me` or requesting to stress-test a design). Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry. Routine or already-specified work does not invoke this skill.

Repository workflow and maintained contracts govern authorization, validation and completion. This skill adds no mandatory subagent delegation, extra approval round or delivery authority.

## Work the decision frontier

1. **Research facts inline first.** Read the relevant codebase, contracts and existing decisions directly. Never ask the user for facts you can verify from repository files.
2. **Skip settled choices.** Reuse approved decisions, maintained contracts and clear constraints without reopening them.
3. **Group independent choices by dependency.** Present only the current frontier — material unresolved decisions whose prerequisites are already settled — in one numbered round. Defer downstream questions whose answers depend on an open frontier choice.
4. **Recommend one answer per question.** State the concrete trade-offs concisely and recommend the simplest sufficient option under [benefit and maintenance cost](../../../docs/project-workflow.md#benefit-and-maintenance-cost).
5. **Check requirement consistency.** Flag any contradiction between stated goals, rules and examples before settling downstream choices.

## Finish cleanly

Stop as soon as all material uncertainty is resolved. Summarize the settled decisions, open items (if any) and affected contracts proportionally. Do not force a separate confirmation ceremony or automatically transition into planning or implementation.
