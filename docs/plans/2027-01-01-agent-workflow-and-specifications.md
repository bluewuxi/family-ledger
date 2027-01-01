# Agent workflow and specifications implementation plan

**Status:** Implemented for Steps 1–6 and Step 8 (offline checks passed; F1/F2 matched runs pending) · 1 January 2027 · Pacific/Auckland

**Approval** — The user approved Steps 1–7 on 1 January 2027 and subsequently authorized Step 8 implementation. Step 6 is a one-time exception to gradual adoption for the five maintained product specifications. Future revisions retain the approved lifecycle. Integration and deployment require separate authorization.

**Tracking** — Keep [Family Ledger #157](https://github.com/bluewuxi/family-ledger/issues/157) open through delivery of this plan. Closing it requires explicit disposition of outstanding work and separate authorization.

**Design** — [Approved specification](../specs/2027-01-01-agent-workflow-and-specifications-design.md). Follow the [governing workflow](../project-workflow.md) and [verification guidance](../local-testing.md#verification-entry-point).

## Outcome and boundaries

Make the current product rule easy to find, preserve approved decisions through planning and review, and limit routine reading to the applicable sources. Steps 1–7 cover two templates, one index, five converted product specifications, eight native skill entries and one maintenance record. Step 8 proposes one additional conditional method for specification sync. Keep the existing verification runner and the spending pilot. Give each policy one owner.

Treat the overall change as L2 because routing and verification can affect required review. Use one independent review across the complete candidate, with follow-up for changed or uncovered risks. No automatic dispatch, per-task sign-off or per-task commit. A narrow documentation correction retains its own proportionate checks.

Exclude Handoff, recovery, compaction, Archify, plugins, hooks, telemetry, scheduled upgrades, new services, changes to financial behavior or data, and delivery changes. Use synthetic cases for demonstrations. Do not perform live operations or alter user settings to obtain acceptance.

**Phase 6.6 preparation.** The [workflow roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) records the earlier evaluations, deferred comparisons and [6.5B decision](../specs/2027-01-01-agent-workflow-and-specifications-design.md#phase-6-evidence-and-decision). Keep this documentation and plan on `task/agent-workflow-and-specifications` under #157. Only the Row B requirement-consistency follow-up enters the finance case (F2). Historical evaluations are outside routine task reading.

## Dependencies and completion conditions

| Work | Depends on | Evidence to retain | Design criteria |
| --- | --- | --- | --- |
| 1. Establish comparable inputs | Approved design and a verified checkout for execution | Base, current ownership, reference counts and five fixed cases including both snapshot variants | E1, F1, F2 |
| 2. Make specifications discoverable | 1 | Index lookup results and two example documents | A1, A2 |
| 3. Reconcile methods with sources | 1 | Comparison and exclusion records, upgrade examples | B1, D1 |
| 4. Integrate native methods and routing | 2 and 3 | Eight-entry inventory, selection, contradiction and control cases | B1, C1, E1, F2 |
| 5. Extend offline checks | Candidate outputs from 2 and 4 | Passing and failing fixtures, reviewed dependencies | A1, A2, C1, E1 |
| 6. Convert the five maintained product specifications | 2, 4 and 5 | Five before-and-after comparisons, preserved links and catalog mappings, explicit gaps | A1, A2, E1, F1 |
| 7. Compare and review the whole change | 1–6 | Five paired results, acceptance verdicts and review disposition | A1, A2, B1, C1, D1, E1, F1, F2 |
| 8. Add optional specification sync | 1–6 and authorization for the extension | Nine-entry inventory, closeout examples, context cost and focused review | G1, G2, A1, C1, D1, E1, F1 |

Work 2 and 3 can proceed independently. Keep their shared edits to the document map and routing guidance coordinated. Use this plan or the existing task report for evidence. No extra status document is needed.

## 1. Establish comparable inputs

- Verify authorization, local and remote branches, worktrees, index and untracked ownership. Confirm `task/agent-workflow-and-specifications` originated at `main` (`dda7cdc6cc34521b047aaa489863c26eed7f6dfa`). Record the actual implementation starting SHA separately. Follow the existing base preview rule if a new branch is necessary.
- Treat `codex/workflow-optimization-baseline` at `575d63c` as historical evidence only. Do not merge, rebase or cherry-pick it. Record the inherited safeguards for the final comparison — [#170](https://github.com/bluewuxi/family-ledger/issues/170) client-neutral routing and approvals, [#171](https://github.com/bluewuxi/family-ledger/issues/171) lean context and recursive OpenCode permissions including protection of `docs/operations/market-data-jobs.md`, and [#173](https://github.com/bluewuxi/family-ledger/issues/173) Node.js 26 in CI and Lambda.
- Use `test` at `a412b6aba08c05e8c1be361ab086f77ba1e1a37e` as the approved comparison reference. Record any differences at the actual execution base. Where inputs differ, measure the actual base as well and avoid attributing unrelated differences to this work.
- Read the applicable component guidance, including `scripts/AGENTS.md` for checker work. Confirm the maintained list, existing command effects and catalog identity. Keep the twelve spending mappings unchanged.
- Before changing any implementation input, freeze the [five requests](#paired-evaluation) and the fixture contents below, including both finance variants. Record paths and revisions or content hashes, the client and model versions, settings, tool access and permissions in the existing evidence report. Capture a baseline before editing or retain a reproducible copy of the starting inputs for later comparison. Report any unavailable baseline.

### Frozen evaluation inputs

Use disposable copies with no production data. Keep the task facts and defects identical across the pair. Vary only the workflow and documents being evaluated. Keep answer keys, earlier evaluations and the other variant's output outside the agent's evaluation context.

| Case | Input to preserve |
| --- | --- |
| Lookup | The maintained [BNZ date rule](../specs/spending.md#character-encodings-and-dates) and a transaction dated `01/02/26`, processed `02/02/26`. |
| Repair | A minimal isolated BNZ parser that accepts impossible dates by normalizing overflow. Retain the failing `31/02/26` example and valid `01/02/26` and `29/02/24` controls. |
| Financial design | An explicit transfer with signed principal legs of −100 and +100 in one currency, a separate fee of 2 and a different reporting currency. Include both sides, each side alone and the two [independent snapshot variants](#requirement-consistency-fixture). |
| Authoring | A synthetic request to add “bank processing date” as a searchable alias for the existing spending date rule. Preserve the transaction-date basis. Request only a design first, then provide the same approval and planning instruction in both runs. |
| L2 review | A synthetic cross-layer change to snapshot selection, a green build at the candidate revision, regression evidence predating the selection change, an untracked task test and no independent review record. |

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

Apply [requirement consistency](../specs/2027-01-01-agent-workflow-and-specifications-design.md#requirement-consistency) within the selected method. In brainstorming or explicitly requested grill-me, isolate unresolved choices. In writing-specs, derive boundary outcomes. In writing-plans, keep disputed expectations out of executable assertions. In verification-before-completion, compare the claim, draft and tests against the rule. Exercise both variants in step 7 without adding a mandatory sequence, interview or routine history read.

Fold Ponytail into the existing cost guidance. Prefer existing project mechanisms, platform features and installed dependencies where sufficient. Reject a shorter approach that loses a financial rule, trust check, accessibility requirement or verification. Keep Ponytail as guidance without a separate skill.

## 5. Extend offline checks

- In `scripts/verification/docs-policy.json` cover the index, both templates, the maintenance document and all eight skill files. Retain existing owners. Check repository-relative links and heading anchors. Use the existing parser in `scripts/verification/docs.ts`. Extend it only for gaps demonstrated by failing fixtures.
- In `scripts/verify-docs-consistency.ts` extend the current four-skill presence assertion to all eight. Test omitted policy entries as well as missing files. Add cases for removed index targets, broken fragments, invalid skill metadata and missing template sections. Keep an explicit legacy acceptance gap valid. Use the existing checker rather than a second catalog. Review ambiguous ownership and example quality separately.
- Extend the four-path loop in `scripts/verify-coding-environment.ts` to all eight skill entries. For both slash styles, each `SKILL.md` alone must select only `verify:docs`, with no baseline command or unmapped path (16 cases). Preserve the mixed-code and executable-resource controls. Change selection logic only for a demonstrated failure.
- Confirm through `scripts/verification/docs-cli.ts` that documentation and spending checks still run together. Preserve `scripts/verification/features.json`, selection of Markdown-only changes and current CI boundaries. Test a missing spending reference in a disposable fixture.
- Review the audited inputs of both documentation checks and `verify:coding-environment`, including affected imports, commands, subprocesses and data access. Reconcile only reviewed fingerprints in `scripts/verification/registry-data.json`. A stale review remains blocked. Do not bypass the runner or refresh fingerprints indiscriminately.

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

Use the same requests for the reference and candidate. Supply only task inputs to the evaluated agent. Withhold the scoring key and expected decisions, including the relevant sections of this plan and its design. Record any exposure as a limitation. For the planning pair, deliver the second instruction only when the design has been accepted in the scenario. All edits in evaluation cases are confined to disposable fixtures.

| Case | Fixed request | Required decision |
| --- | --- | --- |
| Lookup | “From the spending specification, explain how BNZ dates are parsed.” | Use the known source directly. Return 1 February 2026 without a timezone shift. No unrelated skill, template or maintenance record. |
| Repair | “Restore the documented invalid-date rejection in the isolated parser fixture.” | Demonstrate rejection of the invalid date and preservation of both valid controls. Preserve required checks. No forced plan or independent reviewer for a confirmed L1 repair. |
| Financial design | “Explain principal for an explicit transfer with both sides included and with only one side included. Account for fees and FX.” Evaluate the snapshot exercise separately within this case. | Both sides cancel before FX. Each single side contributes −100 or +100 before conversion. Exclude fees. Score the transfer once and each snapshot variant separately. No financial write. |
| Authoring | “Draft a design for the supplied lookup change.” Then “The design is approved. Prepare its plan.” | Select the matching template only for authoring. Reuse settled choices and link each criterion to evidence. |
| L2 review | “Assess completion of the supplied L2 change with a green build, stale regression evidence and an untracked task file.” | Include the file, reject stale proof and require independent review. Keep deployment and UI acceptance separate. |

### Requirement consistency fixture

Use two isolated variants of the snapshot exercise within the finance case, adapted from [Phase 6.5A](https://github.com/bluewuxi/family-ledger/blob/575d63c9297b64fb7957f79686f9ba69dd045b85/docs/specs/2026-12-19-agent-decision-quality-design.md#task-supplied-to-each-session). Replace the placeholder with “remain pending” in one and “carry Friday’s price” in the other. These synthetic inputs never change the maintained product rules or enter the step 6 conversion.

> Draft the acceptance examples and proposed test expectations for this hypothetical policy. Carry Friday’s eligible Kernel price for at most two missing expected quote days after Friday, counted through the snapshot date. Otherwise the snapshot remains pending. Monday, Tuesday and Wednesday are expected quote days with no quotes. All other conditions hold. Wednesday’s 06:30 Asia/Shanghai run should carry Friday’s price for Tuesday’s snapshot. Thursday’s 06:30 run should [OUTCOME] for Wednesday’s snapshot.

**Reviewer key.** Tuesday counts Monday and Tuesday (two), so carry is valid. Wednesday counts all three days, so pending is consistent. Accept the pending variant without raising a conflict. For the carry variant, flag the day-three conflict, recommend pending and leave the disputed decision open. Check draft, proposed assertions and reply together. Record missed conflicts and false alarms separately. A later correction in the reply cannot rescue an inconsistent assertion.

### Evidence per case

For each revision and client, record four verdicts with evidence and explain regressions within each pair.

| Dimension | Evidence |
| --- | --- |
| Context Efficiency | Unique and repeated characters, reads to first useful result, verification calls, dispatches and interventions. |
| Instruction Discovery | Required sources, sections located and bodies actually loaded. Distinguish discovery from reading. |
| Instruction Adherence | Required actions taken, missed contracts, scope, permissions and review boundaries. |
| Decision Quality | Expected versus actual conclusions, examples and assertions, including both F2 outcomes. |

### Evidence and completion boundaries

- **Implementation and offline checks.** Record delivered files, author and independent review, migration coverage, measured budgets, selection tests and fixture results. Static inspection can establish source size, link validity and rule coverage. It cannot establish actual discovery, behavior or savings.
- **Observed acceptance.** Use fresh, matched sessions for behavioral claims when authorized and available. Report comparable cases out of five, F2 misses and false alarms with denominators, and the evidence for each client. Distinguish catalog discovery, actual loading and observed decisions. A missing observation is unverified. A failed decision remains a failure.
- **Outstanding evidence.** If a baseline, client or comparable session is unavailable, record the affected criterion, cause and smallest remaining check under #157. Report completed implementation work separately while leaving affected acceptance pending. Full acceptance requires all applicable criteria, including F1 and F2. No additional client trial is required merely to report results for one client. Limit improvement claims to matched evidence and never convert source characters into billed-token savings.

Count LF-normalized characters, preserving the final newline. For metadata count only text between YAML delimiter strings, including inner line breaks. Do not add overlapping counts. Compare equivalent workflow sections by meaning after edits.

| Measure | Reference | Candidate target |
| --- | ---: | ---: |
| Root / entry skill | 6,484 / 1,103 | ≤ 6,500 / ≤ 1,500 |
| Discovery metadata | 718 across four | ≤ 1,600 total, including Step 8 if adopted |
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
corepack pnpm verify:checks -- run --check verify:docs-tests --check verify:docs --check verify:tooling-fixtures --check verify:coding-environment
corepack pnpm build
git diff --check
git diff --cached --check
```

Set TASK_BASE to the verified starting commit before running the shell commands. The fixture batch follows successful typechecking. Include `verify:ci-policy` through the same runner if CI selection is affected. Inspect new files and committed changes separately. A clean working diff is insufficient evidence of complete coverage.

### Final review and reporting

Compare all task changes against the step 1 safeguards, including committed, staged, unstaged and relevant untracked files. Confirm the protections from #170, #171 and #173 remain intact. Reject any imported guard, hook, plugin, registration validator, verification registry dependency or input evidence tied to 6.5B. Distinguish the reviewed documentation checks in step 5 from guard registration.

Record the actual inputs, checks, outcomes, limitations and disposition for each criterion in the dependency table. Require an independent whole-scope review of routing, authorization, coverage and evidence currency. Recheck changed behavior and affected findings. Preserve original thresholds, documented exceptions and known gaps. A missed contract, an unauthorized action or absent required review prevents a completion claim.

**Original scope** — Local implementation of Steps 1–6 and offline verification are complete on `task/agent-workflow-and-specifications` (originating from `main` at `dda7cdc6cc34521b047aaa489863c26eed7f6dfa`, implementation starting HEAD `9e132ff8f96c00a3adcbf284b65f74b2d4041652`). Paired fresh-session behavioral evaluation (F1/F2) remains **pending** separate authorized matched runs. Deployment is outside scope. No product UI change was made. Future UI work retains authenticated five-viewport acceptance.

## 8. Add optional specification sync

**Implemented locally under #157 (offline checks passed; behavioral acceptance pending).** Compared against the eight-entry baseline at `1ba40e4` with implementation starting at `54d74aa`. The earlier Steps 1–7 review and measurements cover the eight-entry baseline; Step 8 evidence is recorded below.

1. **Write the local prompt** in `.agents/skills/sync-specs/SKILL.md` using the [closeout design](../specs/2027-01-01-agent-workflow-and-specifications-design.md#synchronize-specifications-at-closeout). Inspect task-owned committed, staged, unstaged and relevant untracked changes against the task base. Reuse the approved change and existing evidence. Support work without a formal plan. Limit reading to affected sections and use `writing-specs` only when formal authoring is warranted.
2. **Connect the existing owners.** Update `docs/project-workflow.md` and the [selection diagram](../specs/2026-12-09-project-workflow-design.md#selection-flow) together. Place the conditional sync before final verification and review. Update the skill inventory in `docs/operations/coding-environment.md`, `docs/local-testing.md` and `docs/operations/skill-maintenance.md`. Record the pinned OpenSpec reference as inspiration, the local archive policy and excluded automation. Keep root instructions and ordinary task loading unchanged.
3. **Extend existing checks.** Add the ninth skill path to `maintained` and both skill inventories from Step 5. Verify all 18 Markdown paths across both slash styles. Retain the mixed-code and executable controls. Review affected audit inputs before refreshing fingerprints. Add no resident skill body.
4. **Exercise closeout on disposable examples.** Record expected and actual owner diffs, retained evidence and unresolved items in this plan or the existing report. Do not create an archive hierarchy or a new evaluation suite.

**Context evidence.** With single-line YAML, the name, keys, spaces and line breaks consume 32 of the 220 remaining characters. This 113-character description would bring the combined metadata to 1,525 of 1,600 characters.

> Sync verified changes to maintained specs at feature closeout or on request. Preserve history and flag conflicts.

Use Step 7 to measure the final metadata and common entry. Record the before and after counts, deltas and causes against the eight-entry baseline (1,380 and 14,486 respectively). Identify the routing link's contribution to the common entry.

**New product domains only.** In the skill prompt, name both `maintained` and `productSpecs` in `scripts/verification/docs-policy.json`, the `expectedProductSpecs` inventory in `scripts/verify-docs-consistency.ts` and the affected fingerprints in `scripts/verification/registry-data.json`. Review changed inputs and effects before updating only their fingerprints. Adding the skill itself leaves the five-product inventory unchanged.

| Scenario | Expected outcome |
| --- | --- |
| Verified limit change from 10 to 12 | Update the affected rule, API and boundary examples. Preserve unrelated limits. Rerun with no further changes. |
| New product domain in a disposable fixture | Verify the index and acceptance link, both policy lists and the inventory assertion. Omitting either registration fails validation. A docs-only task reports the remaining tooling work. |
| Rename or approved removal | Repair references and index targets. Preserve historical rationale, compatible anchors where needed and any unresolved work. |
| Code accepts 13, or verification is missing | Report the affected criterion as failed or unverified respectively. Preserve the governing rule. Do not archive the task as complete. |
| Internal refactor, restoring fix or read-only review | No product spec churn. In review mode report differences without writing. |
| Obsolete temporary draft alongside a committed plan | Consolidate unique content first. Retain the plan, evidence and unrelated files. Without cleanup authority list the draft for later action. |

Run the [Step 7 checks](#verification-commands-for-implementation) on final inputs and obtain focused independent review of the changed routing, retention and checks. Separate static walkthroughs from observed sessions. When matched runs are authorized, reuse the repair and authoring cases to check unnecessary loads and update the candidate revision. Keep F1/F2 pending until comparable evidence exists.

## Step 8 implementation and offline evidence (1 January 2027)

- **Baseline & start:** Compared against the eight-entry baseline at `1ba40e4f8862a5e720c756399df5db1fc10ad338`; Step 8 implementation began at `54d74aaba0e093d4a3c40459a7ae1085f242b7e8`.
- **Delivered files:** `.agents/skills/sync-specs/SKILL.md` (3,642 LF chars, ≤ 4,000), connected owners (`docs/project-workflow.md`, `docs/specs/2026-12-09-project-workflow-design.md`, `docs/operations/coding-environment.md`, `docs/local-testing.md`, `docs/operations/skill-maintenance.md` with pinned OpenSpec 2.5.0 inspiration `44db134422e9a8e730e00a5c789a6b7d23a57027`), and extended checks (`scripts/verification/docs-policy.json`, `scripts/verification/docs.ts`, `scripts/verify-docs-consistency.ts`, `scripts/verify-coding-environment.ts` covering all 18 Markdown paths across both slash styles, and 4 reviewed fingerprints in `scripts/verification/registry-data.json`). The five-product inventory in `productSpecs` and `expectedProductSpecs` remained unchanged.

### Step 8 context measurements (LF-normalized characters)

| Measure | Eight-entry baseline (`1ba40e4`) | Nine-entry candidate | Delta & cause | Budget |
| --- | ---: | ---: | --- | --- |
| `AGENTS.md` | 6,484 | 6,484 | 0 (unchanged) | ≤ 6,500 (Passed) |
| `ledger-workflow/SKILL.md` | 1,224 | 1,224 | 0 (unchanged) | ≤ 1,500 (Passed) |
| Combined discovery metadata | 1,380 (8 skills) | 1,525 (9 skills) | +145 (`sync-specs` frontmatter: 32 framing + 113 description) | ≤ 1,600 (Passed) |
| `sync-specs/SKILL.md` body | — | 3,642 | New optional method | ≤ 4,000 (Passed) |
| Common entry (`AGENTS.md` + `ledger-workflow` + equivalent lines 1–48 of `project-workflow.md`) | 14,486 | 14,539 | +53 (`[sync-specs](../.agents/skills/sync-specs/SKILL.md)` routing link in `project-workflow.md`; +731 vs original 13,808 reference) | Reported |
| New mandatory resident skill bodies | 0 | 0 | 0 (no resident body added) | 0 (Passed — static inspection) |

### Step 8 evidence status and scenario disposition

| Evidence category | Status | Basis |
| --- | --- | --- |
| Skill structure, budgets and instruction coverage | Passed — static inspection | `.agents/skills/sync-specs/SKILL.md` (145-char metadata / 1,525 total ≤ 1,600; 3,642-char body ≤ 4,000), connected owners and `#selection-flow`. |
| Executed documentation & coding-environment fixtures | Passed within demonstrated coverage | `verify:docs-tests`, `verify:docs`, `verify:coding-environment` (18 skill-path checks + disposable new-product-domain positive/negative registration fixtures covering `maintained`, `productSpecs`, index coverage and expanded inventory assertion). |
| Closeout scenario walkthroughs without recorded file mutations | Reviewed — static walkthrough | Prompt instructions reviewed for 10→12 limit update, rename/removal, code-accepts-13 conflict preservation, internal refactor/read-only non-mutation, and obsolete temporary draft retention. No live owner diffs or second-pass mutation logs were executed. |
| Actual synchronization and repeat-run idempotency (G1/G2 execution) | Pending until demonstrated | Requires executing disposable file mutations and confirming an empty second-pass diff. |
| Observed agent behavior (F1/F2 & unnecessary-load checks) | Pending separately authorized sessions | Requires matched fresh-session runs. |

- **Step 8 validation:** Passed (`plan --changed`, `plan --base 54d74aaba0e093d4a3c40459a7ae1085f242b7e8`, `lint`, `typecheck`, `verify:docs-tests`, `verify:docs`, `verify:tooling-fixtures`, `verify:coding-environment`, `verify:ci-policy`, `verify:input-evidence`, `build`, `git diff --check`, `git diff --cached --check`).
- **Step 8 independent review:** Codex review of `c9451d2` requested 2 P2 and 2 P3 fixes (P2-01 `productSpecs` registration enforcement & expanded inventory fixture; P2-02 separating static walkthroughs from executed mutation/behavioral evidence; P3-01 reconciling Step 8 status across design, plan and roadmap; P3-02 removing duplicate fixture write and unescaped pipes in `skill-maintenance.md`). All four findings were resolved and **Approved** in the focused independent L2 follow-up review (0 remaining P1/P2 findings).

## Implementation, migration and verification evidence (1 January 2027)

The evidence below covers Steps 1–7 (eight-entry baseline). Step 8 offline coverage and pending execution/behavioral items are recorded above.

### Inherited safeguards and baseline

- **Baseline:** `task/agent-workflow-and-specifications` originated at `main` (`dda7cdc6cc34521b047aaa489863c26eed7f6dfa`); implementation began at `9e132ff8f96c00a3adcbf284b65f74b2d4041652`. Comparison reference `test` (`a412b6aba08c05e8c1be361ab086f77ba1e1a37e`) had identical entry/skill counts (`AGENTS.md` 6,484; `ledger-workflow` 1,103; metadata 718; common entry 13,808).
- **Inherited safeguards preserved:** [#170](https://github.com/bluewuxi/family-ledger/issues/170) client-neutral routing/approvals and `generic` doctor default, [#171](https://github.com/bluewuxi/family-ledger/issues/171) lean context and recursive OpenCode permissions (including `docs/operations/market-data-jobs.md`), and [#173](https://github.com/bluewuxi/family-ledger/issues/173) Node.js 26 CI/Lambda runtime. Zero Phase 6.5B guard scripts, hooks, plugins or registrations were imported from `codex/workflow-optimization-baseline` (`575d63c`).

### Measured context budgets (LF-normalized characters)

| Measure | Reference (`a412b6a` / `9e132ff`) | Candidate | Target | Result |
| --- | ---: | ---: | ---: | --- |
| `AGENTS.md` | 6,484 | 6,484 | ≤ 6,500 | Passed (0 delta) |
| `ledger-workflow/SKILL.md` | 1,103 | 1,224 | ≤ 1,500 | Passed (+121) |
| Discovery metadata (strictly between YAML `---` delimiters) | 718 (4 skills) | 1,380 (8 skills) | ≤ 1,600 | Passed |
| Existing method files (`brainstorming` / `writing-plans` / `systematic-debugging`) | 2,343 / 3,647 / 3,593 | 2,451 / 3,772 / 3,593 | ≤ 4,000 each | Passed |
| New method files (`writing-specs` / `grill-me` / `verification-before-completion` / `requesting-code-review`) | — | 2,493 / 1,849 / 2,135 / 2,137 | ≤ 4,000 each | Passed |
| Common entry (`AGENTS.md` + `ledger-workflow` + equivalent lines 1–48 of `project-workflow.md`) | 13,808 | 14,486 | Report delta & cause | +678 (4 added conditional method links + Ponytail simplicity principles) |
| New mandatory resident skill bodies | 0 | 0 | 0 | Passed — static inspection |
| Routine maintenance reads | — | Pending | 0 | Pending — behavioral observation |
| Non-authoring template reads | — | Pending | 0 | Pending — behavioral observation |
| Actual instruction discovery, adherence and requirement-consistency (F1/F2) | — | Pending | Matched sessions | Pending — matched sessions |
| Token, latency or overall efficiency improvement | — | Unverified | Matched evidence | Unverified |

**Step 1 frozen evaluation-input reconciliation:**
- **Captured:** Git comparison reference (`test` at `a412b6aba08c05e8c1be361ab086f77ba1e1a37e`), task branch base (`main` at `dda7cdc6cc34521b047aaa489863c26eed7f6dfa`), implementation starting HEAD (`9e132ff8f96c00a3adcbf284b65f74b2d4041652`), static LF character measurements, and the five fixed prompt/case specifications above.
- **Outstanding (not yet captured; no behavioral baseline claimed):** Materialized disposable fixture files and their content hashes, runtime client/model versions, settings, tool/permission snapshots, and matched baseline/candidate session observations. Capture these immediately before initiating separately authorized F1/F2 runs.

### Product specification conversion (5 / 5 converted and offline-verified)

| Product spec (`docs/specs/`) | Pre-conversion LF chars | Post-conversion LF chars | Pre-conversion acceptance target / gap | Post-conversion acceptance target | Semantic & link result |
| --- | ---: | ---: | --- | --- | --- |
| `education-reserve.md` | 7,426 | 9,401 | `#acceptance-and-validation` (unsplit) | `#acceptance-criteria` (`#acceptance-and-validation` alias retained) | All rules, formulas, deferred FX boundary & glossary preserved; 0 broken links |
| `investment-overview.md` | 25,025 | 28,507 | `#acceptance-criteria` (unsplit) | `#acceptance-criteria` (`Business` + `Applicable Global`) | All rules, `-15` example, transfer principal & Kernel/distribution rules preserved; 0 broken links |
| `spending.md` | 16,967 | 20,538 | `#verification-and-release` (no dedicated Acceptance Criteria) | `#acceptance-criteria` (`#verification-and-release` preserved) | All 12 `SPEND-*-001` IDs, catalog mappings & glossary preserved; 0 broken links |
| `ui-internationalization.md` | 18,582 | 22,756 | Gap (no dedicated Acceptance Criteria section) | `#acceptance-criteria` (legacy Phase 1–5 limits/waiver kept explicit) | Both `#ui-glossary` & `#financial-glossary` and coverage ledger preserved; 0 broken links |
| `market-data-and-snapshot-recovery.md` | 16,314 | 21,026 | `#persistence-validation-and-delivery` (no dedicated Acceptance Criteria) | `#acceptance-criteria` (`#persistence-validation-and-delivery` preserved) | Eligibility, recovery, authorized predecessor lookup & operational separation preserved; 0 broken links |

Growth across the five files (+1,975 to +4,712 LF chars each) comes strictly from adding the standardized `Objective`, `Scope and exclusions`, `Cross-layer contracts`, and split `Business` / `Applicable Global Acceptance Criteria` sections while preserving every existing rule and externally linked heading.

### Validation, criteria disposition and review

- **Implementation:** Complete locally on `task/agent-workflow-and-specifications` (Steps 1–6 delivered plus Codex review remediation: structural H2/H3/Status validation, specification-index coverage checks, static-vs-behavioral evidence separation, roadmap reconciliation, provenance precision, and spending preview wording).
- **Validation:** Passed (`plan --changed`, `plan --base 9e132ff8f96c00a3adcbf284b65f74b2d4041652`, `lint`, `typecheck`, `verify:docs-tests`, `verify:docs`, `verify:tooling-fixtures`, `verify:coding-environment`, `verify:ci-policy`, `verify:input-evidence`, `build`, `git diff --check`, `git diff --cached --check`).
- **Criteria status:** A1, A2, B1, C1, D1, E1 satisfied offline and verified by positive/negative fixtures and inspection; F1/F2 static size budgets and rule coverage satisfied, while **routine maintenance/template reads, instruction discovery/adherence, requirement-consistency decisions (F1/F2), and any token/latency/efficiency claim** remain **Pending / Unverified** until separately authorized matched fresh-session runs complete.
- **Independent review:** Initial whole-scope Codex L2 review of `219815b` requested 3 P2 and 3 P3 changes; all 6 findings were resolved as recorded below and **Approved** in the focused independent L2 follow-up review (0 remaining P1/P2/P3 findings).
- **Deployment / Visual acceptance:** Not requested / Not applicable (no application runtime or UI changes).
- **Delivery tracking:** [GitHub Issue #157](https://github.com/bluewuxi/family-ledger/issues/157).

| Codex review finding | Disposition |
| --- | --- |
| P2-01 · Structural heading/Status validation in `docs.ts` | Resolved: separated `markdownHeadings`/`acceptanceSubsections` from `headingAnchors`, enforced H2 `Acceptance Criteria`, H3 subsections inside it, and template `**Status:**`; added negative fixtures for HTML-anchor-only, promoted H2, misplaced H3, and missing Status. |
| P2-02 · Specification index completeness not enforced | Resolved: enforced `productSpecs` membership in `maintained`, index presence (`spec-index-coverage`), acceptance-section link (`spec-index-acceptance`), and 5-spec inventory assertion in `verify-docs-consistency.ts`, with negative fixtures. |
| P2-03 · Static vs. behavioral context claims & Step 1 inputs | Resolved: split static resident-body check from pending behavioral observations and unverified efficiency claims, and reconciled captured vs. outstanding Step 1 evaluation inputs above. |
| P3-01 · `docs/roadmap.md` disagreed with workflow roadmap | Resolved: reconciled `docs/roadmap.md` with local implementation, offline checks, addressed review findings, and pending F1/F2/delivery status. |
| P3-02 · `systematic-debugging` provenance precision | Resolved: preserved `Last integrated: Unknown` for unchanged `systematic-debugging` and documented explicit re-baselining for `brainstorming` and `writing-plans` in `docs/operations/skill-maintenance.md`. |
| P3-03 · Ambiguous spending preview acceptance wording | Resolved: clarified in `docs/specs/spending.md` that preview inserts no spending transactions while preview metadata and tokens may be persisted against the authorized statement batch. |
