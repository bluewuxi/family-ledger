# <Topic> Design

**Status:** Draft | Approved | Superseded (`YYYY-MM-DD`, Pacific/Auckland). *Design approval authorizes tracking per [Project Workflow](../project-workflow.md#issue-and-branch-checkpoints), not implementation or delivery.*

**Tracking:** Link the open GitHub issue once assigned, plus affected maintained product and cross-layer contracts.

## Objective

State the problem to solve and the intended outcome in one short paragraph.

## Scope and exclusions

- **In scope:** List the concrete behavior, tooling or documentation changes covered.
- **Excluded:** List explicit non-goals, deferred items and unchanged boundaries.

## Rules

State the proposed rules, constraints and ownership boundaries. Distinguish proposed changes from current maintained behavior. For boundaries, state the unit, reference point and count.

## Observable behavior

Describe what a user, caller or operator observes when the change succeeds and when it fails.

- **Discriminating example:** Give one concrete input and exact expected output that distinguishes the new rule from alternatives or current behavior.
- **Failure case:** State the exact invalid input, missing dependency or error state and the required rejection or fallback.
- **Verification limits:** State what isolated fixtures or static checks cannot prove (for example, live services, deployed schedules or authenticated UI).

## Significant alternatives *(omit if unused)*

Summarize viable alternatives considered, concrete benefit vs. maintenance cost under [Project Workflow](../project-workflow.md#benefit-and-maintenance-cost), and why the chosen option was selected.

## Contract impact *(omit if unused)*

List maintained product specs, API, data model, auth, time policy, operations or index entries that must be updated together when this design is implemented.

## Unresolved decisions *(omit if unused)*

Record open material choices or disputed examples that must be resolved before relying on them for implementation.

## Acceptance Criteria

*Use `Functional Acceptance Criteria` for tooling/workflow designs or `Business Acceptance Criteria` for product behavior.*

### Functional Acceptance Criteria

- List observable pass conditions and concrete failure examples. Do not substitute an implementation task list for observable acceptance.

### Applicable Global Acceptance Criteria

- Reference applicable repository-wide obligations without copying full procedures: [Project rules](../../AGENTS.md#validation), [Project Workflow](../project-workflow.md#review), [Local Testing](../local-testing.md#verification-entry-point) and [Completion Reporting](../operations/project-workflow-procedures.md#completion-reporting).

## UI glossary *(omit if unused)*

Link the [shared UI glossary](../specs/ui-internationalization.md#ui-glossary) first; list only document-specific English-to-Simplified-Chinese terms here.
