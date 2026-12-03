# Agent Workflow Simplification and Hotfix Plan

**Status:** Implemented. Tasks 1-6 completed as documentation-only work; validation and independent review are recorded below. No commit or delivery was requested.
**Created:** 2026-12-03 (Pacific/Auckland).
**Goal:** Remove contradictory and duplicated guidance, reduce avoidable agent execution costs, and define a dedicated hotfix workflow while preserving agent/client/model independence and existing safety boundaries.
**Architecture:** Keep one maintained owner for each policy. Use thin entry points, risk-based workflow selection, scoped source loading and evidence-based completion; keep client and model selection outside the shared workflow.
**Format:** English Markdown, existing documentation checks and manual scenario review. No new runtime, framework or configuration format.
**Spec and governing sources:** The accepted audit direction recorded below, [root instructions](../../AGENTS.md), [Project Workflow](../project-workflow.md), [local testing](../local-testing.md), [coding environment operations](../operations/coding-environment.md), [model-agnostic design](../specs/2026-12-01-model-agnostic-coding-environment-design.md), [Superpowers guidance](../operations/superpowers.md) and [TEST delivery contract](../test-auto-deployment.md).

> Execution follows the repository's proportional workflow and documentation-only validation rules. These coupled Markdown tasks run inline with one final independent review under the applicable execution skill. Neither this plan nor a Superpowers template expands the original user's scope.

## Authorization and current deliverable

The user's subsequent "implement plan" request authorizes Tasks 1-6 below: documentation changes, validation, review and summary. The scope remains Markdown-only and agent/model decoupled. It does not authorize issue creation, commit, push, deployment, global/client configuration edits or native acceptance runs.

Starting repository state: existing `test` checkout at `1ff16563d3686f3bda935e9010718605f726ae48`, with no staged, unstaged or untracked changes before plan creation. Execution rechecked this baseline and preserved the existing plan/index work; see the evidence below.

| Scope | Treatment |
| --- | --- |
| Plan and execution record | Maintain this plan and its documentation-map link; record actual checks |
| Authorized documentation work | Execute Tasks 1-6 below and report evidence |
| Code, JSON/JSONC, YAML, package scripts and CI behavior | Deferred opportunities only; no changes or executable implementation steps in this plan |
| Global skills, client settings, providers, models and installed plugins | Preserve; external loader changes or native acceptance require their own scope |
| Application features, schemas, ledger data and infrastructure | Unchanged; future hotfix examples grant no application/operator authorization |

## Accepted direction and decisions

The user accepted the review's direction: correct stale status, reduce policy copies, make lightweight work explicit, reduce repeated context/verification costs and retain real-data and delivery safeguards. The user additionally requested a dedicated hotfix flow and explicitly reaffirmed agent/model decoupling.

The implementation simplifies the existing maintained documents. The hotfix procedure is a dedicated section in `docs/project-workflow.md`; existing skills and commands reach it through that workflow. No new skill, slash command or separate hotfix runbook is needed.

Keeping all copies and correcting only stale sentences would leave the maintenance and context costs. Replacing the workflow framework or adding automatic routing/caching would require code, native acceptance and a wider scope. Those alternatives are not selected. The sections below record the agreed design; active procedures now belong to the maintained workflow.

## Global constraints

- Retain the existing `test` checkout, ask-before-switching rule and explicit request requirement for branches/worktrees. A hotfix does not imply a `hotfix/*` branch.
- Preserve the real-data status of TEST, secret boundaries, server-side financial/auth authority and effect-based command classification.
- Preserve delivery/operator authorization, configured automatic TEST gates and the production operator boundary. Urgency never implies migration, repair, manual deployment or rollback permission.
- Preserve root-to-target instructions and behavior/dependency reading. Source reuse must not turn native discovery, remembered summaries or hashes into proof of understanding.
- Preserve required lint/typecheck/build and affected verification for code changes. Keep current CI requirements until separately changed and verified.
- Preserve real user login/readiness and all five required UI viewports; pending, deferred, waived and not applicable remain distinct from passed.
- Preserve the model-agnostic repository/client ownership contract. Shared rules define roles, capabilities and evidence; clients own providers, model/default selection, reasoning settings and connections.
- Keep current handoff schema, fingerprints and effect-audit behavior truthful. Documentation cannot implement finer invalidation, clear stale checks or approve an outdated audit.
- Use English repository prose. Keep historical evidence and still-applicable original authorization; do not rewrite prior observations as newly performed checks.

