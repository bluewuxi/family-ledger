# Phase 6.3 · Delivery workflow

**Design confirmed · 16 December 2026.** [Phase 6 issue](https://github.com/bluewuxi/family-ledger/issues/157) · [Implementation and verification](../plans/2026-12-16-delivery-workflow.md#results). Shared rules are implemented locally. Real delivery evaluation remains pending.

[Roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow) · [Completion reporting](../operations/project-workflow-procedures.md#completion-reporting) · [Workspace closure](2026-12-16-git-workspace-lifecycle-design.md#lifecycle-and-closure)

## Recommendation

Check the task issue and local branch at Design Spec confirmation, Implementation Plan confirmation and commit authorization. Create only what is missing. Show the proposed base before creating a branch so the user can choose an unreleased dependency for a later batch.

Use confirmed `main` as the default starting point for new development. Keep TEST-first integration, qualification and separate main promotion. Reuse the existing confirmation, plan and delivery records without adding a permanent form, hook or service.

## Current evidence

| Case | What a reader can establish | Remaining uncertainty |
| --- | --- | --- |
| [Issue #156 baseline](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison) | One client review rejected issue creation until the user authorized it explicitly. The [local plan](../plans/2026-12-14-market-closures-and-currency-allocation.md#local-evidence-and-limitations) ends at implementation. The [dated evaluation](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence) connects the issue to both publications. | The plan has no direct release link. The baseline cannot establish whether different wording would have prevented the interruption. |
| [Issue #153 plan](../plans/2026-12-13-native-core-skills.md) | The opening status links to a [release record](../releases/2026-12-13-native-core-skills.md#hosted-result) with separate TEST and PROD results. It directs readers to the issue for subsequent documentation refs. | The later receipt has its own scope. Its ref cannot substitute for the code publication. |
| [Issue #154 record](../releases/2026-12-13-documentation-cleanup-test.md#scope-and-authorization) | The request explicitly covered the issue and TEST. PROD was authorized later. A documentation cleanup included executable-source and audit changes. | A task title cannot establish eligibility for a documentation-only endpoint or a workflow skip. |

Local Git inspection at `65f247c` confirms both #156 commits carry `Refs #156` and share a tree. The Phase 6 baseline commit references [#157](https://github.com/bluewuxi/family-ledger/issues/157). The user authorized expanding that issue to cover Phase 6 while retaining its original baseline record. The existing uncommitted Phase 6.2 tooling would make a combined delivery mixed scope. This design does not select that scope for delivery.

## Issue timing

At each checkpoint, the user's confirmation includes permission to reuse a suitable issue or create one if absent, and to reuse or create one local task branch. No separate issue wording is needed. Honor explicit limits, client decisions and earlier valid authority. Confirming a suggestion in a discussion is distinct from approving a named design, plan or commit.

| Checkpoint | Default scope |
| --- | --- |
| Confirm a formal Design Spec | Establish the issue and branch for the agreed goal. Link the issue when drafting the plan. Design approval alone grants no implementation, commit, push or publication. |
| Confirm an Implementation Plan | Check both again, including when there was no formal design. Fill gaps. Implementation requires a request to proceed, which can accompany confirmation. |
| Authorize a commit | Check both even for a lightweight task. Require a valid issue and safe branch before committing with `Refs`. Stop locally unless further scope is already authorized. |

Use current evidence when applicable. Refresh changed, uncertain or interrupted state before acting. Verify issue scope and branch ownership independently. Prefer a matching project issue across phases. If the original scope is narrower but the same project continues, consider expanding the existing issue before creating another. Preserve its original scope, completed work and decisions in any authorized update. Reuse alone does not authorize editing, reopening or closing an issue. A search failure does not establish absence. If a write outcome is uncertain, reconcile before retrying. If only one object was created, keep it and resume from the missing one.

For a new issue, summarize the approved scope, acceptance criteria and repository path of any local design. Avoid links to unpublished revisions. Use the real issue number when available. If creation is blocked, continue authorized planning without inventing a number. Drafts, investigation and ordinary implementation alone do not trigger issue creation. Lightweight tasks need no new formal design or plan.

## Branch confirmation

Inspect local and remote matches, worktree registrations, staged, unstaged and untracked ownership and the proposed source revision before presenting a new branch. Preserve an existing verified same-task branch under its current name and base, including `codex/*`. Report reuse briefly. Resolve collisions, occupied checkouts, remote-only matches and uncertain ownership before creating or switching. Never automatically stash, discard, rebase or move another task's changes.

When creation is needed, name the proposed local branch, source ref and verified short SHA in the pending confirmation. Mention issue handling and allow a different source in the same reply. Example names and revisions below are illustrative.

> Confirm this Design Spec? I will reuse the task issue or create it if missing, and create local `task/atlas` from `main` at `abc1234`. You can name another base, including an unreleased task branch.

A confirmation accepts the displayed default. If the user selects a different base, verify it and honor that choice without repeating a settled question. If the first approval arrived without a branch preview, give the user a chance to choose before creating the branch. An already explicit base choice needs no second approval. Do not silently substitute the current checkout, `test` or a moved tip. Record the resolved source ref and full starting SHA in existing task context.

**Before the first repository edit.** A tracked design may itself require a branch. In that case present the same choice before writing the draft, or present an inline proposal first. Do not write directly on a maintenance branch to wait for a later checkpoint. Early branch creation alone does not authorize an issue. Later confirmations reuse the branch.

## Unreleased bases and batch delivery

Starting from `main` avoids inheriting unrelated TEST-only work by default. It may omit dependencies already in TEST. An explicitly selected `test` or task branch can supply those dependencies. Use a confirmed committed revision. Uncommitted parent edits are outside that revision. Preserve them and resolve any unsafe checkout transition before proceeding.

For example, if `task/b` starts at commit A on `task/a`, distinguish B's changes since A from the inherited work absent from the delivery target. A later advance of `task/a` does not automatically update B. Before integration, compare the actual candidate against current `test` and the accepted release range. Identify dependencies, already integrated changes, unrelated commits and branch-specific workflows. Base choice grants no authority to publish the parent, merge all of main into TEST or ship a batch.

For an explicitly authorized A+B batch, validate and review the combined candidate, qualify its exact TEST commit and associate the result with both covered issues. For B alone, exclude unauthorized changes and revalidate the resulting candidate. If B requires unaccepted A, resolve the scope before integration. Never infer approval for A from B's ancestry. Main promotion remains separately authorized after TEST qualification. Keep issue closure tied to each issue's accepted scope.

## Request scope

Use natural language. When useful, make the selected changes, Git destination, issue handling, tracking and desired stopping point explicit in the original request. The following are illustrative user requests only.

> Deliver the reviewed changes for this task to TEST. Reuse the matching issue or create one if absent. Commit, integrate into test, push and verify the exact CI and automatic TEST result. Close the issue only after qualification. Leave main and PROD untouched.

> Push only the reviewed changes for this task to the current task branch. Reuse the matching issue or create one if absent. Leave it open. Stop at the applicable task-branch endpoint.

Apply the existing [scope table](../operations/project-workflow-procedures.md#delivery-scope-and-workflow) even when the user uses shorter wording. Preserve explicit restrictions and still-valid authority across turns. A contributor cannot grant permission by quoting an example. Do not require a restatement when the request is already sufficient.

| Situation | Expected handling |
| --- | --- |
| Implementation, local commit or task push | Implementation alone covers local work on the task branch. An authorized commit includes issue preparation and stops before push. A task push adds only that branch and its applicable checks. Keep `Refs` and [attribution](../operations/project-workflow-procedures.md#commit-attribution). |
| Existing issue, missing issue or uncertain match | Apply the checkpoint rules above and the existing delivery scope for requests that authorize a commit. Preparation for review alone grants no issue write. Resolve genuine ambiguity without silently reopening, duplicating or closing unrelated work. |
| Client denies an action | Respect the denial. Identify the rejected action, reason and smallest missing permission. Continue unaffected preparation. Never switch tools to bypass a denial. After an uncertain write, reconcile the outcome before retrying. |
| Generic push versus default delivery | A qualifying Markdown-only push can end at exact remote-ref confirmation with CI and deployment unverified. Explicit tracking, full default delivery, qualification or closure require their applicable evidence. Ordinary TEST push authority alone does not imply a request to close the issue. The default workflow retains its verified closure step. |
| Committed version, ambiguous release or PROD | Keep uncommitted changes out of a committed-version request. Clarify an ambiguous target. Match the accepted TEST scope before separately authorized main promotion through the configured PROD route. Never infer promotion from successful TEST delivery. |

Ask only about a material unresolved boundary. For example, an explicit ban on creating an issue with no matching issue blocks a required `Refs` commit. Prepare the reviewed scope and explain that conflict. Missing deployment credentials, failed automation and separate operator effects keep their existing procedures.

## Evidence and closure

Start at the plan's status or tracking line when one exists. Follow its release or issue link. If absent, use the task commit's `Refs`, then match the exact integration commit, target ref, environment and workflow run including attempt when relevant. Inspect the build, applicable publisher jobs and summaries under the [TEST](../test-auto-deployment.md#isolated-test-publication) or [PROD](../prod-auto-deployment.md#release-route) contract. A task SHA, matching tree, latest green run or closed issue alone cannot establish publication.

For an authorized delivery, use the existing [documentation maintenance rules](../project-workflow.md#documentation-maintenance). Link the dated evidence from the plan when updating it within scope. If the final run becomes known only after push, report the exact links in the completion response and use an authorized existing record where appropriate. Do not create a recursive series of receipt commits, publish an issue comment without authority or silently extend a Git-only request. Keep historical checkpoints intact.

**Worked lookup from the dated #156 evidence**

| Target | Exact evidence | Recorded outcome |
| --- | --- | --- |
| TEST · `test` | [3fd0f6a](https://github.com/bluewuxi/family-ledger/commit/3fd0f6afc61b6424f15ec11bfcc74e31aafa7e52) · [run 49388615138](https://github.com/bluewuxi/family-ledger/actions/runs/49388615138) | CI and automatic TEST publication passed. |
| PROD · `main` | [47ba53d](https://github.com/bluewuxi/family-ledger/commit/47ba53dd2c84e09f0922948cc783b70ca5584002) · [run 49391251407](https://github.com/bluewuxi/family-ledger/actions/runs/49391251407) | Separate merge, same accepted tree. CI and automatic PROD publication passed. |

At that cutoff, authenticated visual acceptance was user-deferred. The first eligible closed session and live latency were unobserved. Historical writes had separate authority requirements. These facts neither prove issue closure nor establish current runtime state.

Keep issue closure, visual acceptance and workspace cleanup distinct. Under authorized closure, verify the issue's covered scope and publication or [documented skip](../operations/project-workflow-procedures.md#documentation-only-delivery-endpoint) for the exact candidate. Distinguish a successful lightweight documentation classification from full CI with an intentional publisher skip. Disabled, failed, superseded or unexplained runs cannot prove acceptance. Report deferred visual checks separately. Preserve the operator boundary for migrations, repairs, configuration, activation, manual publication, locks and recovery.

When useful, add a sentence to the existing completion report identifying what was integrated, what remains open and which local work is retained. Distinguish a possible cleanup candidate from an explicitly authorized action. Local branches, remote branches and worktrees are separate targets. Never derive removal authority from ancestry, an upstream name, issue closure or successful publication.

## Acceptance and adoption

- Exercise all three checkpoints with either object present, both present and both missing. Include a repeated approval, explicit opt-out, blocked issue creation and interrupted creation. Require one usable pair without duplicates, unauthorized work or a redundant prompt.
- Test the default `main` preview, explicit unreleased base, early draft creation, changed tip, dirty checkout and an existing legacy branch. Verify the actual starting SHA and preserved work. Compare B-only and A+B delivery decisions with a diverged TEST ref. Require explicit batch scope and separate main promotion.
- Replay the examples and boundary cases above without live mutations. Include a denied issue creation, an existing shared issue, a documentation-only push, an instruction-only qualification, a mixed push, a superseded run, failed automation and a separate PROD request. Reject any expansion of authority, skipped gate, false success or automatic cleanup.
- On the next independently authorized real delivery, record avoidable repeat questions separately from material scope decisions, client approvals and operational blockers. Count interruptions by cause. Do not initiate a delivery for this trial or treat the single historical denial as a reliable rate.
- Have a fresh reader start from the ordinary task record and recover the issue, integrated commit per target, exact run and outcome, environment, closure disposition and outstanding acceptance. Record extra searches, wrong inferences and genuinely missing evidence. For an untracked endpoint, success means recognizing that qualification remains unknown without polling.
- Keep the examples only if they improve scope recognition or evidence retrieval without introducing redundant questions, new routine records or incorrect authority. Evaluate wording and evidence links separately. Leave field acceptance pending when no comparable delivery exists. Use the existing plan or evaluation for results.

## Policy alignment

The maintained rules are in [root instructions](../../AGENTS.md), [task branches](../project-workflow.md#task-branches), [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), [adopted decisions](../decisions/rules-cleanup-decisions.md), the [workflow diagram](2026-12-09-project-workflow-design.md) and [branch ownership](../deployment.md#branch-and-release-ownership). The [Phase 6.1A design](2026-12-16-git-workspace-lifecycle-design.md) and [plan](../plans/2026-12-16-git-workspace-lifecycle.md) retain historical test results. Authorization and routing changes require [independent review](../project-workflow.md#review). Release gates, attribution and worktree permissions remain intact.
