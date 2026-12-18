# Phase 6.3 · Delivery workflow implementation plan

**Status:** Implemented · TEST delivery and field evaluation completed 17 December 2026. The user confirmed the [design](../specs/2026-12-16-delivery-workflow-design.md) and this plan and requested implementation.

**Tracking:** [Phase 6 issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Project workflow](../project-workflow.md) · [Delivery procedure](../operations/project-workflow-procedures.md#delivery-scope-and-workflow)

## Goal and scope

Make issue and branch handling predictable at three existing confirmation points. Give the user a choice of starting revision before creating a branch. Keep release scope independent of branch ancestry and make verified outcomes easy to locate. Use shared instructions and examples. No hooks, new services, CI changes or mandatory tracking documents.

The planning baseline is `codex/workflow-optimization-baseline` at `65f247c`. Keep this verified branch and the earlier uncommitted Phase 6 work, including the Phase 6.2 scripts. Recheck ownership before edits. The user authorized consolidating tracking under #157. The issue is open and its original title and body are preserved. Reuse it at later checkpoints while scope remains current. This plan grants no additional GitHub writes, Git delivery, release or cleanup.

## Work

### 1. Align the authorization rules

- [x] Update [root instructions](../../AGENTS.md), [task branches](../project-workflow.md#task-branches), [documentation maintenance](../project-workflow.md#documentation-maintenance) and [adopted decisions](../decisions/rules-cleanup-decisions.md) together. Keep the detailed decision in the shared workflow and point summaries to it.
- [x] Distinguish drafting, confirming a named design or plan, requesting implementation and authorizing a commit. At each of the three [checkpoints](../specs/2026-12-16-delivery-workflow-design.md#issue-timing), confirmation covers checking both objects and creating missing ones within scope. Apply explicit limits and preserve existing authority. Keep ordinary implementation alone outside issue creation.
- [x] Prefer a verified same-project issue across phases. Check the task's original scope and current status before treating a narrow description as a separate objective. With authority to expand it, preserve history and update progress. Keep editing, reopening and closing separate from simple reuse. Prevent duplicate creation after an interrupted write.

### 2. Align branch selection and integration

Depends on step 1. Replace the default source for new local `task/<topic>` branches in the [workflow](../project-workflow.md#task-branches), [README](../../README.md#contributing-and-delivery) and [branch ownership](../deployment.md#branch-and-release-ownership). Reconcile the [Phase 6.1A design](../specs/2026-12-16-git-workspace-lifecycle-design.md) and [plan](2026-12-16-git-workspace-lifecycle.md) without rewriting past fixture results.

- [x] Show the local branch name, confirmed `main` ref and short SHA with the pending confirmation when creation is needed. Allow a different verified base in the same reply. Record the full starting SHA. If an edit needs a branch before formal confirmation, preview it before editing without triggering early issue creation.
- [x] Reuse existing task branches without renaming or rebasing. Resolve a moved tip, uncertain ownership, name collision, occupied checkout or unsafe transfer before mutation. Keep protected branch and worktree restrictions intact.
- [x] Apply the [batch rules](../specs/2026-12-16-delivery-workflow-design.md#unreleased-bases-and-batch-delivery) in the delivery procedure. Compare inherited and requested changes against current TEST. Validate the exact combined candidate only under the appropriate scope. Keep [TEST qualification](../test-auto-deployment.md#isolated-test-publication) and [main promotion](../prod-auto-deployment.md#release-route) separate.

### 3. Make the decision and evidence easy to find

- [x] After steps 1 and 2, update the [workflow flowchart and route table](../specs/2026-12-09-project-workflow-design.md) and check all branch and permission summaries for contradictions. Keep examples in the owning procedure. Avoid duplicating rules in skills that already link to it.
- [x] Add short request and lookup examples to [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow). Trace plan → issue → actual integration commit → environment-specific workflow run and attempt → publisher outcome. Preserve the [documentation endpoint](../operations/project-workflow-procedures.md#documentation-only-delivery-endpoint). Keep deferred visual acceptance, issue closure and workspace retention distinct.

## Acceptance

Use local scenarios and existing historical records. Do not create real issues, switch the working checkout or publish changes for a test.

| Scenario | Expected result |
| --- | --- |
| Design, plan and commit confirmations with each combination of present and missing objects | Only missing objects are created after applicable checks. Repeating confirmation creates no duplicates. Plan confirmation alone does not start implementation. A commit alone stops locally. |
| A continuing phase on an existing branch with a narrower parent issue | Consider updating the parent first. Preserve prior scope when authorized. A failed lookup, denied write, explicit opt-out or uncertain outcome never silently creates another issue. Continue unaffected work. |
| New draft, explicit unreleased base, changed tip or dirty checkout | Preview before creation, verify the selected revision, preserve existing work and avoid redundant confirmation. Early editing grants no issue authority. |
| B depends on A and TEST has diverged | B-only delivery excludes unapproved A or stops at the dependency. An authorized A+B batch requires combined validation. No implicit promotion or cleanup. |
| Generic documentation push, qualified instruction skip, mixed delivery or failed publisher | Distinguish untracked, proven skip, verified publication and failure. Never substitute manual publication. Use the exact ref and environment. |

## Validation and review

For this instruction-only change, inspect the actual task diff, new files, links and Markdown diagram routes. Search for conflicting base and authorization guidance, distinguishing dated evidence from current rules. Run the audited local [documentation check](../local-testing.md#verification-entry-point) and whitespace checks.

```powershell
git grep -n -E 'task/<topic>|confirmed .test.|issue creation|TEST-first' -- AGENTS.md README.md .agents/skills docs
corepack pnpm verify:checks -- run --check verify:docs
git diff --check
git diff --cached --check
```

Review untracked documents separately. Retain [L2 independent review](../project-workflow.md#review) for changes to authorization and routing. Record findings, corrections and evidence here. Mixed delivery with earlier code retains its own required checks. Local documentation checks cannot establish hosted acceptance.

## Results

The plan confirmation reused open issue #157 and the existing `codex/workflow-optimization-baseline` branch at `65f247c`. The issue had already been expanded with explicit authority and its original scope preserved. The earlier separate phase issue was deleted at the user's request. The implementation made no further GitHub changes.

**Local scenario review.** These are checks of written decisions. No live issue writes, branch switches or deliveries were performed to exercise them.

- Across design, plan and commit confirmation, the four availability cases give the same preparation decisions. Reuse both, prepare only the absent issue, preview only the absent branch, or prepare both. A repeated confirmation with current evidence reuses both. A rejected or uncertain issue write blocks a required commit and permits unaffected planning.
- “Prepare a commit for my review” alone permits no issue write or commit. “Commit the reviewed changes” triggers the checkpoint, as does a delivery request covering a necessary commit.
- A tracked draft before approval needs only the branch choice. The default is verified `main`. A selected task tip overrides it. A moved tip or uncertain ownership requires reconciliation. A verified legacy branch retains its base and name.
- B-only delivery stops when it requires unaccepted A. An authorized A+B batch gets combined validation against TEST. A shared issue covering unfinished work stays open. Neither case grants main promotion.
- Generic eligible Markdown pushes end at remote confirmation. Instruction-only qualification needs full CI and a proven publication skip. Mixed changes keep the monitored route. A failed or superseded run cannot establish acceptance. The [#156 record](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence) distinguishes the two successful target runs and the deferred visual checks.

**Review and checks.** The independent L2 reviewer identified wording that could let preparation for review trigger an issue write. The core rule, delivery procedure, diagram, decision summary and design now require actual commit authority for that checkpoint. The reviewer verified the correction and the additional scenario with no remaining material findings. Author review included the existing client handoff guidance, the changed and untracked documents and the historical Phase 6.1A results. The reviewed documentation check, relative link checks, Git whitespace checks and local Mermaid rendering passed. No executable inputs changed in this phase. No Git delivery, deployment or visual acceptance was performed.

## TEST field evaluation

On 17 December 2026, [#157](https://github.com/bluewuxi/family-ledger/issues/157) covered the four Phase 6 commits including baseline `65f247c`. The authorized [TEST fast-forward](https://github.com/bluewuxi/family-ledger/compare/3fd0f6afc61b6424f15ec11bfcc74e31aafa7e52...ce7b1496d00ce4b47f85f9e9d39fc237cf7f32fb) moved `test` from `3fd0f6a` to [ce7b149](https://github.com/bluewuxi/family-ledger/commit/ce7b1496d00ce4b47f85f9e9d39fc237cf7f32fb) across 43 paths. [CI #109, attempt 1](https://github.com/bluewuxi/family-ledger/actions/runs/49961628714/attempts/1) passed build and TEST validation. [Automatic publication](https://github.com/bluewuxi/family-ledger/actions/runs/49961628714/job/154000203649) succeeded. GitHub deployment `8620298098` confirmed success for that SHA in `fl-test`. PROD skipped. `main` remained at `47ba53d`.

**Interruptions.** No avoidable repeat questions were observed in the available planning continuation or delivery. Three distinct user decisions authorized local commits, task push and TEST integration with publication. The delivery operator made ten client permission requests through deployment confirmation, including monitoring reads. These count tool requests, with no reliable measure of user-visible prompts or earlier planning approvals. No operational blocker or manual intervention occurred.

**Recovery.** Before this receipt, a fresh reader followed the plan to the open issue. Four additional lookup groups recovered the release from Git refs and history, SHA-filtered push runs, job details and run metadata for branch and attempt. The reader correctly identified TEST success and the PROD skip without confusing the historical #156 example. The issue lacked the run link and still described 6.3 as pending implementation. Its unchecked 6.4 item also obscured the confirmed deferral. The reader found no interaction counts or explicit visual disposition.

**Decision.** Keep the scope examples. The reader distinguished publication from a documentation skip. Retain direct commit and run links in the existing results section to address the retrieval gap. One delivery cannot establish a reduction in interruptions or lookup time. UI acceptance is inapplicable to these workflow and tooling changes. Leave #157 open for partial 6.1A native acceptance and paused Phase 6.5. No main promotion or cleanup was authorized.