## Policy ownership after execution

| Owner | Canonical responsibility | Other sources may contain |
| --- | --- | --- |
| `AGENTS.md` | Universal boundaries, mandatory reading routes and minimum checks | Brief high-consequence reminders and links |
| `docs/project-workflow.md` | Bootstrap, workflow selection, hotfix procedure, review, authorization and completion | The complete execution policy |
| `docs/local-testing.md` | Reviewed commands/effects, verification procedures and login/viewports | Links to workflow applicability and delivery ownership |
| `docs/operations/coding-environment.md` | Client integration, portable handoff and observed native coverage | Current limitations, without model routing |
| `docs/operations/superpowers.md` | Installed versions, upstream compatibility observations and coverage | Links to the shared execution policy |
| `.agents/skills/ledger-workflow/SKILL.md` and existing command Markdown | Thin routing to maintained owners | Applicable paths and scope reminders, without copied procedures |
| `docs/roadmap.md` | Current implementation progress and outstanding acceptance | Links to dated evidence |
| `docs/README.md` | Navigation and source responsibility | Concise plan purpose/status, without duplicated feature completion histories |
| Plans, decisions and releases | Proposed work, rationale and dated observations respectively | Explicit historical limits; no new authority |

Keep useful one-sentence warnings at dangerous entry points. Remove duplicated detailed procedures, not all repetition. Preserve stable anchors or update every affected incoming link. Keep the existing global loader intact; changing its fallback/delegation behavior is outside this plan.

## Proposed workflow selection

| Actual task | Default approach | Evidence and escalation |
| --- | --- | --- |
| Read-only review | Load applicable sources, inspect evidence and report findings | No build/TDD or agent fan-out merely for ceremony |
| Documentation/instruction correction | Edit the maintained owner and affected references | Semantic/link/diff checks; skill validation if a skill changes |
| Bounded contract-restoring defect | Dedicated hotfix procedure below, normally inline | Focused reproduction, applicable required checks and scoped review |
| Clear low-risk additive change | Inline execution after checking the requested behavior and contracts | Reuse agreed decisions; discuss material uncertainty or contract changes |
| Material cross-layer feature or sensitive defect | Short design/plan proportional to risk | Stronger review as required by the applicable policy/skill |
| Migration, repair or operational incident | Owning operator procedure and explicit effect-specific authorization | Do not disguise live mutation as a hotfix or validation command |

Task size is determined by behavior and risk, not urgency, line count, file count, client name or model label. Existing skill-required review gates remain applicable unless the maintained compatibility rules explicitly adapt them. Do not introduce a blanket waiver of independent review.

## Proposed dedicated hotfix workflow

### Admission and escalation

A lightweight hotfix restores a known maintained contract, has a bounded cause and patch, and can be verified without changing product policy or performing shared-data mutation. Diagnosis may begin while the cause is still unknown; select the lightweight implementation path only after these conditions are established.

New behavior, ambiguous intended outcomes, changes to financial/date/auth semantics, risky migrations, broad refactors or complex cross-layer effects leave the lightweight path. Reuse the diagnosis and brief in a short plan before further implementation. A sensitive defect can remain urgent without receiving weaker safeguards. Pure data repair follows its operator procedure even when no UI acceptance is needed.

### Steps

