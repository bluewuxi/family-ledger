# Project Workflow

## Reading by task phase

Narrow explanations and source-specific read-only questions need only resident [root rules](../AGENTS.md) and the source. Answer follow-ups, advice and status from current evidence without a routine rescan or rerun.

### Shared task bootstrap

For design, planning, diagnosis, code or operation review, edits and delivery, every client and model uses [ledger-workflow](../.agents/skills/ledger-workflow/SKILL.md) in the selected checkout.

1. Establish the request and existing authorization, including explicit limits. Inspect branch, starting HEAD and staged, unstaged and untracked ownership. On continuation apply [evidence currency](#evidence-currency). For long tasks spanning sessions or compaction default to [Handoff](operations/project-workflow-procedures.md#handoff).
2. Explicitly read root-to-target instructions, [workflow selection](#workflow-selection), applicable rows below and [affected contracts](../AGENTS.md#task-entry-and-reading), including dependencies. Follow section links only for their scope. Do not claim unread material as reviewed.
3. Reuse current readings within the active task. Load missing, changed or newly applicable sections before their effects. Check workspace and inputs before mutation or delivery, refreshing uncertain state after other work, drift or scope changes. Advancing phases retains all later gates.

| When applicable | Read before acting |
| --- | --- |
| Recovery or handoff | [Evidence currency](#evidence-currency) and [Handoff](operations/project-workflow-procedures.md#handoff) |
| Review or diagnosis | [Review](#review) and [command effects](#contract-ownership-and-command-effects) before diagnostics |
| Design or formal plan | [Documentation maintenance](#documentation-maintenance), protected contracts and [checkpoints](#issue-and-branch-checkpoints) on confirmation |
| Any repository edit | [Workspace](#workspace-and-implementation), [task branches](#task-branches), [validation](#validation), [review](#review) and [completion](operations/project-workflow-procedures.md#completion-reporting). Add documentation maintenance for docs and [hotfix](#hotfix-workflow) for bounded repairs |
| Verification or UI acceptance | Validation, [reviewed checks and effects](local-testing.md#verification-entry-point) and [authenticated acceptance](local-testing.md#authenticated-browser-acceptance) for UI |
| Commit, push, integration or publication | [Delivery scope](operations/project-workflow-procedures.md#delivery-scope-and-workflow), applicable checkpoints, review, completion, TEST/PROD contracts and current release evidence |
| Migration, repair, live infrastructure or recovery | Delivery scope, owning operator procedure and [immediate live checks](#evidence-currency). Apply [Windows migrations](operations/project-workflow-procedures.md#applying-database-migrations-on-windows) where relevant |
| Client or skill setup, portable handoff | [Compatibility](operations/project-workflow-procedures.md#client-and-skill-compatibility) and relevant [client and skill guidance](operations/coding-environment.md) |

## Workflow selection

Select by requested phase, actual effects, uncertainty, contracts and reversibility. Urgency, file count, client and model do not set risk. A read-only review stays read-only even for high-risk subjects. Inspect scoped evidence and report findings. No routine build, tests or delegation.

### Risk and capability selection

| Level | Effect | Safeguards |
| --- | --- | --- |
| L0 | Prose or formatting without behavior or enforcement changes | Correct the owner and references. Check meaning, consistency, links and diff. Validate changed skills |
| L1 | Clear, bounded, reversible, low-risk behavior without protected changes | Work inline with focused checks and author review. Diagnose before admitting a [hotfix](#admission-and-escalation) |
| L2 | Material cross-layer behavior, financial/date semantics, important design uncertainty or changed safety/review enforcement | Reuse approved decisions, plan as needed, gather regression evidence and obtain whole-scope independent review |
| L3 | Auth or permission boundaries, shared-data migration/repair, consequential live infrastructure or irreversible effects | Owning security/operator procedure, effect-specific authority, independent review and recovery prerequisites |

Classify instructions and configuration by effect too. Revise risk briefly with evidence. Unresolved material uncertainty cannot justify lowering it. Risk sets safeguards and never expands authority. Routine low-risk work needs no classification report, formal plan or automatic reviewer.

Discuss material uncertainty or contract changes before implementing them. Use a short plan for complex cross-layer work, data repair and risky migrations. Select conditional native methods as needed — [brainstorming](../.agents/skills/brainstorming/SKILL.md), [writing-plans](../.agents/skills/writing-plans/SKILL.md), [systematic-debugging](../.agents/skills/systematic-debugging/SKILL.md), [writing-specs](../.agents/skills/writing-specs/SKILL.md), [grill-me](../.agents/skills/grill-me/SKILL.md), [verification-before-completion](../.agents/skills/verification-before-completion/SKILL.md), [requesting-code-review](../.agents/skills/requesting-code-review/SKILL.md) and [sync-specs](../.agents/skills/sync-specs/SKILL.md). Skills impose no sequence, approval or extra gate and grant no authority. Use [performance observations](#performance-observations) only for workflow comparisons.

Stay within explicit phase limits. Implementation or finish alone covers edits, checks, review and summary. Continue authorized work until the goal is met, a real blocker intervenes or further action requires authority or a material user decision. A task or review ending alone does not end the request. Combine equivalent steps and defer nonessential improvements without sacrificing safety or correctness.

### Benefit and maintenance cost

Choose the simplest sufficient approach at household scale. Establish the full required effect first, remove speculative scope, consider existing project mechanisms, platform capabilities and installed dependencies, then pick the smallest maintainable solution that satisfies the contract. Financial correctness, access boundaries, data integrity, accessibility and verification take precedence over diff size. For material architecture, security, abstraction, automation or process choices, briefly weigh concrete user, correctness or risk benefits against implementation, verification, maintenance, operation and recovery costs in existing task material. Precision, hypothetical use or extra controls alone are insufficient. Keep maintained gates until explicitly changed. See [IAM design](#iam-design) for IAM proposals.

## Evidence currency

On continuation identify the prior result, revision or inputs, exact target and environment, effects covered and subsequent changes. Reuse evidence only for current inputs, dependencies and contracts. Age or matching text alone proves nothing. Refresh affected scope and dependents after drift, changed inputs, interruption or unknown outcomes.

After handoff or compaction, recover the original request and authority, inspect any [handoff](operations/project-workflow-procedures.md#handoff) first and explicitly reload required sections. Notes, discovery, hashes and client/model changes grant no authority or proof of understanding. Immediately before destructive action refresh volatile target state, locks, ownership, dependencies and writer/job containment under the operator procedure. Prior evidence cannot replace live checks.

## IAM design

Prefer reusable project/environment-scoped policies with bounded names or paths and supported ownership conditions when they enforce isolation and action boundaries. Assess included capabilities. Constrain account, region, actions and role delegation where applicable. Justify generated-ID grants by insufficient namespace/condition support, uncertain or shared ownership, escalation risk or an exact-resource contract.

Keep existing exact grants where required. Propose changes to the owner before relaxing them. Patterns never prove execution ownership or authorize live changes. Preserve exact target and dependency checks, locks, recovery, TEST/PROD isolation, secrets and separation of publication from provisioning.

## Workspace and implementation

Use the selected checkout and [task branch](#task-branches). Before edits check `git branch --show-current`, HEAD and `git status --short`. [Branch ownership](deployment.md#branch-and-release-ownership) separates `main` (PROD) from `test` (isolated TEST). Local work or acceptance on `main` gives no main-first delivery authority. TEST-first integration includes documentation, instructions and client configuration.

Make small changes in dependency order. Check affected consumers across shared code, API, jobs and web. Update changed contracts. Preserve mandatory migration and release ordering.

### Issue and branch checkpoints

On each approved finalized solution, formal Design Spec confirmation, Implementation Plan confirmation or commit authorization, independently verify the task issue and [branch](#task-branches). User approval of a finalized solution, design or implementation plan (whether agreed in conversation or in a formal document) directly authorizes checking existing issues and creating a missing tracking GitHub issue without asking a separate permission question, unless the user opts out. Branch creation still follows the base preview rule. Keep existing matches. Reuse current evidence and refresh uncertain, changed or interrupted state.

- Solution, design or plan approval alone ends with tracking and requested documentation. Implementation needs its own request. Commit requires a usable issue and safe branch and stops locally unless [delivery scope](operations/project-workflow-procedures.md#delivery-scope-and-workflow) extends it.
- Open-ended discussion, early drafting, unapproved proposals, preparing a proposed commit for review and ordinary implementation or finish alone grant no issue creation or commit. Early edits still need a task branch. Lightweight work needs no added formal stage.
- Check plan, prior `Refs` and repository issues independently of branch name. Prefer a suitable open project issue across phases. Consider expanding it before creating another. Obtain separate authority for editing an existing issue's title, body or labels, or for reopening or closing it (an authorized tracked or qualified delivery request includes appending one factual delivery-status comment unless the user opts out; see [finding release evidence](operations/project-workflow-procedures.md#finding-release-evidence)). Preserve original scope, decisions and completed work.
- Resolve ambiguous matches. A failed search cannot establish absence. If none fits, create an issue for the agreed goal, scope and acceptance criteria without re-asking for issue-creation permission. Cite local designs or plans by path and use the actual number in the plan and future commits.
- Respect user opt-outs and client-layer tool or sandbox denials. Explain blocked actions, continue unaffected work and reconcile unknown writes before retry. Never invent references or bypass approval.

### Task branches

Check local and remote names and registered worktrees. Verify task, base, checkout and unfinished work before reuse. Report reuse briefly. Keep local and remote names including `codex/*` across clients. Resolve remote-only matches, conflicts, occupied checkouts and uncertain ownership before switching or creation. A prefix alone proves nothing. Read-only work needs no branch. Follow [creation](#creating-a-branch) only when a new branch is needed.

Before branch operations reconcile staged, unstaged and untracked ownership. Carry changes only with established task ownership and intended base. Verify preservation. A source commit excludes uncommitted parent changes. Never assume HEAD is the base or automatically stash, reset, discard, overwrite another branch or include unrelated work. Resolve unsafe transitions before editing while continuing safe preparation.

Direct `main` or `test` edits and commits require an explicit bounded exception regardless of urgency or size. Worktrees require explicit authority and a concrete isolation or parallel-work need. Unrelated switches and maintenance outside authorized integration require explicit scope. Creation grants no commit, push, merge, PR, deletion or deployment.

#### Creating a branch

For new development including tracked drafts, create one local `task/<topic>` in the selected checkout. Override client prefixes and keep the topic independent of the base. For example, use `task/atlas` even if the client proposes `codex/atlas`. Verify the source ref and revision, refreshing if uncertain. Default to confirmed `main`.

Preview name, source ref and short SHA with the pending confirmation. Offer another base including `test` or an unreleased task branch. For example, “Confirm this design? I will reuse or create the issue and create local `task/atlas` from `main` at `abc1234`. You can choose another base.” Use the real revision. Mention only the branch for early drafts.

Confirmation accepts the preview. Verify an explicit choice without asking again. If no preview preceded approval or editing comes first, present the choice and wait before creation unless the user already specified the base. Recheck before creation, resolve moved tips without silent substitution and record source ref and full starting SHA in existing task context. Never rebase existing work onto a new default.

## Documentation maintenance

Follow [document ownership and naming](README.md#maintained-sources) and navigate product behavior via the [specification index](specs/README.md). Author formal proposals using the [design spec template](templates/design-spec.md) at `docs/specs/YYYY-MM-DD-<topic>-design.md`, maintained product behavior using the [product spec template](templates/product-spec.md) at `docs/specs/<topic>.md`, and plans at `docs/plans/YYYY-MM-DD-<topic>.md`. Derive expected outcomes from the stated goal and governing rule before accepting examples or assertions; flag contradictions and keep disputed expectations open. Mark status, distinguish drafting from [confirmation](#issue-and-branch-checkpoints) and link final contracts and available delivery evidence. Keep temporary drafts, private data, mappings, backups and diagnostics in ignored local locations.

Maintain durable behavior and repeatable acceptance in `docs/specs/`, procedures in `docs/operations/`, decisions in `docs/decisions/` and cross-layer contracts and workflow entry points directly under `docs/`. Repair incoming and relative links on moves. Separate implementation evidence from routine delivery status using this ownership model:

| Source | Responsibility |
| --- | --- |
| Implementation plans (`docs/plans/`) | Implementation decisions, completed work, validation and review evidence |
| Git commits | Change history, issue references (`Refs #<issue-number>`) and agent attribution |
| GitHub Issues | Routine delivery progress, qualification results and acceptance summaries |
| GitHub Actions | Authoritative CI and deployment execution evidence |
| `docs/releases/` | Durable operational evidence where required by maintained contracts |

Finalize implementation plans before delivery, record implementation, validation and review facts with clear temporal scope, and link the tracking GitHub issue for subsequent delivery status:

```markdown
- **Implementation:** Complete.
- **Validation:** Passed.
- **Independent review:** Approved.
- **Delivery tracking:** [GitHub Issue #170](https://github.com/bluewuxi/family-ledger/issues/170).
```

Do not create follow-up documentation-only commits solely to synchronize routine deployment status. Under [finding release evidence](operations/project-workflow-procedures.md#finding-release-evidence), an authorized tracked or qualified delivery request includes appending one factual delivery-status comment to the existing tracking issue unless the user opts out. Preserve mandatory `docs/releases/` operational evidence for migrations, infrastructure changes, recovery operations and other consequential operational work, preserve separate implementation, delivery, deployment and UI acceptance reporting, and keep all CI/CD qualification and promotion requirements intact. Historical authority and cutover assumptions do not carry forward.

Within one uncommitted scope consolidate design and plan in place to reflect agreed decisions, tasks and acceptance. Remove obsolete tasks and amendment narratives. Align affected specifications, runbooks, records and links. Preserve rationale, operations, validation, unresolved findings, limits, unrelated work and committed history.

Keep specified behavior intact for restoring fixes. Routine corrections need no retrospective plan. Update specifications and affected API, schema, auth, architecture or deployment contracts for authorized changes; optionally use [sync-specs](../.agents/skills/sync-specs/SKILL.md) before final verification and review when a completed feature or refactor changes a maintained contract. Approval alone does not replace a maintained contract. Update summaries and plans only for material status changes or contradictions, and roadmaps for changed progress or outstanding acceptance. Use plan milestones when useful. Avoid duplicate receipts.

Keep the [detailed workflow diagram](specs/2026-12-09-project-workflow-design.md#selection-flow) synchronized in the same change whenever routing, review triggers or completion boundaries change. It summarizes and links to policy owners.

## Hotfix workflow

### Admission and escalation

A lightweight hotfix restores a known maintained contract with a bounded cause and patch, verifiable without policy changes or shared-data mutation. Diagnose first. For new behavior, ambiguous outcomes, changed financial/date/auth semantics, risky migrations, broad refactors or complex cross-layer effects, escalate and reuse the diagnosis in a short plan before further implementation. Pure repairs of data follow the operator procedure and [UI applicability rule](operations/project-workflow-procedures.md#completion-reporting).

### Procedure

Keep evidence in existing local notes or the final report.

1. **Triage.** Record symptom, expected contract, impact, branch/HEAD, existing work ownership, authorized scope and [command effects](#contract-ownership-and-command-effects).
2. **Diagnose.** Read affected instructions and contracts. Trace the cause using isolated fixtures or synthetic reproduction where possible. Record reproduction and results or explain any blocker. Never probe duplicate financial writes, create shared users, change passwords or bypass login to reproduce.
3. **Decide and correct.** Explain admission or escalation. Resolve protected changes or scope expansion first. Reuse applicable authority, approved decisions and existing abstractions for the smallest correction.
4. **Check and deliver within scope.** Perform and record [validation](#validation), [review](#review) and any authorized [delivery](operations/project-workflow-procedures.md#delivery-scope-and-workflow). Revert, rollback, repair and lock operations require applicable authority.
5. **Close.** Report cause, patch, residual risk, outstanding acceptance and recovery prerequisites. Separate implementation, deployment and authenticated UI status per [completion reporting](operations/project-workflow-procedures.md#completion-reporting). Follow [documentation maintenance](#documentation-maintenance) where affected.

## Review

Every change needs author review. Cover the whole task since its recorded baseline, including committed changes, working and index diffs and relevant untracked contents. `BASE...HEAD` alone misses local work. Isolate task changes inside shared files without adopting or reverting unrelated work. Give reviewers scoped evidence, root-to-target instructions, applicable contracts and validation results.

Require independent review for L2/L3 effects, explicit requests or specific maintained requirements. Combine requirements and quality in one whole-scope review where possible. Extra, specialist or repeat reviews require uncovered risk, changed scope or unresolved findings. Task counts and skill wording add no gates. Reviewers do not automatically dispatch reviewers. See [delegation](#delegation) before assigning work.

Reuse identified coverage for unchanged inputs, scope and contracts. After fixes verify the finding and affected behavior. After independent review, ordinary wording and accurate receipts need focused author readback. Changed permissions, targets, retention choices, procedure logic or unresolved material findings need applicable independent follow-up including interactions with retained coverage. Broaden only for actual scope or risk. Recording disposition alone requires no repeat independent review.

Author review cannot substitute for independence. Continue unaffected work and report missing capability as a pending or blocked gate. No review count clears material correctness or security findings. Record scope, reason, findings and disposition in the plan or report.

## Delegation

Delegate only with host support and user or applicable skill authorization. Prefer inline work for bounded or coupled tasks. Delegate where independence helps and sequence overlapping writes. Include original scope, branch/HEAD, existing changes, applicable instruction and contract sections, authority and validation limits in handoffs. Rulings cannot change protected financial, date or auth contracts, login, viewports or delivery authority.

## Validation

Use [reviewed checks](local-testing.md#verification-entry-point) and classify [effects](#contract-ownership-and-command-effects). Batch registered local fixtures with repeated `--check` options. Keep separate database, live and operator procedures. Blocked checks and stale audits remain blockers. Never bypass the runner.

Apply [root requirements](../AGENTS.md#validation) to the final inputs. Iterate with affected checks. Prefer a focused failing then passing check for regression-prone business logic. Use appropriate evidence for prose or styling without artificial tests. UI work retains [real-login and five-viewport acceptance](local-testing.md#authenticated-browser-acceptance). Automation alone proves neither meaning nor deployed state.

Record successful results with inputs and coverage in existing evidence or the report. After localized fixes rerun affected checks and downstream dependents. Retain unrelated valid results. Broaden for shared input changes, inconsistent evidence or uncertain dependencies and state why. Reuse never skips requested or required final checks, audits, fingerprints or CI gates. Reconcile unknown live writes under the operator procedure before retry. Never automatically replay or remove stale locks. Follow [evidence currency](#evidence-currency) on continuation.

Complete substantive content and available status before one final applicable batch. Recheck affected inputs after later edits. Run remaining checks once the failure is resolved. Never report pending checks as passed.

## Contract ownership and command effects

Use the [documentation map](README.md#maintained-sources). Report material disagreements with evidence and reconcile the owner explicitly. Implementation and old release records cannot override intended behavior. Continue unaffected work.

Classify commands by [actual effects](local-testing.md#command-effects). Names like verify, smoke or dry-run do not establish isolation. Keep existing authority within scope. Generic validation grants no live writes.

## Performance observations

When comparing workflows, record comparable document character counts, duplicated procedures, redundant reads and verification invocations. Include checks and environment for measured wall times. Characters do not measure billed tokens. Incomparable trials cannot establish speedups or application latency. Routine work needs no telemetry. See [tooling and CI evidence](plans/2026-12-03-agent-tooling-and-ci-performance.md) for batching, input evidence and conservative CI selection.
