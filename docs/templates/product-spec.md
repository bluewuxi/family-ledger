# <Domain> Specification

**Status:** Maintained product specification. Link historical implementation plans or release records only for provenance; do not treat them as current release procedures.

## Objective

State the domain responsibility and what questions or workflows this specification governs.

## Scope and exclusions

- **In scope:** Define the domain boundaries, account visibility and supported workflows.
- **Excluded:** State deferred capabilities and out-of-scope domains owned elsewhere.

## Cross-layer contracts

Link owning contracts rather than copying them: [Auth](../auth.md), [API](../api.md), [Data model](../data-model.md), [Time policy](../time-policy.md), [Frontend guidelines](../frontend-guidelines.md), [Local testing](../local-testing.md) and relevant operational runbooks.

## Rules

Define stable business, calculation, permission and data-integrity rules. Keep rule IDs (where cross-referenced) and externally linked headings intact.

## Observable behavior

Describe visible user behavior, error handling, edge cases and reporting semantics.

- **Discriminating example:** Include concrete inputs and exact expected results beside the rules they govern.
- **Failure case:** State invalid inputs, missing data, unauthorized access or concurrency conflicts and their observable outcomes.
- **Verification limits:** Distinguish what synthetic fixtures verify from what requires disposable databases, live operations or authenticated browser acceptance.

## Acceptance Criteria

### Business Acceptance Criteria

- State repeatable, observable business pass conditions, concrete numerical/date examples and explicit failure checks. Mark any known acceptance gap explicitly rather than inventing requirements.

### Applicable Global Acceptance Criteria

- Reference applicable global gates without copying procedures: [Validation](../../AGENTS.md#validation), [Review](../project-workflow.md#review), [Verification entry point](../local-testing.md#verification-entry-point), [Authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance) and [Completion reporting](../operations/project-workflow-procedures.md#completion-reporting).

## UI glossary *(omit if unused)*

Link the [shared UI glossary](../specs/ui-internationalization.md#ui-glossary) (and [financial glossary](../specs/ui-internationalization.md#financial-glossary) where applicable) first; list only domain-specific English-to-Simplified-Chinese terms here.