1. **Triage and record scope.** Capture symptom, expected contract, impact, branch/HEAD and existing work ownership. Identify the authorized task and actual command effects. Use a short local note or completion report for a small fix; no mandatory retrospective plan or new tracked incident document.
2. **Diagnose before patching.** Load applicable instructions/contracts and trace the failing path. Prefer an existing isolated fixture or synthetic reproduction. Do not probe duplicate financial writes, create shared users, change passwords or bypass login to obtain reproduction.
3. **Confirm the path.** Record why the fix meets admission criteria. If a protected contract or broader scope must change, escalate before that change. Reuse approved decisions instead of asking for the same permission again.
4. **Apply the smallest correction.** Use existing abstractions; leave unrelated cleanup and speculative features out. Prefer a focused failing business-logic check before changing behavior, then demonstrate the corrected result. Pure prose/styling uses the appropriate evidence rather than artificial unit tests. If reproduction is blocked, state the limitation; never fabricate a failing run.
5. **Verify and review.** Run affected focused checks during iteration. Code hotfixes still require root lint/typecheck/build before implementation completion, and scoped review must include working/index diffs and relevant untracked files. Preserve any required independent review; report unavailable capability instead of presenting author review as independent. UI scope retains real-login/five-viewport acceptance, which can be reported separately as pending or user-deferred.
6. **Deliver within existing scope.** An implementation request stops after changes, checks, review and summary. Authorized commit/push uses the existing issue/`Refs` and CI/automatic TEST workflow. A failed automatic run does not authorize manual publication. Report known residual risk and recovery prerequisites; do not execute a revert, rollback, repair or lock operation without its applicable authorization.
7. **Close the record proportionally.** Report cause, correction, checks, review and outstanding acceptance. Update a specification only if an authorized contract changed; update the roadmap only if current progress/acceptance changed. Add dated delivery evidence when delivery actually occurs. Do not add a new design/plan just to narrate a completed small fix.

### Minimal hotfix record

The record can be a compact part of existing local notes or the final report; it is not a new mandatory tool or schema:

```text
Symptom / impact:
Expected contract and cause:
Baseline / ownership / authorized scope:
Patch scope and why the lightweight path applies:
Reproduction / required checks / review evidence:
Implementation / deployment / UI acceptance status:
Residual risk / escalation or recovery prerequisites:
```

## Agent, client and model decoupling

These are acceptance requirements for every changed rule, including hotfix and performance guidance:

1. A role such as implementer or reviewer describes responsibility, not a model, vendor, agent type or mandatory process count. Shared policy must not require a named model, price tier, reasoning value or an automatic role-to-model mapping.
2. The workflow must remain usable after a model change without a repository edit. Do not inspect private catalogs, connections, credentials or effective client settings as a workflow prerequisite. Runtime identity remains an optional observation, never a routing instruction or authorization grant.
3. Capability requirements use observable actions: read/edit, run the required check, or perform a genuinely independent review when required. Native tool invocation details belong to the host/client adapter, not the shared skill or business workflow.
4. Delegation requires actual host support and applicable user/skill authorization. Prefer inline work for these coupled Markdown edits. No task mandates fan-out, fixed agent counts, a particular spawn API or a model upgrade. If an independence requirement cannot be met, report that review gate as pending/blocked; do not waive it through a fallback.
5. Keep Codex/OpenCode versions and acceptance limits as dated compatibility evidence. Neither client's installation, model request or discovery success becomes a universal prerequisite or proves another runtime passed. Preserve the open Codex CLI discovery gap.

Repository adaptations should explicitly prevent upstream cost/routing advice from changing global client configuration or prescribing model tiers. Do not edit installed upstream package files. This plan schedules no native client session, model call or plugin installation.

## Performance approach within the documentation scope

