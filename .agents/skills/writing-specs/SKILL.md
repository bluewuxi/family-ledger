---
name: writing-specs
description: Author or materially revise a formal design or product specification using repository templates, ownership rules, and acceptance checks.
---

# Writing Specs

Use [ledger-workflow](../ledger-workflow/SKILL.md) for project entry and [workflow selection](../../../docs/project-workflow.md#workflow-selection) to confirm a formal specification is warranted. Routine bounded repairs need no specification document.

Repository workflow and maintained contracts govern authorization, validation and completion. This skill adds no approval gate, automatic planning step or delivery authority.

## Locate owners and select one template

Check [Product Specifications Index](../../../docs/specs/README.md) and [Documentation Map](../../../docs/README.md#maintained-sources) first so each rule keeps one maintained owner.

- **New proposal or change rationale:** use [design-spec.md](../../../docs/templates/design-spec.md) and save to `docs/specs/YYYY-MM-DD-<topic>-design.md`.
- **Maintained product behavior:** use [product-spec.md](../../../docs/templates/product-spec.md) at `docs/specs/<topic>.md`.

Load only the applicable template. Omit unused optional headings. Use English prose, link shared glossaries first and place local terms in a final `UI glossary`.

## Verify rules, consistency and acceptance

- Distinguish proposed behavior from current maintained rules. Do not silently supersede a maintained contract.
- **Requirement consistency:** Derive each expected outcome from the stated goal and governing rule before accepting an example or assertion. For boundary rules, state the unit, reference point and count. If an example contradicts the proposal, flag the conflict, recommend a correction and keep the disputed expectation open rather than encoding it.
- Include a discriminating example, concrete failure case and verification limits for material behavior.
- Under `Acceptance Criteria`, include `Business Acceptance Criteria` (product) or `Functional Acceptance Criteria` (tooling/workflow) plus `Applicable Global Acceptance Criteria` by reference. Never substitute an implementation task list for observable acceptance.
- Identify all affected cross-layer contracts and [docs/specs/README.md](../../../docs/specs/README.md) updates required when the change is implemented.

## Finish within scope

For a design-only request, report the specification path, open decisions and required checks, then stop before planning or implementation.
