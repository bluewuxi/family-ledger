---
name: systematic-debugging
description: Investigate uncertain causes of defects, test failures, or incorrect outcomes with scoped evidence before selecting a fix under the repository workflow.
---

# Systematic Debugging

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry. [Workflow selection](../../../docs/project-workflow.md#workflow-selection) governs investigation depth and [hotfix admission](../../../docs/project-workflow.md#admission-and-escalation) governs bounded contract-restoring fixes. A diagnosis-only request stays read-only and ends with findings.

Repository workflow and maintained contracts govern capability selection, authorization, validation, and completion. This skill adds no independent approval, delegation, commit, or delivery requirement.

## Establish the failing path

- Identify the symptom, expected maintained contract, affected inputs/environment and impact. Read relevant errors and recent changes.
- Prefer an existing isolated fixture or synthetic reproduction. When reliable reproduction is unavailable or would require unauthorized effects, record the limitation and distinguish confirmed evidence from hypotheses; continue safe source analysis.
- Trace the relevant data/control flow and compare it with a working path. Inspect only implicated layers, expanding when evidence points across a boundary.
- Use existing evidence first. Add minimal local diagnostics only within the authorized scope, preserving secret redaction and data protection. Investigation does not authorize production logging changes, shared-data writes or bypassing real user login.

## Test the explanation

State one concrete hypothesis at a time and test it with the smallest safe diagnostic or isolated change. Where practical, change one variable and record the evidence that supports or rejects the hypothesis in existing task notes or the result. Avoid layering speculative fixes. Repeated failures are a reason to revisit assumptions and architecture, rather than continue patching symptoms.

Before implementing a correction, establish evidence for the cause and affected scope. If uncertainty remains material, report it and investigate further or resolve the relevant decision. A request to diagnose alone does not authorize a patch.

## Correct and verify when authorized

Choose the bounded hotfix route only after its admission conditions hold; use the owning design or operator route for broader contract changes, migrations or repairs. Effect-specific operational authorization remains separate.

Capture the original failure with a focused regression check or suitable reproduction, then apply the smallest justified correction. Prefer failing-then-passing checks for business logic; prose/styling use appropriate evidence. Use [reviewed verification](../../../docs/local-testing.md#verification-entry-point) and classify effects before running commands.

Code completion retains `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build` and affected focused checks. Read-only analysis needs evidence review; documentation-only changes use semantic, consistency, link and diff checks. Preserve required independent review and applicable real-login/UI acceptance under the repository contracts.

Report cause, correction if made, evidence, remaining uncertainty and blocked checks under [completion reporting](../../../docs/operations/project-workflow-procedures.md#completion-reporting). A blocked reproduction or unperformed check is never a pass; implementation, deployment and visual acceptance remain separate outcomes.