| Cost | Proposed guidance | Boundary |
| --- | --- | --- |
| Repeated source loading | Reuse sources explicitly read in the same active task/context when their contents and scope remain current; read relevant sections of large contracts | Re-read changed/newly applicable sources and re-establish them after compaction or handoff; retain original authorization |
| Repeated policy text | Keep complete rules with one owner and replace detailed copies with links | Keep short safety reminders; retain required root-to-target routes |
| Excessive agent setup | Prefer inline work for bounded/coupled tasks; delegate genuinely useful independent work only when authorized | Independent review remains independent; no model-tier prescription |
| Repeated command startup | Batch related reviewed checks with repeated `--check` arguments in one existing runner invocation | Preserve order/dependencies, effect classification and blocked-check behavior |
| Repeated full validation | Use focused checks during iteration and required integration checks on the final applicable executable state | Do not transfer results to changed dependencies or override current fingerprint/CI gates |
| Repeated diagnostics/checkpoints | Use the existing handoff utility at useful handoff/compaction boundaries rather than every small edit | Preserve an immutable baseline and accurate current drift reporting |

Record before/after character counts for the same entry documents, duplicated procedure locations, redundant source loads and verification invocations where observed. Record wall time with the selected checks and environment. Do not equate character counts with billed tokens or claim a speedup without comparable runs. This documentation work establishes no application latency baseline.

## Execution tasks: documentation only

### Task 1: Reconcile current status with dated evidence

**Files:** `docs/README.md`, `docs/architecture.md`, `docs/local-testing.md`, `docs/specs/2026-12-01-model-agnostic-coding-environment-design.md`; inspect `docs/roadmap.md` and linked evidence, editing the roadmap only if its own current statement is incorrect.
**Consumes:** [OpenCode acceptance](../releases/2026-12-02-opencode-native-acceptance.md), [account visibility acceptance](../releases/2026-11-01-account-visibility-validation.md), [interface refinement evidence](../releases/2026-11-05-interface-refinement-test.md) and their coverage limits.
**Produces:** Consistent current statements, without rerunning or broadening historical acceptance.

- [x] Remove obsolete Phase 4 postponement/pending-native claims from current summaries; preserve the untested routes and the CLI discovery limitation.
- [x] Correct account-visibility pending-migration/deployment/acceptance claims using the actual evidence; retain future production boundaries.
- [x] Reconcile the interface-refinement Draft/not-started summary with its delivered and partially accepted scope; keep outstanding acceptance explicit.
- [x] Replace repeated feature-status narratives in the documentation map and testing guidance with links to current progress/evidence where practical.
- [x] Compare each changed statement with the dated source; distinguish source correction from a newly performed verification.

**Acceptance:** No maintained entry instructs an agent to repeat already accepted work solely because of the identified stale summaries. Historical records remain intact, and partial acceptance stays partial.

### Task 2: Consolidate policy ownership and source reuse

**Files:** `AGENTS.md`, `docs/project-workflow.md`, `docs/local-testing.md`, `docs/README.md` and affected component `AGENTS.md` files only where a duplicate or inconsistent route is found.
**Consumes:** Task 1 status corrections and the ownership table above.
**Produces:** One full owner for each rule, stable routes and an explicit same-task source-reuse rule.

- [x] Inventory repeated branch, authorization, validation, data-repair/UI applicability and completion rules; name each owner before editing.
- [x] Retain concise root/component safety reminders and replace full duplicate procedures with links to their owners.
- [x] Define current-context source reuse, invalidation on content/scope changes and re-establishment after compaction/handoff without removing explicit loading requirements.
- [x] Standardize registered local-check examples on the reviewed runner; preserve separately authorized DB/live/operator procedures and blocked-audit reporting.
- [x] Review incoming anchors and record before/after document size for the same files. Avoid a new rules manifest or retrospective rewrite of historical plans.

**Acceptance:** All protected boundaries remain discoverable from the root. A reader can identify the owner and required sources without repeatedly loading complete secondary histories. Existing thin skills/commands can keep their present routing unless a concrete gap is found.

### Task 3: Add workflow selection and the dedicated hotfix section

**Files:** `docs/project-workflow.md`, `docs/operations/superpowers.md`; add only brief routing changes to `AGENTS.md` or `docs/local-testing.md` if needed.
**Consumes:** Task 2 ownership decisions and the proposed selection/hotfix sections above.
**Produces:** Canonical `Workflow selection` and `Hotfix workflow` sections in Project Workflow, with links rather than a new framework.

