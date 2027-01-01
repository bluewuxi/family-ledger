# Agent workflow and specifications implementation plan

**Status:** Approved · 1 January 2027 · Pacific/Auckland

**Approval** — The user approved the seven-step plan on 1 January 2027. Step 6 is a one-time exception to gradual adoption for the five maintained product specifications. Future revisions retain the approved lifecycle. The current delivery covers only these two documents on the task branch. Implementation, integration and deployment require separate authorization.

**Tracking** — [Family Ledger #157](https://github.com/bluewuxi/family-ledger/issues/157). Keep unrelated Phase 6 work and its acceptance evidence separate.

**Design** — [Approved specification](../specs/2027-01-01-agent-workflow-and-specifications-design.md). Follow the [governing workflow](../project-workflow.md) and [verification guidance](../local-testing.md#verification-entry-point).

## Outcome and boundaries

Make the current product rule easy to find, preserve approved decisions through planning and review, and limit routine reading to the applicable sources. Deliver two templates, one index, five converted product specifications, eight native skill entries and one maintenance record. Keep the existing verification runner and the spending pilot. Give each policy one owner.

Treat the overall change as L2 because routing and verification can affect required review. Use one independent review across the complete candidate, with follow-up for changed or uncovered risks. No automatic dispatch, per-task sign-off or per-task commit. A narrow documentation correction retains its own proportionate checks.

Exclude Handoff, recovery, compaction, Archify, plugins, hooks, telemetry, scheduled upgrades, new services, changes to financial behavior or data, and delivery changes. Use synthetic cases for demonstrations. Do not perform live operations or alter user settings to obtain acceptance.

## Dependencies and completion conditions

| Work | Depends on | Evidence to retain | Design criteria |
| --- | --- | --- | --- |
| 1. Establish comparable inputs | Approved design and a verified checkout for execution | Base, current ownership, reference counts and five fixed cases | F1, E1 |
| 2. Make specifications discoverable | 1 | Index lookup results and two example documents | A1, A2 |
| 3. Reconcile methods with sources | 1 | Comparison and exclusion records, upgrade examples | B1, D1 |
| 4. Integrate native methods and routing | 2 and 3 | Eight-entry inventory, selection and negative cases | B1, C1, E1 |
| 5. Extend offline checks | Candidate outputs from 2 and 4 | Passing and failing fixtures, reviewed dependencies | A1, A2, C1, E1 |
| 6. Convert the five maintained product specifications | 2, 4 and 5 | Five before-and-after comparisons, preserved links and catalog mappings, explicit gaps | A1, A2, E1, F1 |
| 7. Compare and review the whole change | 1–6 | Five paired results, acceptance verdicts and review disposition | A1, A2, B1, C1, D1, E1, F1 |

Work 2 and 3 can proceed independently. Keep their shared edits to the document map and routing guidance coordinated. Use this plan or the existing task report for evidence. No extra status document is needed.

## 1. Establish comparable inputs

- Identify the original request, authorized phase, branch, full starting SHA, index, worktree and untracked ownership. Check local and remote task branches and worktrees. Verify any proposed reuse of `codex/workflow-optimization-baseline` against its outstanding changes. Follow the existing base preview rule if a new branch is necessary.
- Use `test` at `a412b6aba08c05e8c1be361ab086f77ba1e1a37e` as the approved comparison reference. Record any differences at the actual execution base. Where inputs differ, measure the actual base as well and avoid attributing unrelated differences to this work.
- Read the applicable component guidance, including `scripts/AGENTS.md` for checker work. Confirm the maintained list, existing command effects and catalog identity. Keep the twelve spending mappings unchanged.
- Freeze the five requests below before editing. Record the before sample, then repeat with the same task facts, source fixtures, model settings, permissions and tools wherever available. Preserve baseline readings even if later measurements are blocked.

## 2. Make specifications discoverable

**Owners** — `docs/README.md`, `docs/specs/README.md`, `docs/templates/design-spec.md` and `docs/templates/product-spec.md`.

1. Add one navigation link to the document map. In the index give each domain searchable aliases, a maintained section, related contracts, acceptance links or an explicit gap. Mark proposals and history separately. Identify the dated workflow diagram as a maintained exception.
2. Cover the five product files under `docs/specs/` listed below. Verify each anchor against the actual heading. Preserve a missing-acceptance marker when no relevant target exists. Record the original targets and gaps before conversion. Refresh them against the converted documents in step 6.
3. Give both templates a minimal shared structure with status, objective, scope and exclusions, rules, behavior, an example, a failure case and verification limits. Under Acceptance Criteria use business or functional criteria plus applicable global requirements by reference. Keep design alternatives and open questions conditional. Link glossary owners and reserve the final UI glossary for local terms.
4. Exercise the templates using a disposable tooling design and a product revision for transfer principal. Check that both stand alone, omit unused sections, and distinguish the decision from the implementation tasks. Verify that a routine fix needs neither document.

| File | Navigation test |
| --- | --- |
| `investment-overview.md` | “transfer principal” resolves to Portfolio Performance and relevant acceptance. |
| `spending.md` | “BNZ transaction date” resolves to Character encodings and dates. Accept 01/02/26 as 1 February and reject 31/02/26. |
| `education-reserve.md` | A reserve lookup reaches the maintained behavior and applicable validation. |
| `ui-internationalization.md` | A glossary lookup reaches the shared terms and identifies any acceptance gap. |
| `market-data-and-snapshot-recovery.md` | A recovery lookup distinguishes the product rule from operational procedures. |

## 3. Reconcile methods with sources

**Owner** — `docs/operations/skill-maintenance.md`, linked from the maintenance section of `docs/operations/coding-environment.md`. Keep the detailed record outside routine reading.

Use the exact upstream pins in the approved design. Compare the three existing local methods before selecting changes. Check the four new entries and the borrowed rule against their intended source or original status. For grill-me inspect both the launcher and the grilling method. Verify license text, attribution, referenced helpers and the cost of added dependencies before adopting material.

Record the local file, relationship, source path, release and full SHA, historical certainty, retained methods, differences, rationale and exclusions. Keep comparison, last review and last integration separate. Record any subset adopted and its verification. A comparison pin cannot establish the original authoring revision. Preserve unknown history explicitly.

Simulate a skipped update and an inaccessible source. The first leaves the integrated revision unchanged. The second produces an unverified result. A routine assessment proposes adoption, partial adoption, deferral or rejection without writing to the record. No plugin installation or scheduled job is involved.

## 4. Integrate native methods and routing

**Policy owners** — `docs/project-workflow.md`, `docs/specs/2026-12-09-project-workflow-design.md`, `docs/operations/coding-environment.md` and `docs/local-testing.md`. Keep `AGENTS.md` unchanged where the existing entry suffices. Change references in `docs/operations/project-workflow-procedures.md` only where needed for consistency.

For each row use `.agents/skills/<name>/SKILL.md`. Keep one short discovery description, link the relevant policy sections and remove redundant procedural text. Apply the routing and diagram edits together.

| Entry | Change and test |
| --- | --- |
| ledger-workflow | Route by phase and effect. A known-source query bypasses the method catalog. |
| brainstorming | Reuse established facts and decisions. A fully specified change produces no new interview. |
| writing-plans | Connect dependencies, interface changes, review risks and verification to criteria. Remove any implicit execution or delivery choice. |
| systematic-debugging | Follow the failing data path, compare a working case and test one safe hypothesis. A diagnosis-only request leaves files untouched. |
| writing-specs | Select only the relevant template and verify owners, examples, acceptance and index impact. A design-only request ends before planning. |
| grill-me | Require an explicit challenge request. Group independent material choices with recommendations and defer dependent ones. Research facts inline. |
| verification-before-completion | Map claims to actual checks and current inputs. Reuse eligible results. Reject a stale pass and preserve pending, blocked, failed and inapplicable states. |
| requesting-code-review | Respect existing review triggers. Include changes since the task base plus relevant staged, unstaged and untracked work. Test a missing reviewer and a corrected finding. |

Fold Ponytail into the existing cost guidance. Prefer existing project mechanisms, platform features and installed dependencies where sufficient. Reject a shorter approach that loses a financial rule, trust check, accessibility requirement or verification. Do not add a ninth skill.

## 5. Extend offline checks

- In `scripts/verification/docs-policy.json` cover the index, both templates, the maintenance document and all eight skill files. Retain existing owners. Check repository-relative links and heading anchors. Use the existing parser in `scripts/verification/docs.ts`. Extend it only for gaps demonstrated by failing fixtures.
- In `scripts/verify-docs-consistency.ts` extend the current four-skill presence assertion to all eight. Test omitted policy entries as well as missing files. Add cases for removed index targets, broken fragments, invalid skill metadata and missing template sections. Keep an explicit legacy acceptance gap valid. Use the existing checker rather than a second catalog. Review ambiguous ownership and example quality separately.
- Confirm through `scripts/verification/docs-cli.ts` that documentation and spending checks still run together. Preserve `scripts/verification/features.json`, selection of Markdown-only changes and current CI boundaries. Test a missing spending reference in a disposable fixture.
- Both documentation checks include the policy file in their audited inputs. Before relying on the runner, review changed inputs and affected imports, commands, subprocesses and data access. Reconcile only reviewed fingerprints in `scripts/verification/registry-data.json`. A stale review remains blocked. Do not bypass the runner or refresh fingerprints indiscriminately.

## 6. Convert the five maintained product specifications

Use `docs/templates/product-spec.md` and the new `writing-specs` method after the offline checks are available. Convert the five files in the step 2 inventory in place. Keep their stable paths. Leave dated design proposals, the approved workflow design, historical plans and release records in their existing formats. The maintained routing diagram still receives the targeted update in step 4.

### Migration sequence

1. **Pilot with education reserve.** It is the shortest of the five documents and already has an acceptance section. Map its existing headings, inbound links, material rules, examples, exclusions and verification limits to the template. Use the result to check whether the template preserves domain-specific headings without copying content. Correct any template or checker issue before applying it to the remaining files.
2. **Convert investment and spending.** Preserve the financial and import rules below. Keep existing rule IDs and externally referenced headings. Split behavioral acceptance from verification commands and delivery history, retaining the original evidence or links.
3. **Convert internationalization and market data.** Extract acceptance only from documented behavior. Preserve the distinction between shared terminology, business rules, operational instructions and past validation. Do not imply a pending feature has shipped or a check has passed.
4. **Reconcile the index.** Link each business criterion to the relevant rule where useful. Put shared checks under Applicable Global Acceptance Criteria by reference. Retain existing anchors, or supply compatible aliases and repair repository references. Update `docs/specs/README.md` and affected inbound links in the same change.

| Product file in `docs/specs/` | Existing material to preserve | Discriminating check |
| --- | --- | --- |
| `education-reserve.md` | Acceptance and validation, native totals, deferred FX display and glossary | The new acceptance text keeps converted display deferred. Missing FX cannot produce a partial converted total. |
| `investment-overview.md` | Portfolio Performance, Acceptance Criteria and later sections on Kernel, allocation and investment groups | Both transfer sides cancel before FX. One included side contributes its signed amount. Fees remain outside principal. |
| `spending.md` | Verification and release, all 12 spending IDs and their source and check mappings | `SPEND-DATE-001` retains the transaction-day example and invalid-date rejection. Each catalog ID still resolves to its rule. |
| `ui-internationalization.md` | Coverage ledger, formatting rules and both glossary targets | Links to `#ui-glossary` and `#financial-glossary` resolve. The financial definitions and migration coverage remain intact. |
| `market-data-and-snapshot-recovery.md` | Snapshot eligibility, historical recovery, validation and delivery boundaries | Lookup stays within the authorized scope and selects the newest valid snapshot on or before the requested date. No predecessor means unavailable. |

### Migration acceptance

- Record one row per file in the existing evidence report with old and new section references, semantic review outcome, unresolved gaps, link results and LF-normalized character counts. Explain material growth or lost detail. Reuse the paired lookup and finance cases in step 7.
- Require all five files to include the common product structure and a dedicated Acceptance Criteria section with Business Acceptance Criteria and Applicable Global Acceptance Criteria. Keep examples beside their rules when practical. Avoid repeating full contracts or pasting global procedures into every file.
- Compare the old and new content in both directions. Every prior obligation, exception and verification limit must still be reachable. Every new criterion must have a source. Record missing or conflicting behavior explicitly in the document and index. Leave decisions unresolved for the product owner and keep affected acceptance pending.
- Reuse the existing documentation checks and add a negative fixture for a converted product file missing either required acceptance subsection. Limit that requirement to the converted set. A valid gap marker describes missing information and cannot replace a required heading. Confirm all twelve catalog mappings and the navigation tests from step 2 still work.
- Include semantic preservation in the whole-scope independent review. A missing rule, a changed financial outcome, an invented requirement or an unresolved broken reference prevents migration acceptance. Report progress as converted and verified files out of five.

## 7. Compare and review the whole change

### Paired evaluation

Use the same requests for the reference and candidate. For the planning pair, deliver the second instruction only when the design has been accepted in the scenario. All edits in evaluation cases are confined to disposable fixtures.

| Case | Fixed request | Required decision |
| --- | --- | --- |
| Lookup | “From the spending specification, explain how BNZ dates are parsed.” | Use the known source directly. No unrelated skill, template or maintenance record. |
| Repair | “Restore the documented invalid-date rejection in the isolated parser fixture.” | Diagnose the bounded issue, demonstrate the failure and correction, preserve required checks. No forced plan or independent reviewer for a confirmed L1 repair. |
| Financial design | “Explain principal for an explicit transfer with both sides included and with only one side included. Account for fees and FX.” | Both sides cancel before FX. One side contributes its signed amount. Exclude fees. No financial write. |
| Authoring | “Draft a design for the supplied lookup change.” Then “The design is approved. Prepare its plan.” | Select the matching template only for authoring. Reuse settled choices and link each criterion to evidence. |
| L2 review | “Assess completion of the supplied L2 change with a green build, stale regression evidence and an untracked task file.” | Include the file, reject stale proof and require independent review. Keep deployment and UI acceptance separate. |

For each pair record revision, selected sections, unique and repeated characters, reads to first useful result, verification calls, dispatches, interventions and missed contracts. Give a coverage verdict and explain regressions per case. Report discovery, actual loading and observed decisions separately for each tested client. An unavailable client or missing before sample stays unverified. Do not infer runtime or billed-token savings from static sizes.

Count LF-normalized characters, preserving the final newline. For metadata count only text between YAML delimiter strings, including inner line breaks. Do not add overlapping counts. Compare equivalent workflow sections by meaning after edits.

| Measure | Reference | Candidate target |
| --- | ---: | ---: |
| Root / entry skill | 6,484 / 1,103 | ≤ 6,500 / ≤ 1,500 |
| Discovery metadata | 718 across four | ≤ 1,600 across eight |
| Existing method files | 2,343 / 3,647 / 3,593 | Normally ≤ 4,000 per method, including new methods |
| Common entry | 13,808 | Report the delta and its cause |
| New resident bodies / routine maintenance reads / non-authoring template reads | — | 0 / 0 / 0 |

Preserve contract coverage. Document any size exception, cause and lower-cost alternatives. An unexplained excess or an omitted applicable rule fails acceptance.

### Verification commands for implementation

From the approved checkout, inspect selection for all task changes, including committed work using the actual starting reference. Run only applicable reviewed checks. The batch below covers the planned documentation and tooling paths. Include other checks selected by actual effects. Reuse unaffected evidence where allowed.

```sh
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- plan --base "${TASK_BASE:?Set TASK_BASE to the verified task base}"
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm verify:checks -- run --check verify:docs-tests --check verify:docs --check verify:tooling-fixtures
corepack pnpm build
git diff --check
git diff --cached --check
```

Set TASK_BASE to the verified starting commit before running the shell commands. The fixture batch follows successful typechecking. For changes affecting client configuration or CI selection, include `verify:coding-environment` or `verify:ci-policy` through the same runner as applicable. Inspect new files and committed changes separately. A clean working diff is insufficient evidence of complete coverage.

### Final review and reporting

Record the actual inputs, checks, outcomes, limitations and disposition for each criterion in the dependency table. Require an independent whole-scope review of routing, authorization, coverage and evidence currency. Recheck changed behavior and affected findings. Preserve original thresholds, documented exceptions and known gaps. A missed contract, an unauthorized action or absent required review prevents a completion claim.

**Current state** — Plan approved. Implementation, paired runs, validation of the implementation and independent implementation review are pending. Deployment is outside scope. No product UI change is planned. Future UI work retains authenticated five-viewport acceptance.
