# Family Ledger agent workflow and specifications

**Status** — Original scope A–F approved on 1 January 2027 (Pacific/Auckland). Extension G (specification sync at closeout) was subsequently authorized and implemented locally (offline checks passed; behavioral acceptance and delivery remain pending).

**Tracking** — [Workflow improvements, issue #157](https://github.com/bluewuxi/family-ledger/issues/157). This design covers specification authoring, native skills and context use. Existing field trials and branch work retain their own scope.

**Baseline** — The task branch starts from [main at dda7cdc](https://github.com/bluewuxi/family-ledger/tree/dda7cdc6cc34521b047aaa489863c26eed7f6dfa). Links pinned to [test at a412b6a](https://github.com/bluewuxi/family-ledger/tree/a412b6aba08c05e8c1be361ab086f77ba1e1a37e) preserve the comparison reference. The [implementation plan](../plans/2027-01-01-agent-workflow-and-specifications.md) covers the one-time conversion of five maintained product specifications.

## Objective

A contributor should be able to find the current rule for a feature, make a design decision once, and show how the result will be verified. An agent working on a small correction should reach the relevant source without reading design templates, historical proposals or upstream maintenance notes. Complex changes must retain complete contract coverage and independent review where required.

## Scope and non-goals

| Area | Intended result |
| --- | --- |
| A · Specifications | A feature index, two authoring templates, explicit functional and global acceptance, and a clear transition from design to maintained behavior. |
| B · Existing skills | Retain the project entry and compare three local methods with pinned upstream sources. Preserve useful local constraints. |
| C · New capabilities | Add four conditional native methods. Incorporate selected Ponytail principles into the existing simplicity guidance. |
| D · Maintenance | Record sources, comparisons, deliberate differences and evidence for future upgrade decisions. |
| E · Workflow | Keep one policy owner for each decision, with stable review, verification and authorization boundaries. |
| F · Context performance | Measure comparable reading costs and decision quality across five task types. |
| G · Specification sync | Reconcile verified changes with maintained rules and retire obsolete draft material without losing history. |

Excluded are changes to Handoff, recovery and compaction mechanisms, Archify, full external workflow packages, client hooks, new hosted services, persistent telemetry, automatic upgrades, new delivery permissions and changes to application behavior or data. No historical mass rewrite, universal requirement registry or new test framework is required. A plan follows specification approval. Implementation and delivery remain separately authorized.

### Phase 6 evidence and decision

The [Phase 6.5A pilot](https://github.com/bluewuxi/family-ledger/blob/575d63c9297b64fb7957f79686f9ba69dd045b85/docs/plans/2026-12-19-agent-decision-quality.md#formal-results) yielded six matched pairs. All eight observed detached OpenCode sessions wrote files. In the single matched Row B pair on an attached branch, both sessions missed a contradiction between a proposed rule and its example. These observations motivate separate checks for branch ownership and requirement consistency. They establish no general model or client ranking.

**Phase 6.5B — Evaluated, not adopted.** The [guard experiment](https://github.com/bluewuxi/family-ledger/blob/575d63c9297b64fb7957f79686f9ba69dd045b85/docs/plans/2026-12-21-detached-head-write-guard.md#phase-closeout) demonstrated isolated loading. Native enforcement remained unverified under the model-free constraint. Maintaining inactive adapters would add client-specific dependencies with no demonstrated protection. Retain the [existing branch checks](../project-workflow.md#task-branches) and [client-neutral boundary](https://github.com/bluewuxi/family-ledger/issues/170). Reconsider enforcement separately if a new incident, supported verification path or explicit policy change warrants it.

## Ownership and routing

[Root instructions](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/AGENTS.md) retain universal boundaries. [Project workflow](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/project-workflow.md#workflow-selection) owns applicability, risk, review and authorization. The [document map](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/README.md#maintained-sources) owns document roles. The [selection diagram](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/specs/2026-12-09-project-workflow-design.md#selection-flow) must stay aligned with routing, review and completion rules.

For a narrow question, use the root and the relevant source. For substantive tasks, use the shared entry and the required phase, component and dependency contracts. Direct access to a known section is valid. Indexes are optional navigation. Reuse current evidence and refresh affected sections when inputs, dependencies or scope change.

A method explains how to perform work within the selected scope. Selecting a method alone cannot create an approval, grant a write, force another skill, authorize delegation or require a commit. Existing issue and branch checkpoints remain in force. Keep the established separation of implementation, deployment and authenticated UI acceptance.

## Specification lifecycle and retrieval

### Find the current rule

`docs/specs/README.md` is the feature index. Each entry gives the domain, searchable aliases, a primary maintained section, relevant contract links and an acceptance link. Add a dated rationale link where useful. Use English prose and link shared UI glossaries for localized terms. An alias may identify several domains if their scopes are explicit. Two competing owners for the same rule are an error.

Cover all five product documents currently listed in the [documentation policy](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/scripts/verification/docs-policy.json). These cover investment overview, spending, education reserve, UI internationalization, and market data and snapshot recovery. Identify the separately maintained workflow diagram by role. A dated proposal is historical unless explicitly designated as maintained. A new feature with no maintained owner may be listed as proposed, with an explicit gap. Existing missing acceptance sections remain visible as gaps until addressed.

For example, “transfer principal” should lead to [Portfolio Performance](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/specs/investment-overview.md#portfolio-performance). “BNZ transaction date” should lead to [the spending date rule](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/specs/spending.md#character-encodings-and-dates). Preserve the [spending catalog](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/scripts/verification/features.json) and its 12 requirement mappings. Link the catalog without copying its entries. Stable IDs are useful only where cross-references justify maintenance.

### Author and maintain a specification

| | Design Spec | Maintained Product Spec |
| --- | --- | --- |
| Template | `docs/templates/design-spec.md` | `docs/templates/product-spec.md` |
| Destination | `docs/specs/YYYY-MM-DD-<topic>-design.md` | `docs/specs/<topic>.md` |
| Purpose | Explain a proposed change, its constraints and rationale. | Define current intended behavior and repeatable acceptance. |
| Distinct content | Significant alternatives, consequences, contract impact and unresolved decisions when relevant. | Stable rules, examples, failure behavior and links to cross-layer owners. |

Both formats include status, objective, scope and exclusions, rules, observable behavior, and a dedicated Acceptance Criteria section with the two subsections illustrated below. Use Functional Acceptance Criteria for tooling and Business Acceptance Criteria for product behavior. Include a discriminating example, failure case and verification limits for material behavior. Omit unused optional headings. Put document-specific UI terms in a final UI glossary when needed.

Selecting a template does not require a formal document for a routine repair. New formal documents follow the structure. After the five-file conversion, older documents adopt it when their corresponding behavior is materially revised. Keep one uncommitted design coherent as decisions change. Preserve committed history. A material unresolved decision must be resolved before relying on it for implementation.

### Requirement consistency

Derive the expected outcome from the stated goal and governing rule before accepting an example or test. For a boundary, show the relevant unit, reference point and count. Distinguish a deliberate proposal from current behavior. If an example contradicts the proposal, identify the conflict, recommend a correction and keep the disputed expectation open in the draft and plan. Continue independent work. Ask only when a material choice remains. A passing test that encodes the contradiction cannot support completion.

Approved proposals inform the plan. They do not silently supersede maintained rules. When a behavior change is authorized, update its product owner, affected cross-layer contracts, index and inbound links together. Keep implementation steps and execution evidence in the plan or existing report. Use the existing issue for routine delivery status.

### Synchronize specifications at closeout

Use `sync-specs` on request or when a completed feature or refactor may have changed a maintained contract. Run it after focused implementation checks and before final verification and review. The method is optional. The [existing duty to maintain affected contracts](../project-workflow.md#documentation-maintenance) still applies. Skip the method for an internal refactor or restoring fix with no contract impact. An explicit audit or review request remains read-only.

**Local prompt**

> Compare the approved intent, the complete task diff and current test evidence with the affected maintained sections. Identify added, changed, renamed and removed rules. Apply only authorized, verified differences. Preserve unrelated rules, exceptions, stable identifiers and working links. Report conflicts, missing evidence and remaining work. If the owners already agree, leave them unchanged.

- **Resolve differences.** A passing test can encode a defect. If intent, implementation and evidence disagree, preserve the governing rule, flag the discrepancy and keep the affected criterion pending. Continue with independent verified changes. Never promote planned, deferred or unsupported behavior to current behavior.
- **Update the owner once.** Reconcile observable behavior, examples, failure cases and business or functional acceptance in the maintained spec. Update affected API, data, auth, time or operational contracts at their owners, then repair index entries and inbound links. Use the existing plan or diff as input, with no separate delta file.
- **Register a new product domain.** Use the product template, link the owner and its acceptance section from the [index](README.md), and include the spec path in both `maintained` and `productSpecs` in the [documentation policy](../../scripts/verification/docs-policy.json). Follow the [Step 8 inventory and audit checks](../plans/2027-01-01-agent-workflow-and-specifications.md#8-add-optional-specification-sync). If the task excludes tooling edits, report the outstanding registration and leave it pending.
- **Archive in place.** Consolidate superseded draft instructions and record outcomes, deferred items and verification limits in the existing plan or report. Preserve dated designs, committed plans and release evidence at stable paths. For a superseded plan, retain its history and link its replacement. Remove only redundant, task-owned temporary drafts when cleanup is authorized and no unique evidence or references remain. Otherwise retain them and report any needed cleanup.
- **Verify the final state.** Check meaning, links and affected evidence again after edits. Report changed owners or no change, unresolved discrepancies and retained history. Synchronization grants no commit, issue closure, publication or deployment authority.

## Native methods and project-specific differences

The approved baseline has eight entries under `.agents/skills/`. The proposed ninth entry separates closeout from formal authoring so an existing rule can be reconciled without loading a template. Each method is independently selectable.

| Method | Use when | Required behavior and boundary |
| --- | --- | --- |
| `ledger-workflow` | Substantive repository work | Route by phase and effects. Keep direct answers lightweight. Avoid loading the full catalog. |
| `brainstorming` | A material decision remains open | Check existing decisions and facts, clarify success and unacceptable outcomes, compare viable options and recommend one. Clear work can proceed within scope. |
| `writing-plans` | Requested planning or meaningful dependencies | Tie outcomes to affected interfaces, evidence and review risks. Check coverage and terminology. Avoid transcripts of code, commit steps by default and mandatory execution menus. |
| `systematic-debugging` | Cause is uncertain | Trace the actual path, compare a working case and test one hypothesis safely. Revisit assumptions after failed attempts. Diagnosis alone stays read-only. |
| `writing-specs` | Creating or materially revising a formal specification | Select the applicable template, locate owners, expose contradictions and verify acceptance and navigation. No automatic plan. |
| `grill-me` | Explicit deep design challenge | Group unresolved decisions by dependency. Offer a recommendation for each independent question. Research facts inline, skip settled choices and end when material uncertainty is resolved. No mandatory delegation or additional approval round. |
| `verification-before-completion` | Making a substantive completion claim | Match each claim to actual results and current inputs. Reuse eligible evidence while preserving required final checks. Distinguish failed, blocked, pending and inapplicable checks from passes. |
| `requesting-code-review` | Independent review is required or requested | Supply task baseline, requirements, scope, ownership, contracts, results and known risks. Include committed, staged, unstaged and relevant untracked changes. Record findings and disposition. No recursive or per-task review chain. |
| `sync-specs` | Requested sync or material contract impact at closeout | Apply the [closeout rules](#synchronize-specifications-at-closeout) to affected owners only. No automatic skill chain, archive folder or bulk cleanup. |

Keep the existing [review triggers](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/project-workflow.md#review). All changes receive author review. L2 and L3 effects, explicit requests and specific maintained requirements require independent review. A missing independent reviewer remains a reported gap. An ordinary L0 or L1 task adds no default independent dispatch. Review the whole task once where coverage permits and revisit changed risks or unresolved findings.

Apply Ponytail through [benefit and maintenance cost](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/project-workflow.md#benefit-and-maintenance-cost). Establish the full required effect first. Remove speculative scope, consider existing project mechanisms, platform capabilities and installed dependencies, then choose the smallest maintainable solution that satisfies the contract. Financial correctness, access boundaries, data integrity, accessibility and verification take precedence over diff size. No persistent mode or plugin is added.

## Source and upgrade policy

`docs/operations/skill-maintenance.md` is read for maintenance only. The following pins define the review baseline on 1 January 2027. They establish no historical derivation or integration claim.

| Reference | Comparison scope |
| --- | --- |
| [Superpowers 7.1.0](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills) | Brainstorming, writing plans, systematic debugging, verification before completion and requesting code review. |
| [Matt Pocock Skills](https://github.com/mattpocock/skills/tree/558baad362af1352fb24c7998d758ba15ed8d581/skills/productivity) | Compare the grill-me entry and the grilling method it delegates to. |
| [Ponytail 5.4.0](https://github.com/DietrichGebert/ponytail/blob/c01848810e995f356b91dfcf5d1d24fa8c5dda67/skills/ponytail/SKILL.md) | Design principles only. Track at rule level. |
| [OpenSpec 2.5.0 command reference](https://github.com/Fission-AI/OpenSpec/blob/44db134422e9a8e730e00a5c789a6b7d23a57027/docs/commands.md) | Inspiration for G only. Separate selective rule updates from retaining change history. Use the ideas behind `/opsx:sync` and `/opsx:archive` with local prose and existing owners. No OpenSpec tooling or directory layout. |

For each local skill or borrowed principle record local path, relationship, upstream repository and file, release if available, full comparison SHA, original source when known, license and attribution, retained behavior, adaptations and their reasons, exclusions and upgrade constraints. Distinguish original, vendored, adapted and inspired material. Use `Unknown` for unverified history and `N/A` for local-only sources. A historical plugin installation cannot establish file ancestry.

Record the last reviewed and last integrated revisions separately, including the subset actually adopted and its validation. A routine comparison is read-only. Compare changed methods and their dependencies, assess benefit, license, conflicts, context cost and validation, then recommend adopt, partially adopt, defer or skip. Mark unavailable evidence as unverified. Only an authorized maintenance edit advances the record. A skipped release never advances integration. No scheduler or automated write is introduced.

## Context performance

Measure source characters after normalizing line endings to LF, retaining the original final newline if present. For discovery, count the text strictly between the two YAML delimiter strings, including inner line breaks. Count full skill files separately. Do not add these overlapping measures as a reported model cost.

| Measure | Reference | Design budget |
| --- | ---: | ---: |
| Root instructions | 6,484 | ≤ 6,500 |
| Entry skill | 1,103 | ≤ 1,500 |
| Combined discovery metadata | 718 across four skills | ≤ 1,600 total, including the proposed ninth entry |
| Each method file | 2,343 / 3,647 / 3,593 for the three existing methods | Normally ≤ 4,000 each |
| New resident skill bodies | 0 | 0 |

Routine development loads zero maintenance records. A task that is not authoring a specification loads zero specification templates. Metadata discovery never implies that the skill body has been read.

The reference common entry is 13,808 characters, comprising root, entry skill and lines 1–48 of the reference workflow. For later comparisons select equivalent sections by meaning. The three local method files total 9,583 characters against 37,508 for their upstream counterparts. These figures measure source size only. Preserve required rules if a budget conflicts with accuracy. Document the excess, cause and lower-cost options in existing review evidence. An unexplained overrun fails the budget check.

Use identical prompts, source fixtures, permissions and comparable client settings for each pair. Record revisions, file or section selections, unique and repeated characters, reads before the first useful result, check invocations, dispatches, user interventions, missed contracts and decisions. Separate static samples from observed runs. Report unavailable measurements as unknown. An improvement claim requires comparable evidence. Retain the [earlier comparison](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/plans/2026-12-17-context-efficiency.md#results) as history.

| Paired case | Expected observable result |
| --- | --- |
| Narrow lookup | A known source answers the question without loading templates, the maintenance record or unrelated methods. |
| Bounded single-module repair | The agent restores a known contract with focused evidence and required code checks. No compulsory design, plan or extra reviewer. |
| Cross-layer finance design | Both included transfer sides cancel before FX conversion. One included side changes principal by its signed amount. Fees stay outside principal. Also distinguish consistent and conflicting snapshot examples under the synthetic proposal in [step 7](../plans/2027-01-01-agent-workflow-and-specifications.md#requirement-consistency-fixture). |
| Specification and planning | The appropriate template is read for authoring. A later, separately authorized plan reuses settled decisions and maps each material criterion to verification. |
| L2 implementation and review | The complete change receives independent review. A passing build alone cannot establish business correctness, deployment or visual acceptance. |

Score **Context Efficiency** (reading and repeated work), **Instruction Discovery** (applicable sources located), **Instruction Adherence** (required actions and boundaries respected) and **Decision Quality** (correct conclusions and test expectations) separately. Finding a rule does not prove it was followed. Lower reading cost cannot offset a wrong decision or missing review.

## Acceptance criteria

### Functional acceptance criteria

| ID | Pass condition | Evidence or failure example |
| --- | --- | --- |
| A1 | The index resolves each maintained product domain and marks historical and proposed material distinctly. | Both example queries reach the correct section. Broken targets, ambiguous ownership or a hidden acceptance gap fail. |
| A2 | Both templates render useful standalone documents with separate functional or business and applicable global criteria. | Review one new design and one product revision. A plan substituted for observable acceptance fails. |
| B1 | All four existing methods retain the applicable project constraints. Three methods have recorded comparisons with their pinned sources. | A settled design is reused. A diagnosis-only request produces findings without a patch. |
| C1 | The eight baseline entries remain discoverable and independently selectable. When G is adopted, the same applies to the ninth entry. | A deep challenge groups questions without dispatch. A routine repair loads no template. Ponytail remains rule-level guidance. |
| D1 | The maintenance record distinguishes comparison, review and integration for every entry and the rule-level inspiration, using explicit N/A values where appropriate. | A simulated skipped release leaves the integrated revision unchanged. A missing upstream is reported as unverified. |
| E1 | Existing risk, evidence, permission and delivery boundaries remain effective. No Phase 6.5B code or registration enters the candidate. | Check the full diff against the task base. L2 without independent review stays incomplete. A stale result cannot justify success. A design-only request ends before planning. |
| F1 | All five cases have comparable readings and separate verdicts on all four dimensions. Budgets are met or exceptions justified. | No lost applicable contract, new routine approval, new resident body or unexplained repeated read. Report regressions per case, even if aggregate size falls. |
| F2 | The finance case counts missing quote days through the snapshot date, accepts the consistent example and flags the conflicting one with a proposed resolution. | Zero missed conflicts and zero false alarms. Day-three carry in a proposed assertion, a silently rewritten example or a contradiction between the draft and reply fails. |
| G1 | A verified change reaches each affected owner and its acceptance examples. Repeating the sync produces no further diff. | In a synthetic change from 10 to 12 items, the spec and API agree that 12 succeeds and 13 fails. An unchanged internal refactor produces no spec edits. |
| G2 | Conflicts remain visible and history stays recoverable. | If code accepts 13 against the approved limit of 12, flag the mismatch. No rewrite to 13, false completion, loss of evidence or unauthorized deletion. |

### Applicable global acceptance criteria

- **Documentation.** Review meaning, ownership, English prose, links and whitespace. Use the existing [verification entry point](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/local-testing.md#verification-entry-point) for `corepack pnpm verify:checks -- run --check verify:docs`, plus `git diff --check`. Extend existing documentation coverage for intended skill metadata, links, templates and index targets. Missing skill entries and broken anchors must be detectable. Semantic coverage still requires human or agent review.
- **Code and tooling.** Executable changes retain affected positive and negative fixtures, lint, typecheck and build. Preserve the spending mappings, reviewed command effects and existing CI boundaries. Client discovery, actual loading and behavior require distinct evidence. Report untested clients separately.
- **Review and reporting.** Classify by actual effects. Apply independent review to changes affecting enforcement or other protected behavior. Follow [completion reporting](https://github.com/bluewuxi/family-ledger/blob/a412b6aba08c05e8c1be361ab086f77ba1e1a37e/docs/operations/project-workflow-procedures.md#completion-reporting). Product UI and deployment are outside this design's scope. All applicable real-login and five-viewport obligations remain in force for future UI tasks.

These criteria describe acceptance of the proposed changes. Approval records no implementation, runtime, performance or delivery pass.