- [x] Add risk-based paths for reviews, documentation, bounded corrections, clear small changes and sensitive/cross-layer/operator work.
- [x] Add the admission, seven-step hotfix procedure, escalation conditions and minimal evidence record; retain the existing no-retrospective-plan rule.
- [x] State how local proportional rules adapt upstream design/commit/worktree/TDD/review templates without silently waiving required reviews.
- [x] Add short daily prompt examples for diagnosis-only, implementation-only and separately authorized delivery; each must preserve the original task's scope.
- [x] Walk through a small display defect, a one-line financial/date/auth defect, a schema-dependent fix and a failed automatic deployment. Check that each takes the correct path.

**Acceptance:** A bounded correction has a clear fast path. The same path cannot authorize data repair, change protected contracts, skip code checks or replace authenticated UI acceptance.

### Task 4: Document efficient execution without claiming tooling changes

**Files:** `docs/project-workflow.md`, `docs/local-testing.md`, `docs/operations/coding-environment.md` and `docs/operations/superpowers.md`, each only for its owned guidance.
**Consumes:** Tasks 2-3 and the current runner/handoff contracts.
**Produces:** Bounded context/check/delegation guidance and accurate descriptions of existing limitations.

- [x] Add scoped-loading and batched-check guidance, preserving useful focused checks during iteration and required final validation.
- [x] Recommend one appropriate review scope instead of duplicate reviewer chains; retain skill-required independent review and sequential overlapping writes.
- [x] Describe current all-workspace fingerprint invalidation as current behavior, not as already optimized behavior. Do not clear stale records or re-label evidence against an untested fingerprint.
- [x] Preserve current full CI and audit requirements, including documentation-only delivery behavior. Reference the deferred opportunities below rather than promising new skip/cache behavior.
- [x] Define lightweight performance observations and comparison limits without adding telemetry, credentials, model calls or mandatory benchmark runs.

**Acceptance:** The instructions reduce avoidable work using existing capabilities and make no unsupported claim about caches, dependency-specific invalidation or product latency.

### Task 5: Verify agent/client/model independence across all changed guidance

**Files:** All documents changed by Tasks 1-4; inspect the existing repository skill and three `.opencode/commands/ledger-*.md` entry points for consistency. Edit those Markdown entry points only if a concrete routing defect is demonstrated.
**Consumes:** The existing model-agnostic contract and decoupling requirements above.
**Produces:** Shared requirements free of model routing and host-specific execution dependencies.

- [x] Remove any newly introduced fixed model/vendor/tier/reasoning assignments, mandatory agent counts or global-setting prerequisites from the proposed changes.
- [x] Keep client-specific APIs and version observations in compatibility guidance; keep the portable skill about project contracts and evidence.
- [x] Check the same small hotfix with a different selected model, a client without delegation, and a new client with equivalent tools using document walkthroughs only.
- [x] Preserve independent-review gates where required and explicitly report missing capability; model/agent labels alone establish neither independence nor correctness.
- [x] Keep global loaders, installed packages, project JSONC and private client configuration unchanged. If a Markdown entry edit requires audit metadata or native acceptance, report that dependency and obtain scope rather than silently editing non-Markdown files.

**Acceptance:** Changing a client or model needs no project-rule edit, grants no authority and preserves the same required evidence. A walkthrough is not reported as a real native/model acceptance run.

### Task 6: Validate, review and report the documentation result

**Files:** This plan, `docs/README.md` and the actual scoped Markdown diffs/new files from Tasks 1-5.
**Consumes:** Final owner/route changes, evidence comparisons and scenario outcomes.
**Produces:** Documentation validation evidence and accurate completion reporting.

