# Project Workflow

Use [reading by task phase](#reading-by-task-phase) to load this document's applicable sections before their work. [AGENTS.md](../AGENTS.md) holds universal constraints and behavior-reading routes; the [documentation map](README.md#maintained-sources) locates contract owners. The [adopted decisions](decisions/rules-cleanup-decisions.md) retain authorization policy and [client and skill operations](operations/coding-environment.md) retain current client guidance. These references are not an instruction to load every linked document.

## Reading by task phase

Read this core workflow for task entry, risk selection and ordinary design/review. Load the linked detailed procedures only for the phase/effects in the table below; the procedures are stored separately so reading the core does not load release, migration or client-setup detail. Reuse current readings; never claim an unread contract was inspected.

Narrow explanations/source-specific read-only questions use resident root rules plus the affected source. For design/planning, diagnosis, code/operation review, edits or delivery, read [shared bootstrap](#shared-task-bootstrap) and [workflow selection](#workflow-selection), including risk/capability rules, at task entry/recovery. Then load applicable sections below, root-to-target instructions and affected contracts before their effects. Advancing phases retains later gates; a section link selects its scope, not every outgoing link.

| Phase or effect | Additional required sections |
| --- | --- |
| Explanation/status within established context | Reuse valid context; refresh changed, missing or newly applicable sources only |
| Narrow explanation/source-specific read-only question | Resident root plus affected source; no full-workflow bootstrap or operational procedure |
| Read-only review/diagnosis | [Review](#review) for scope/evidence; [command effects](#contract-ownership-and-command-effects) before diagnostics; affected contracts |
| Design or formal plan | [Documentation maintenance](#documentation-maintenance); relevant protected contracts; capability selection determines whether a formal artifact is needed |
| Repository edits, including instructions/docs | [Workspace/task branches](#workspace-and-implementation), [validation](#validation), [review](#review), [completion](operations/project-workflow-procedures.md#completion-reporting); documentation maintenance for affected docs; [hotfix](#hotfix-workflow) only when admitted |
| Running verification or browser acceptance | Validation and the [verification entry point](local-testing.md#verification-entry-point); actual command effects and affected checks; [authenticated acceptance](local-testing.md#authenticated-browser-acceptance) for UI scope |
| Commit/push/integration/publication | [Delivery scope](operations/project-workflow-procedures.md#delivery-scope-and-workflow), review and completion; applicable TEST/PROD contracts and current release evidence |
| Migration/repair/live infrastructure or recovery | Delivery scope plus the owning operator contract and immediate live preconditions; [Windows migrations](operations/project-workflow-procedures.md#applying-database-migrations-on-windows) when applicable |
| Client/skill setup or portable handoff | [Compatibility](operations/project-workflow-procedures.md#client-and-skill-compatibility) and relevant [coding environment](operations/coding-environment.md) / [native skill guidance](operations/coding-environment.md#current-repository-native-skills) sections |

Root instructions remain resident. Method skills load for the selected capability; their names/links do not create a mandatory skill chain. Reuse explicitly read current material rather than reloading it for every follow-up. Loading a procedure grants no operation authority; effect-specific authorization and all applicable L2/L3 review, data, login and release safeguards remain unchanged.

## Workspace and implementation

Before editing, inspect `git branch --show-current`, HEAD and `git status --short`. Use the selected checkout and the task-branch rule below. The maintained branches are `main` for PROD and `test` for isolated TEST, with separate release paths described in [branch and release ownership](deployment.md#branch-and-release-ownership).

Preserving a checkout protects existing work; it does not select the first delivery branch. Local implementation/acceptance on `main` is not permission to commit or integrate the change there first. Repository delivery follows the TEST-first order below, including documentation, project instructions and coding-client configuration.

### Task branches

A development request authorizes creating one local `codex/<topic>` branch from a confirmed `test` ref in the selected checkout. Record the source ref/HEAD; refresh it when currency is uncertain rather than fetching for every conversational turn. Reuse a branch only when it already belongs to the same task. Pure documentation uses the same lightweight branch rule without adding a worktree, plan or verification ceremony solely for branching. Read-only work needs no branch.

Before any branch operation, reconcile staged, unstaged and untracked ownership. Carry existing changes only when their task ownership and the intended base are established; verify preservation. If a safe transition from the selected checkout/base is uncertain, continue safe preparation and resolve that boundary before editing. Never automatically stash, reset, discard, overwrite another branch or incorporate unrelated work. A branch derived from an unqualified main/feature HEAD is not a confirmed test baseline.

Do not edit or commit directly on `main` or `test` without an explicit bounded exception; urgency and small scope are not exceptions. Branch creation grants no commit, push, merge, PR, deletion or deployment authority. Worktrees require explicit authorization and a concrete isolation/parallel-work need; the default is a local branch in the selected checkout. Switching to unrelated branches or maintaining branches outside authorized integration is not implied. Delivery follows the separate scope below.

Prefer small vertical slices, changing only the necessary layers in this order: shared types/validation, migration if needed, repositories, services, routes/handlers, frontend API client, frontend components, documentation, and validation. Update architecture, schema, API, auth, deployment, and roadmap documentation when their decisions change.

## Documentation maintenance

Use the [documentation map](README.md) to locate maintained contracts and historical records. Formal implementation plans are version-controlled repository documents; creating or editing one does not authorize issue creation, commit, push, or deployment. Keep temporary drafts, private source data, migration mappings, backups, and diagnostic output in ignored local locations. Mark plan status explicitly and link final contracts and delivery evidence when available.

Place maintained product specifications in `docs/specs/`, new dated plans in `docs/plans/`, operator procedures in `docs/operations/`, adopted decisions in `docs/decisions/`, and release evidence in `docs/releases/`. Cross-layer contracts and workflow entry points remain directly under `docs/`. Update incoming links and each moved document's relative links whenever relocating a file. Follow the naming guidance in the documentation map.

For follow-up changes within the same uncommitted change set, revise the existing design and implementation plan in place so they describe the final agreed scope, decisions, tasks and acceptance status. Update affected specifications, runbooks, execution records and incoming links consistently. Replace obsolete tasks and round-by-round amendment narratives with the consolidated result; retain concise decision rationale, actual operations/validation evidence, unresolved findings and authorization limits. Preserve unrelated work and committed historical evidence. When no design or plan exists, follow the proportional-planning rules rather than creating retrospective documents solely for a routine correction.

A small hotfix does not require a retrospective plan. If it restores specified behavior, retain the existing specification and add focused verification where appropriate. User-authorized behavior changes require updates to the affected specification and API/schema/auth contracts. Update operational guidance when procedures change. Record actual delivery and its checks in dated release evidence, with issue/commit references when authorized and available. Update the roadmap only when current progress or outstanding acceptance changes. Complex cross-layer changes, data repairs, or risky migrations warrant a short implementation plan before execution.

Default to the owning document. Update summaries, plans and roadmaps only when materially affected status or a contradiction requires it; routine work needs no new receipt or duplicate checklist. The maintained [workflow design and flowchart](specs/2026-12-09-project-workflow-design.md) summarizes selection and stopping rules. Update that diagram in the same change when routing, review triggers or completion boundaries change; it links to policy owners rather than replacing them.

Keep maintained specifications focused on durable behavior and repeatable acceptance criteria. Plans preserve implementation history; dated release records preserve deployment and acceptance evidence. Historical authorizations and one-time cutover assumptions do not apply to future operations. README's opening bilingual project description is the sole documentation-prose language exception defined in AGENTS.md.

## Shared task bootstrap

These execution requirements apply to every coding client and selected model. Before acting, read root instructions, this bootstrap, workflow selection and applicable sections from [reading by task phase](#reading-by-task-phase), plus root-to-target instructions and affected behavior/dependency contracts. Inspect branch, starting HEAD, staged, unstaged and untracked work. Native discovery is supplementary; explicitly include these sources and section scopes in handoffs. The portable [ledger-workflow skill](../.agents/skills/ledger-workflow/SKILL.md) routes to these owners. Client setup and local handoffs use coding-environment guidance only for those tasks.

Reuse sources explicitly read in the same active task/context while their contents and applicability remain current. Read relevant sections of large contracts rather than complete secondary histories. Reload changed or newly applicable sources. After compaction or handoff, re-establish original scope/authorization and explicitly load required sources; notes, discovery and hashes alone do not prove understanding or grant authority.

Bootstrap applies at task entry, not every conversational turn. Explanations, suggestions and status questions within an established task can use current context without another repository scan, rule reload or verification run. Before a mutation or delivery, confirm relevant workspace/input currency; recheck when another actor, changed scope, stale context or observed drift makes it uncertain. This does not waive task entry, context recovery, applicable-contract reading or immediate live-operation preconditions.

For a continuation, identify the prior result, its source revision or input set, exact target/environment, covered effects and relevant changes since it was established. Reuse evidence only while those inputs, dependencies and applicable contracts remain valid. A matching document or fixed age alone does not establish currency. Changed inputs, observed drift, unknown outcomes or an interrupted operation invalidate the affected evidence; refresh that scope and its dependents. Immediately before a destructive effect, refresh volatile target status, locks, ownership, dependencies and writer/job containment under the owning operator procedure. Reusing historical evidence does not replace these live preconditions.

Select the path below and load its validation, review, delivery and completion sections before their applicable effects under the phase table. These owners apply across agents, clients and models; unused later phases need not be read in advance. Client integration and portable handoff mechanics remain in [coding environment operations](operations/coding-environment.md).

## Workflow selection

Choose by affected behavior and risk, not urgency, line/file count, client or model label. Reuse approved decisions; discuss material uncertainty or a proposed contract change before implementing that change.

| Actual task | Default approach | Required evidence or escalation |
| --- | --- | --- |
| Read-only review | Scoped source/evidence inspection | Findings; no build/TDD or agent fan-out for ceremony |
| Documentation/instruction correction | Edit the maintained owner and affected references | Meaning/consistency/link/diff checks; validate changed skills |
| Bounded contract-restoring defect | [Hotfix workflow](#hotfix-workflow), normally inline | Diagnosis, focused reproduction, applicable checks and review |
| Clear low-risk additive change | Inline after checking requested behavior/contracts | Reuse agreed decisions; escalate material uncertainty or contract changes |
| Sensitive defect or material cross-layer feature | Proportional design discussion and short plan | Protected contracts and applicable stronger review gates |
| Migration, repair or operational incident | Owning operator procedure | Explicit effect-specific authorization; no implied live mutation |

Complex cross-layer work, data repair and risky migrations warrant a short plan before execution. A small correction restoring specified behavior needs no retrospective plan. Use `docs/specs/YYYY-MM-DD-<topic>-design.md` for proposals and `docs/plans/YYYY-MM-DD-<topic>.md` for plans; mark approval/status and link affected maintained contracts. Approval does not silently replace those contracts. Follow [documentation maintenance](#documentation-maintenance).

### Benefit and maintenance cost

Choose the simplest approach that meets the maintained contracts at this project's small household scale. For material architecture, security, abstraction, automation or process choices, weigh the concrete user/correctness/risk-reduction benefit against implementation, verification, recurring maintenance, operational friction and recovery costs. Prefer existing mechanisms and reusable boundaries. Additional precision, hypothetical future use or more safeguards alone do not establish a worthwhile benefit. Explain material trade-offs briefly in the existing design, plan or result; routine work needs no separate cost report, scoring system or approval step.

For IAM design, prefer reusable project/environment-scoped policies using bounded resource-name/path patterns and supported ownership conditions when they meet the required isolation and action boundaries. Assess the actual capabilities included by a pattern; constrain account, region, actions and role delegation where applicable. Per-resource generated-ID grants are justified when supported namespace/condition scopes cannot express the needed boundary, resources have shared/uncertain ownership, privilege escalation is at issue, or a maintained contract explicitly requires exact resources. Extra enumeration needs a concrete reason rather than being the automatic definition of safer design.

This principle does not change existing exact-resource contracts or authorize a live policy change. Propose a scoped change to the owning contract when its maintenance cost is disproportionate; preserve the current gate until that change is explicitly approved. Naming patterns do not establish operation ownership: current target/dependency checks, locks, recovery safeguards, TEST/PROD isolation, secret protection and separation of ordinary publication from provisioning retain their owning requirements. A proportionate permission design and verification of an exact execution target are separate decisions.

### Risk and capability selection

First identify the requested phase: analysis, design, implementation or operation. A read-only review stays read-only even when its subject is a high-risk operation. Classify implementation risk by actual effects, uncertainty, affected contracts and reversibility:

| Level | Admission | Default safeguards |
| --- | --- | --- |
| L0 | Prose/format corrections without behavior or enforcement changes | Author semantic/link/diff checks; no automatic agent dispatch |
| L1 | Clear, bounded, low-risk and reversible behavior with no protected-contract change | Inline work, focused verification and author review; no mandatory design document or independent reviewer |
| L2 | Material cross-layer behavior, financial/date semantics, important design uncertainty, or changed safety/review enforcement | Reuse approved decisions; short design/plan where needed; relevant regression evidence and one whole-scope independent review |
| L3 | Authentication/permission boundaries, shared-data migration/repair, consequential live infrastructure or irreversible effects | Owning operator/security procedure, effect-specific authorization, relevant independent review and recovery prerequisites |

Configuration and instruction changes are classified by their effects, never automatically L0. Diagnose an unknown defect before admitting it to the hotfix path. Raise or lower the level when evidence changes and briefly record why; unresolved material uncertainty cannot justify a downgrade. Risk determines safeguards, while original user authorization separately determines permitted actions. L3 does not require every available skill.

For clear low-risk work, select the route internally without emitting a classification report, formal plan or skill-selection narrative. Explain material uncertainty, protected effects and authorization boundaries when relevant. Design, formal planning, delegation and operational approval are conditional capabilities, not serial steps required for every task. This presentation simplification does not downgrade instruction enforcement changes from L2 or remove any required review.

Load only capabilities needed for the selected route: design exploration for material unanswered decisions; formal planning for meaningful dependencies/handoffs; deeper diagnosis for uncertain causes; focused failing-then-passing checks for regression-prone business logic; independent review under [Review](#review). Read applicable maintained contracts in every route. Reuse current evidence and approved decisions; do not add artificial tests for prose/styling or repeat valid checks without changed inputs or another concrete reason. Required final code checks and authenticated UI acceptance remain unchanged.

The repository-native [brainstorming](../.agents/skills/brainstorming/SKILL.md), [writing-plans](../.agents/skills/writing-plans/SKILL.md) and [systematic-debugging](../.agents/skills/systematic-debugging/SKILL.md) skills provide these conditional methods through [ledger-workflow](../.agents/skills/ledger-workflow/SKILL.md). They are not a mandatory sequence and add no independent approval, delegation, commit or delivery requirement. Explicit design-only, plan-only and diagnosis-only requests end at their requested scope.

Continue through necessary authorized tasks until the goal is complete, a real blocker or authorization boundary is reached, or a material user decision is needed. Task/review completion alone is not a stopping condition. Adjust ordering and combine equivalent steps within scope; defer nonblocking improvements without dropping correctness or safety requirements. Small work needs no separate roadmap; use milestones inside its plan when phases need tracking.

## Hotfix workflow

### Admission and escalation

A lightweight hotfix restores a known maintained contract, has a bounded cause and patch, and can be verified without changing product policy or mutating shared data. Diagnosis may start before the cause is known; select this implementation path only after establishing those conditions.

New behavior, ambiguous outcomes, financial/date/auth semantic changes, risky migrations, broad refactors or complex cross-layer effects leave this path. Reuse the diagnosis in a short plan before further implementation. Urgency does not weaken protected-contract review. Pure data repair follows its operator procedure and the [UI applicability rule](operations/project-workflow-procedures.md#completion-reporting).

### Procedure

1. **Triage.** Record symptom, expected contract, impact, branch/HEAD, existing work ownership and authorized scope. Classify actual command effects. A small fix may use local notes or the completion report; no new tracked incident document is mandatory.
2. **Diagnose.** Load applicable instructions/contracts and trace the failing path. Prefer existing isolated fixtures or synthetic reproduction. Do not probe duplicate financial writes, create shared users, change passwords or bypass login for reproduction.
3. **Confirm the path.** Record why admission holds. Escalate before changing protected contracts or expanding scope; reuse still-applicable authorization and approved decisions.
4. **Correct.** Apply the smallest patch using existing abstractions. Prefer a failing focused business-logic check before changing behavior, then demonstrate the corrected result. Prose/styling uses appropriate evidence rather than artificial unit tests. State blocked reproduction honestly.
5. **Verify and review.** Use affected focused checks during iteration and root lint/typecheck/build for code completion. Follow [review](#review), including uncommitted/new files and any required independent review. UI scope retains real-login/five-viewport acceptance, reported separately if pending or user-deferred.
6. **Deliver within scope.** Implementation stops at changes/checks/review/summary. Separately authorized delivery follows the [issue/`Refs` and automatic TEST workflow](operations/project-workflow-procedures.md#delivery-scope-and-workflow). Failed automation grants no manual-publication permission. Revert, rollback, repair and lock operations require their applicable authorization.
7. **Close proportionally.** Report cause, correction, checks, review, residual risk and outstanding acceptance. Update specifications only for authorized contract changes, roadmap only for changed progress/acceptance, and dated delivery evidence only when delivery occurs. Record recovery prerequisites without executing unapproved recovery.

### Minimal record

Use existing local notes or the final report; this is not a new tool/schema requirement.

```text
Symptom / impact / expected contract / cause:
Baseline / ownership / authorized scope:
Patch scope / admission or escalation:
Reproduction / required checks / review:
Implementation / deployment / UI acceptance:
Residual risk / recovery prerequisites:
```

## Review

Review the final task scope across committed changes since the recorded baseline, working/index diffs and relevant untracked contents. A `BASE...HEAD` range alone misses uncommitted work. Identify task changes within modified files without adopting/reverting unrelated work. Give reviewers that scoped evidence, applicable root-to-target instructions/contracts and validation results.

Perform only necessary reviews. Author review applies to every change. Independent review is required for L2/L3 effects, an explicitly requested independent review, or a specific maintained contract requiring it. Combine requirement/specification and code-quality concerns into one whole-scope review when the same reviewer can cover them. Extra task-level, specialist or repeat reviews need a concrete uncovered risk, materially changed scope, or unresolved finding; generic skill wording and task counts do not create additional gates. Reviewers do not automatically dispatch more reviewers.

After a fix, verify the affected behavior and original finding; repeat broader review only when changed risk or scope warrants it. There is no fixed review count that permits unresolved material correctness/security findings. Author review is not independent review. If a required capability is absent, continue unaffected work and report that gate pending/blocked. Keep scope, review reason, findings and disposition in the existing plan or completion report rather than creating another mandatory artifact.

Reuse a completed review for its unchanged reviewed inputs, scope and applicable contracts, identifying the prior coverage. Review changed permissions, targets, retention decisions or procedure logic together with their interactions with retained coverage. Risk classification neither expands review to unrelated resources nor exempts new effects. Explain a repeat or wider review by changed inputs, uncovered risk or an unresolved finding; keep all L2/L3 and specific protected-contract gates.

After independent review, ordinary wording fixes and accurate status/checklist receipts may receive focused author readback. New permissions, targets, retention choices, procedure logic or unresolved material findings require the applicable independent follow-up. Recording a review's disposition does not itself require another reviewer.

Delegate only with actual host support and user/applicable-skill authorization. Prefer inline work for bounded or coupled tasks; use delegation when independent work benefits. Include original scope, branch/HEAD, existing changes, applicable instructions/contracts and authorization/validation limits in every handoff. Keep overlapping writes sequential. Rulings cannot alter protected financial/date/auth contracts, login/viewports or delivery authority.

## Validation

Use the [verification entry point](local-testing.md#verification-entry-point) for reviewed checks, conservative recommendations and actual effect classification. Batch related registered local fixtures in one runner invocation with repeated `--check` options; database/live/operator checks keep their owning procedures. Stale audits and blocked checks remain blockers, not reasons to bypass the runner.

Use focused checks during iteration and required integration checks on the final applicable executable state. Code completion requires root `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build` and affected verification. Documentation-only changes require meaning/consistency/link/diff review and changed-skill validation; read-only analysis uses evidence review. Pure styling retains appropriate checks and applicable visual acceptance. Mixed changes combine requirements. Do not transfer results across changed dependencies or override current fingerprints/CI gates. Documentation automation cannot establish semantic consistency or deployed state.

Keep successful check results with their inputs and coverage in existing evidence or the completion report. After a localized failure/fix, rerun the affected checks and downstream dependents; retain unrelated valid results. Broaden verification for shared-input changes, inconsistent evidence or uncertain dependency coverage, recording the reason. This is an execution practice, not an automatic skip mechanism: required final code checks, requested checks, current audits/fingerprints and CI gates still apply. Unknown live-write outcomes require reconciliation under the operator procedure before retry, not automatic replay or stale-lock removal.

Finish substantive content and available status records before one final applicable validation batch. Use focused checks during iteration when useful; avoid alternating a complete suite with each prose/status edit. If later edits affect checked inputs, rerun affected checks; cosmetic review receipts need author readback, not another full independent review. Never mark a pending check passed in advance to avoid a final run.

For useful performance observations, record comparable entry-document character counts, duplicated procedure locations, observed redundant source loads and verification invocations. Record wall time with selected checks/environment when measured. Character counts are not billed tokens; incomparable runs prove no speedup or application latency improvement. Routine work needs no telemetry or benchmark. The [tooling/CI plan](plans/2026-12-03-agent-tooling-and-ci-performance.md) records bounded input evidence, batching, conservative CI selection and its measured acceptance. These do not skip explicitly requested local checks or replace full-scope review, independent gates, required final code checks, current effect audits or delivery authorization.

## Contract ownership and command effects

Use the [documentation map](README.md#maintained-sources) for contract owners. When sources materially disagree, report evidence and explicitly reconcile the owning contract; neither implementation nor historical release evidence silently overrides intended behavior. Continue unaffected work. Classify verification commands by their actual effects using [local testing](local-testing.md#command-effects); names such as verify, smoke, or dry-run do not imply isolated or read-only execution. Preserve existing authorization within scope, but do not infer live-write permission from generic validation.

## Detailed phase procedures

<a id="superpowers-compatibility"></a>

## Client and skill compatibility

Read the [maintained procedure](operations/project-workflow-procedures.md#client-and-skill-compatibility) before its applicable effects.

## Jobs and market data

Read the [maintained procedure](operations/project-workflow-procedures.md#jobs-and-market-data) before its applicable effects.

## Frontend verification and runtime configuration

Read the [maintained procedure](operations/project-workflow-procedures.md#frontend-verification-and-runtime-configuration) before its applicable effects.

## Applying database migrations on Windows

Read the [maintained procedure](operations/project-workflow-procedures.md#applying-database-migrations-on-windows) before its applicable effects.

## Delivery scope and workflow

<a id="documentation-only-delivery-endpoint"></a>
Read the [maintained procedure](operations/project-workflow-procedures.md#delivery-scope-and-workflow) before its applicable effects.

## Completion reporting

Read the [maintained procedure](operations/project-workflow-procedures.md#completion-reporting) before its applicable effects.