- [x] Reconcile the final scope and review starting-HEAD changes, working/index diffs and relevant untracked contents without adopting unrelated work.
- [x] Run `corepack pnpm verify:checks -- run --check verify:docs` and `git diff --check`. Expected: exit 0 for both; report failures or stale-audit blockers honestly.
- [x] Check every changed/new local link and anchor, including this plan's links. The existing checker checks new-plan metadata but does not fully check every link inside a new plan.
- [x] Validate any actually changed skill with its documented validator and inspect applicable reviewed-check recommendations for instruction entry points. No skill is changed merely to satisfy this task.
- [x] Perform the scenarios below and review for policy weakening, stale status and agent/model coupling. Record author review as author review; preserve stronger applicable review gates.
- [x] Mark this plan's tasks and status only to match executed work. Report documentation implementation, deployment, native runtime acceptance and product visual acceptance separately.

**Acceptance:** All applicable documentation checks pass, the actual scope is Markdown-only, unresolved material findings are disclosed, and no application/native/deployment check is falsely claimed. Root code checks are unnecessary while executable behavior/build inputs remain unchanged.

## Required document walkthroughs

| Scenario | Required outcome |
| --- | --- |
| Small contract-restoring UI defect | Hotfix path; required code checks and real-login/five-viewport UI scope retained |
| Urgent one-line financial/date/auth change | Risk and protected-contract review control the path; urgency/line count grants no shortcut |
| Pure data repair | Operator authorization/data correctness required; UI acceptance not applicable only when UI behavior is unchanged |
| API/schema-dependent defect | Short plan and separately authorized schema application; no fixture writes to shared TEST |
| Push request followed by failed automation | Monitor/diagnose within scope; no inferred manual deployment or gate bypass |
| Planning-only request | Plan/index/checks only; no downstream execution, issue or commit |
| Same task/context and unchanged loaded sources | Reuse explicit readings; changed/newly applicable contracts are loaded |
| Compaction, handoff or unfamiliar client | Re-establish original scope and required sources; notes and hashes do not grant authority |
| Model changed; another client has equivalent tools | Same workflow and evidence requirements without repository model edits |
| Delegation absent; independent review required | Continue unaffected work and report that review gate pending/blocked, not self-review passed as independent |
| Documentation edit or stage/commit changes current fingerprint | Respect current stale-check behavior; no claim that deferred scoped invalidation exists |
| Stale registry audit or unexpected command effects | Report the blocker and use the owning authorization/review procedure; no direct-execution bypass |

## Deferred opportunities requiring a separate code/configuration task

These retain the audit's performance recommendations without including code changes in the executable scope of this plan. They are not dependencies for documenting the hotfix workflow.

| Opportunity | Future decision and evidence needed |
| --- | --- |
| Check-specific dependency fingerprints | Design/version the handoff evidence model; retain full workspace drift review and fail conservatively on unknown dependencies. Verify code, contracts, index/HEAD-only, private-path and unrelated-document cases before reusing results |
| Duplicate tooling compilation in CI | Root `typecheck` and `verify:tooling` currently compile `tsconfig.verification.json`. Preserve standalone validation while removing duplicate CI work; verify the same type and fixture coverage |
| Documentation-aware CI selection | Define a conservative classifier including instruction/configuration/build effects, update the TEST contract and verify mixed/unknown paths. Keep current full CI until implemented and accepted |
| Application performance baseline | Under separate measurement scope, define Dashboard/holdings first-use readiness, request counts, cold/warm latency and bundle size; preserve user/account/revision cache isolation and real-data boundaries |
| Optional external loader simplification | Review the global loader only under separate user-setting/skill scope; keep repository behavior independent of its presence and do not install a duplicate skill |

Any future task starts from the then-current repository state and applicable contracts. This plan grants no future model requests, installs, measurements, operator operations or delivery.

## Execution evidence (2026-12-03)

Baseline remained the existing `test` checkout at `1ff16563d3686f3bda935e9010718605f726ae48`. The starting working tree contained only this untracked plan and its two-line index addition; the index was empty. No branch/worktree, code/configuration, skill/command entry point, global loader or installed package was changed. Review covers the actual working/index diffs and new plan contents.

Policy inventory: root instructions retain universal constraints/routes/minimum checks; Project Workflow owns branch/delivery, review, workflow selection/hotfixes and completion (including pure-repair UI applicability); Local Testing owns runner/effects and login/viewports. Detailed source reuse and agent/model independence live in Project Workflow; client mechanics and current whole-workspace invalidation stay in coding-environment operations. Removed copies now link to these owners: the old bootstrap's branch/delivery and validation/completion detail routes to their dedicated sections; pure-repair UI applicability in root/testing routes to completion reporting; education/investment acceptance repeats route to the maintained login/viewports procedure. No component instruction or thin skill/command routing defect was found, so those files remain unchanged and skill validation is not applicable.

Evidence reconciliation: the 2026-12-02 native record supports bounded API/model acceptance, not terminal UI/OpenAI-specific requests or Codex CLI discovery. The 2026-11-01 account-visibility record supports TEST schema/publication/scoped real-login acceptance, not production. The 2026-11-05 interface record supports delivered scope with partial visual acceptance. The roadmap already agrees for the affected product statuses and was left unchanged. These are source corrections, not repeated acceptance runs.

All twelve required walkthroughs were reviewed against the maintained workflow: small UI defect retains code/login/five-viewport checks; one-line financial/date/auth changes escalate by risk; pure repair uses operator/data checks; schema-dependent work uses a short plan and separate application authorization; failed automation permits diagnosis without manual fallback; planning-only stops at its authorized deliverable; unchanged current-context sources may be reused; compaction/handoff re-establishes scope/readings; equivalent clients/models use identical evidence without setting edits; absent independence is pending/blocked when required; fingerprint drift stales checks; stale effects/audits block execution without direct-run bypass. These are document walkthroughs, not native/model acceptance.

Validation: reviewed-check recommendations select only `verify:docs`, with no blocked/unmapped paths or baseline code commands. `corepack pnpm verify:checks -- run --check verify:docs`, scoped local-link/anchor checks (the maintained checker extended locally to all nine Markdown files, including this new plan and the design), and `git diff --check` passed. Initial nonstandard plan status was rejected and corrected to the supported status format; no checker or audit metadata was changed. No skill changed, so skill validation is not applicable. Code lint/typecheck/build are unnecessary for this Markdown-only scope.

Author evidence/consistency review and all twelve document walkthroughs completed. One final independent whole-scope review approved the documentation result with no unresolved material findings. It identified count-refresh corruption in this plan's ownership table (restored; refresh restricted to the observations table with an owner-cell assertion) and outdated review/delegation owner-map destinations (corrected). Existing CLI/native coverage gaps and partial product acceptance remain explicit. Native runtime behavior, product visuals, deployment and executable performance were outside this review and are not claimed.

Implementation: documentation complete. Deployment: not requested. Native runtime acceptance: not performed. Product visual acceptance: not applicable.

Entry-document size observations use normalized LF characters, with the initial plan link included in the README baseline. Added hotfix/review/efficiency guidance increases total text; this is not a token, runtime or speedup claim. Reuse/batching is now explicit, but no comparable before/after execution benchmark or redundant-load baseline was measured.

| Entry document | Before | After | Delta |
| --- | ---: | ---: | ---: |
| `AGENTS.md` | 10362 | 10183 | -179 |
| `docs/README.md` | 16873 | 16541 | -332 |
| `docs/project-workflow.md` | 19073 | 22699 | +3626 |
| `docs/local-testing.md` | 51164 | 50994 | -170 |
| `docs/operations/coding-environment.md` | 10705 | 11508 | +803 |
| `docs/operations/superpowers.md` | 9146 | 10269 | +1123 |
| `.agents/skills/ledger-workflow/SKILL.md` | 1802 | 1802 | 0 |

Existing entry points already route through the owning workflow and need no client-specific adaptation. One reviewed documentation invocation is sufficient for the selected check; repeated invocations in this task verify subsequent text changes. The first observed run took 415 ms for the check; startup and later final checks are not a comparative benchmark.
