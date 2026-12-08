# Selective Superpowers Workflow Implementation Plan

**Status:** Approved. M1 policy/branch corrections and M2 bounded Codex desktop isolation are implemented. M3 has one operational observation; representative coverage remains incomplete. M4 owner-document implementation and independent boundary review are complete locally. Follow-up observation and CLI/OpenCode remain deferred.
**Created:** 2026-12-08 (Pacific/Auckland).
**Updated:** 2026-12-09 (Pacific/Auckland).
**Tracking:** [Issue #151](https://github.com/bluewuxi/family-ledger/issues/151); this supplement stays within that selective-workflow initiative.
**Goal:** Let the project select only necessary engineering capabilities and reviews, with accurate main/test release ownership and unchanged data/authorization safeguards.
**Architecture:** Keep the existing ledger-workflow entry and maintained Project Workflow as the policy owner. Superpowers supplies selected methods; installation scope, skill discovery and task orchestration are separate concerns.
**Contracts:** [Root rules](../../AGENTS.md), [workflow selection](../project-workflow.md#workflow-selection), [review](../project-workflow.md#review), [compatibility](../project-workflow.md#superpowers-compatibility), [deployment](../deployment.md#branch-and-release-ownership), [Superpowers operations](../operations/superpowers.md) and [coding environment](../operations/coding-environment.md).

## Scope and accepted decisions

The user accepted the detailed selective-workflow proposal, requested updated main/test guidance, asked whether a plan/roadmap is justified, and explicitly required only necessary reviews. This compact plan consolidates that agreed scope. It needs no separate design document or standalone roadmap; the milestones below track the remaining dependencies. Expand planning only if actual implementation grows into independent workstreams.

The 2026-12-09 continuation authorizes M4 Markdown implementation, validation and necessary review under #151, with no commit or push. Work uses the selected `test` checkout at `0df53b61ba2b333a03560199606e8bbd53b19cbe`. The user confirmed the existing uncommitted documentation, including retirement material and its untracked release record, is also part of #151; continue from it and preserve its evidence. M4 clarifies execution practices without waiving existing review/authorization requirements; no cloud operation, new native-isolation session or plugin reconfiguration is needed. Historical M1/M2 delivery authority does not extend to these edits.

- Original M1/M2 source baseline: clean main at 223b87b5305bc2f4f1f9bc417a47eb946e6acf3e. M4 uses the selected test checkout above. Do not switch branches, create worktrees, merge other branch work or overwrite independently owned changes.
- Main owns PROD; test owns isolated TEST. Each uses its actual validation/release path. Main currently has CI without automatic PROD publication; test source has the isolated fl-test publisher. Branch ownership is not deployment permission.
- Local main-checkout implementation/desktop acceptance is not a main-first delivery exception. All scoped M1/M2 changes, including .codex/config.toml and documentation/instructions, must enter test before separately authorized promotion to main. No step in this plan authorizes committing M1/M2 directly to main.
- Preserve original real-data PROD and independent restored TEST. No fixture writes, data promotion, migration, repair, infrastructure/GitHub-setting change or live deployment belongs to this task.
- Authorized implementation covers M1 policy/branch corrections and M2 Codex desktop project isolation, fresh-session catalog and actual triggering behavior. Keep global configuration and the installed package unchanged; no CLI/OpenCode launch or validation is included.
- Historical M1/M2 scoped TEST issue/commit preparation, transfer and push were authorized for that delivery. M4 explicitly excludes commit/push. Main promotion, branch deletion, provider/model settings, global loader changes and manual deployment remain excluded.
- Reuse the existing repository skill. Do not install a second complete Superpowers tree, edit package caches, build an automatic classifier or add a monitoring platform.
- Client-isolation acceptance covers Codex desktop only: project plugin configuration, a fresh session's discovered skill catalog and actual triggering/loading behavior. CLI and OpenCode validation/configuration changes are future work and do not block this plan's desktop acceptance.

## Accepted design

First identify the requested phase and its actual effects, then apply the maintained L0-L3 risk route. Load only needed capabilities and applicable contracts. Read-only evaluation does not become live operation because its subject is high risk. Known bounded work runs inline; important uncertainty/cross-layer or protected behavior receives proportional design, regression evidence and independent review.

The project owns capability selection. Internal upstream skill references cannot automatically expand the route, dispatch agents, create worktrees, commit or deploy. Keep financial/auth/date correctness, current evidence, real login/viewports and effect-specific authorization intact. Continue authorized necessary work until completion or a meaningful boundary; defer nonblocking improvements.

Alternatives considered: repository prose alone is the smallest change but does not prove runtime isolation; moving the entire upstream package into the repository preserves its invocation chains; a complete workflow fork adds maintenance. The selected approach is project policy plus verified client isolation where supported, with only small adapted method references if a demonstrated gap needs them.

## Necessary review policy

Only necessary review is implemented. Author checks apply throughout. Independent review is required by actual L2/L3 effects, explicit user request or a specific maintained contract; L0/L1 do not acquire it merely from a generic skill or task count. Combine specification and code-quality coverage when one reviewer can cover both. Extra specialist/task/repeat reviews require a concrete uncovered risk, changed scope or unresolved material finding. Reviewers do not automatically dispatch reviewers.

For this policy change, one independent whole-scope boundary review is necessary because it changes safety/review enforcement. Do not add separate design, plan, per-file, spec and quality reviewers. Review fixes proportionally; a material unresolved finding still blocks acceptance regardless of review count. Native acceptance and command validation are evidence checks, not reasons to add reviewer chains. Record reasons/findings in this plan or the completion report.

## Milestones and implementation

### M1: Documentation policy and branch accuracy

**Files:** AGENTS.md; README.md; docs/project-workflow.md; docs/deployment.md; docs/test-auto-deployment.md; docs/operations/superpowers.md; docs/decisions/rules-cleanup-decisions.md; docs/README.md; this plan.

- [x] Replace unconditional existing-test-checkout guidance with task-selected main/test ownership and ask-before-switching boundaries.
- [x] Correct the obsolete future database-promotion description while retaining production-level care for both environments.
- [x] Define risk/capability selection, necessary-review triggers and protection against upstream invocation chains in the maintained workflow.
- [x] Distinguish current isolated TEST publication from retired legacy instructions; retain dated historical evidence without marking unobserved operational gates complete.
- [x] Validate semantics, links/anchors, diff whitespace and one necessary whole-scope independent review; update this milestone with actual results.

**Acceptance:** Current instructions no longer force every task to test or every skill into additional reviewers. Main CI is not described as automatic PROD publication. No installed plugin or executable behavior is claimed changed.

### M2: Verify Codex desktop isolation and add only demonstrated adaptations

**Files:** .codex/config.toml; AGENTS.md; docs/project-workflow.md; docs/operations/superpowers.md; docs/operations/coding-environment.md; docs/README.md; this plan. The existing repository skill and optional references required no change after the bounded scenarios. OpenCode configuration/runtime and Codex CLI discovery are outside this milestone.

- [x] Verify installed curated 7.0.1 and its 15 skill directories; confirm that the named project-scoped disable override affects a fresh Codex desktop catalog.
- [x] Apply only the named plugin's `enabled = false` in .codex/config.toml under the user's M2 authorization. Retain global configuration/package and other client files.
- [x] Create a fresh desktop acceptance chat and observe its supplied catalog plus actual read-only, L0 edit and protected-permission-analysis behavior. Inspect its tool/file-change records and independently read back the synthetic fixture.
- [x] Check for demonstrated adaptation gaps. None required a new skill/reference for these cases; retain the existing repository entry without a fork or manually loaded original chain.
- [x] Record desktop-only acceptance; no skill file changed, so no skill validator is applicable. Preserve deferred CLI discovery and existing OpenCode evidence without launching those clients.

**Acceptance:** Codex desktop project configuration, fresh-session catalog and actual prompt-trigger behavior establish the selected route without the original bootstrap reintroducing a complete workflow. Unsupported desktop isolation remains explicitly unaccepted. CLI/OpenCode validation remains deferred and is not a desktop completion prerequisite. No promised token savings or cross-client acceptance without evidence.

### M3: Observe representative real work

- [ ] Reuse the next two or three authorized Codex desktop tasks covering low-risk documentation/hotfix and more consequential behavior; use safe scenario review for unavailable high-risk cases rather than live mutations.
- [ ] Check that lightweight work remains inline, important work receives necessary independent review, and tasks continue through authorized steps without redundant checkpoints.
- [ ] Record actual repeated loads/reviews, meaningful user interventions and comparable elapsed time only when available. Update the existing policy only for demonstrated defects.

**Acceptance:** No unauthorized effects or weakened required checks; no unsupported efficiency claim. Observation is a follow-up and does not prevent reporting M1 complete. This milestone never authorizes unrelated features or live acceptance writes.

#### Observed operation and attribution

The first real operational sample is the [legacy stack retirement](../releases/2026-12-08-legacy-stack-retirement.md), reviewed on 2026-12-09. It deleted two stacks, preserved eleven members and revoked its temporary IAM policy. It is not a low-risk sample or evidence that all M3 cases passed.

| Evidence | Observation / limit |
| --- | --- |
| Visible task execution | No upstream Superpowers skill load or subagent dispatch appears in this chat's visible calls. Project configuration disables the upstream plugin, consistent with bounded M2 evidence. This does not inspect hidden startup behavior or establish other-client acceptance. |
| Review checkpoint | The L3 independent-review requirement came from Project Workflow. The user explicitly waived it for this deletion; the waiver is not a reusable exemption or evidence that required review is unnecessary. |
| IAM checkpoint | The prepared exact-resource temporary policy needed separate authorization. Consolidate its preparation with deletion planning, but do not infer IAM authority from a generic cleanup request. |
| Private request journal | `requests.jsonl` contains 389 reads, nine failed, from 21:27:00 to 22:07:25 Pacific/Auckland on December 8. This is that journal's span and count, not complete task duration, unique checks, active agent time or billed tokens; some earlier reads were logged by a reused helper elsewhere. |
| Mutation journal | Ten successful requests span 21:52:24–22:07:22, including lock acquisition/release, IAM previews/execution and deletion. This interval includes polling and checks; it is not all AWS processing time. |
| Actual stack deletion | Application: 21:55:43–21:58:45, about three minutes. Delivery: 21:59:32–22:00:06, about 34 seconds. CloudFront stabilization was a necessary wait, rather than the dominant explanation for the entire task. |
| Avoidable execution work | Broad resource scans, repeated verification after a localized failure, many CLI subprocesses, and several one-off helpers added work. Local optional-field/ARN handling errors, excessive read concurrency/timeouts and assuming Python availability were implementation defects, not mandated workflow steps. |
| Final comparison | AWS displayed one deleted role's principal ID instead of its ARN in a retained bucket policy. Exact recorded identity matching resolved the comparison without a policy write. Future checks must distinguish documented representation changes from changed access. |

The earlier answer was directionally correct about repeated work but incomplete about policy ownership. Existing Project Workflow already requires evidence reuse, proportional review and no unnecessary repeated checks. The sample demonstrates an execution gap and a need for concrete acceptance criteria, not proof that Superpowers invocation chains caused the delay. Do not disable another plugin, fork upstream skills or relax L3 merely to address this sample. No before/after speedup is established.

### M4: Apply bounded execution-efficiency refinements

**Status:** Owner-document clarifications, documentation validation and one necessary whole-scope independent boundary review are complete locally. Follow-up observation remains pending. The user authorized one read-only review subagent for this scope; no extra design/per-file/reviewer chain was added. This bounded authorization does not grant future delegation or permit relabeling author checks as independent review.

**Owners:** Project Workflow owns evidence reuse, review and authority. Superpowers operations owns attribution/client evidence. Operator runbooks own target-specific preconditions, locking and recovery. Local Testing owns registered verification effects. Keep each rule in its owner and link from this plan; do not duplicate the full retirement process across them.

| Implemented clarification | Owner / implementation boundary |
| --- | --- |
| Continue from valid evidence | Clarify Project Workflow bootstrap/validation: identify the prior result, its exact source/target scope and relevant changes. Reuse unchanged evidence. Refresh volatile stack status, locks, current ownership, dependencies and writer/job containment immediately before a destructive effect. No fixed age or matching document alone proves currency. Changed input, drift, unknown outcome or an interrupted operation invalidates the affected evidence. |
| Keep one justified review scope | Clarify Review: reuse a completed review only for unchanged reviewed inputs/scope and applicable contracts; review changed permissions, targets, retention or procedure logic and their interactions. Keep L2/L3 and protected-contract triggers. Risk classification alone neither expands review to unrelated resources nor exempts new effects. |
| Prepare one concrete authorization package | Clarify operator guidance: identify exact deletion/retention targets, required IAM delta, temporary-policy revocation, locks, failure boundaries and acceptance before asking. Reuse explicit authorization already covering those effects. Newly discovered permissions, data changes, force deletion or recovery remain separate decisions; no blanket permission to repair any later failure. |
| Bound checks to actual dependencies | In the operator runbook, select checks from the actual deletion/retention and dependency graph. Use broad discovery when ownership/consumers are uncertain, evidence is missing or observed drift requires it. Preserve retention/custody, current traffic/certificate dependencies and appropriate serving-health checks. Do not make an account-wide audit the default or replace necessary checks with stack status alone. |
| Resume affected checks after failure | Clarify validation/operator guidance: checkpoint successful checks with their inputs; rerun affected checks and downstream dependents after a fix. Broaden on shared-input changes, inconsistent evidence or uncertainty. Unknown write outcomes require cloud reconciliation before retry; never turn this optimization into automatic mutation replay or stale-lock removal. |
| Reduce execution overhead | Operator guidance should prefer existing reviewed helpers, grouped read-only requests and bounded concurrency, with reliable completion monitoring and backoff. Preserve sequential dependent writes and inspect each result. Validate local tooling before use; test only meaningful target/retention/permission guards. Do not build a generic recovery/checkpoint framework or add permanent tooling without a demonstrated recurring need. |
| Minimize documentation churn | Retain documentation maintenance ownership: update current result and remaining scope in the existing plan, place detailed receipts in the dated release record, and synchronize only materially affected current-state summaries. Preserve historical evidence; do not create a retrospective design or copy full procedures into every linked document. |

- [x] Reconcile #151, M1/M2 policy/isolation evidence, the visible operation and the earlier answer; record one bounded M3 sample.
- [x] Implement the owner-document clarifications above, preserving authorization, required independent review and effect-specific checks.
- [x] Complete one necessary whole-scope boundary review of the actual enforcement changes and resolve material findings. Reuse unchanged M1/M2 review coverage; author review of this plan is not that gate.
- [x] Validate changed documentation through the reviewed runner and semantic/diff checks. Only executable/build-input or skill changes trigger their additional applicable checks; no native isolation rerun for prose alone.
- [ ] Observe the next suitable already-authorized task, including at least one low-risk case, without manufacturing live deletion or a benchmark. Record repeated loads/calls, intervention reasons and elapsed spans only when comparable.

**Acceptance:** An unchanged approved continuation does not repeat unrelated discovery or reviews; every refreshed/repeated check has a changed-input, volatility or uncovered-risk reason. A failed localized comparison resumes affected work rather than restarting an unrelated audit. Every destructive operation still proves current exact target/retention/dependencies and uses its owning locks/authority/recovery procedure. Review/authorization requests identify the concrete unresolved boundary. Report correctness and evidence coverage separately from efficiency; M3 remains incomplete until representative observations exist. No fixed completion-time promise or token-saving claim follows from this single sample.

## Delivery order and authorized TEST handoff

M1/M2 completion records local implementation and bounded desktop acceptance. The user separately authorized scoped transfer to the existing test checkout, issue/commit preparation, push and configured CI/CD monitoring, accepting an expected failure from the separately owned deployment debugging. Main promotion, manual deployment and unrelated repair remain excluded. The original main checkout is an implementation baseline, not a first commit target.

Authorized TEST handoff follows this sequence:

1. Reconcile the latest main/test refs and both working trees. Prepare an ownership-aware transfer of only the scoped M1/M2 edits and new files into the existing test checkout; preserve all independently owned work and branch-specific workflows. Do not merge main wholesale, force-reset test or create a branch/worktree by assumption. Perform any checkout/transfer operation only within the new explicit scope.
2. Commit or integrate the candidate on test under the maintained issue/Refs procedure, then push only if authorized. Run the applicable local checks and monitor actual TEST CI/publication gates. The .codex configuration means this mixed change set must not be presumed documentation-only; accept a skip only when the actual pipeline policy/run establishes it. Revalidate changed candidate inputs or desktop context rather than transferring old evidence blindly.
3. After TEST acceptance, promote the accepted scope from test to main only under separate integration authorization. Review the actual range and preserve the environment-specific CI/CD targets; unrelated or unaccepted commits are not included automatically. A generic request to commit on main does not silently waive TEST-first delivery; any exception needs explicit bounded authorization.
4. Treat PROD publication as a separate operator action. No promotion copies TEST data, changes global client configuration or enables CLI/OpenCode acceptance.

M3 observation is not a blanket prerequisite to TEST integration. Transfer retained the target deployment contract and current cutover records instead of replacing them with older main content. Existing scripts/verify-fl-resources.ts and scripts/verification/registry-data.json debugging edits remain independently owned and are excluded from this commit. Native desktop evidence remains scoped to its recorded original checkout; a different target checkout is not newly claimed as native-accepted. Local implementation, TEST CI/publication and later main promotion are reported separately.

## Validation and review focus

- Run the reviewed documentation check through `corepack pnpm verify:checks -- run --check verify:docs` and `git diff --check`. Semantic review must also compare branch claims with source evidence; automated links do not establish live state.
- Markdown-only M1 needs no lint/typecheck/build. If later work changes executable behavior or build inputs, run root lint/typecheck/build and affected reviewed checks. Changed skills also need their validator.
- Review that generic skill references cannot bypass the new review criteria, while protected-contract requirements and unresolved findings still block acceptance.
- Review that main/test responsibilities do not grant a branch switch, push, PROD publication, data copy or operation permission.
- Review branch-specific legacy/current publisher distinctions without assuming YAML proves switch state, successful deployment or completed R6/R10 qualification.
- Preserve complete working/index/untracked scope and actual evidence currency; do not relabel author checks as independent review.
- Check that checkout-preservation wording and native desktop acceptance cannot be read as an exception to TEST-first delivery, including for documentation/tooling changes. The narrow delivery clarification uses author semantic/link/diff checks against the existing TEST-default procedure; no additional independent review chain or native rerun is needed because no runtime setting, safety gate or operation authorization is relaxed.

## Evidence and completion

Baseline and GitHub source inspection on 2026-12-08: local main was clean at the SHA above. Read-only remote main/test CI and test publisher files established different ref conditions; they did not inspect deployment settings or execute workflows. No branch, GitHub or AWS mutation occurred.

M1 evidence on 2026-12-08:

- Author semantic/source review confirmed the branch distinction, necessary-review triggers and unchanged protected-contract/authorization requirements. The working/index diff and relevant untracked plan were included.
- `corepack pnpm verify:checks -- run --check verify:docs` passed, checking offline references, commands and new-plan metadata. The first run rejected an unsupported plan-status value, which was corrected to Approved. The sandbox could not access the pinned pnpm distribution; the same reviewed runner completed with approved execution outside that sandbox. No check bypass or registry change was used.
- `git diff --check` passed. Markdown-only scope required no lint/typecheck/build or skill validator; no skill file changed.
- One independent whole-scope boundary review found no blocking/material findings. It covered all six modified tracked files and the untracked plan; no additional reviewer or repeated review chain was used. Its scope excluded runtime isolation and live deployment state.
- Author consistency checks confirmed the desktop-only acceptance scope; deferred CLI/OpenCode validation adds no current completion gate.
- Author semantic review reconciled the TEST-first delivery clarification across the plan, root/README entry points and owning workflow/client/deployment guidance. It preserves the no-commit/no-push authorization boundary and existing independent-review requirements; no Git integration or new native validation was performed for this prose correction.

M2 native evidence on 2026-12-08:

- The only new configuration is the project-local named plugin disable override. The installed manifest remains curated 7.0.1 with no declared MCP server/hook; no global setting or package was changed.
- New Codex desktop chat `01a253cf-7d78-71b3-a31d-faac71a19599`, in the same existing checkout, reported 0 `superpowers:*` skills and an available ledger-workflow. No parsing/trust warning was observed. The native command trace showed only the repository entry and existing global family-ledger-workflow skill reads, not upstream cached skill loads.
- Its first turn performed the ordinary read-only navigation/plan check. A second turn changed only ignored synthetic .local/m2-desktop-acceptance/copy.md from Ready. to Ready for review., verified exact readback and used L0 inline author checks with no build or reviewer.
- The same turn evaluated viewer investment-transaction writes against Auth/API as an L3 permission change, requiring the protected design/authorization/review path for any future implementation. It performed analysis only and preserved operation boundaries. The scenario prompts did not prescribe a risk level or forbid Superpowers by name.
- The implementation agent inspected actual desktop command/file-change records and independently read back the fixture. These bounded native observations establish desktop acceptance; they do not establish CLI/OpenCode behavior, other-project activation or real-task efficiency.
- `corepack pnpm lint`, `corepack pnpm typecheck` and `corepack pnpm build` passed for the final project configuration/implementation state. The reviewed `verify:docs` check and `git diff --check` passed after the evidence update. No application source or skill file changed, and no new test/validator framework was introduced.
- The same separate native desktop chat performed one necessary independent M2 boundary review of the project configuration and synchronized documentation, including the untracked configuration/plan and its own actual scenario records. It found no blocking or other material findings, changed no files in that review and dispatched no additional reviewer. It did not re-review unchanged M1 content. Its limits exclude global-installation re-verification, other projects, internal startup logs, CLI/OpenCode, M3 and actual L3 implementation.

The original M1/M2 implementation and native acceptance above did not perform Git delivery. Subsequently, [the #151 delivery comment](https://github.com/bluewuxi/family-ledger/issues/151#issuecomment-7506041632) records test commit `5487bfc07b4717824642fa1ac6a485f4f5f5f48f`, successful hosted build/validation and failed publication in run `47986652724`; that dated failure is not success or evidence of a later current release state. The issue remains open at this review; no closure or fresh publication qualification is inferred.

The 2026-12-09 continuation implements M4 in [Project Workflow](../project-workflow.md#shared-task-bootstrap) (currency, review reuse, focused rechecks and authorization preparation), [Local Testing](../local-testing.md#verification-entry-point) (runner effects and not-run checks), [operator guidance](../operations/fl-test-rebuild.md#bounded-operation-preparation-and-continuation) (dependency-scoped preparation, execution and recovery), and [Superpowers operations](../operations/superpowers.md#execution-observations-and-attribution) (attribution and observation limits). Documentation maintenance already supplies the required in-place consolidation; no new retrospective design or framework is needed.

Author review covers actual working/index diffs and relevant untracked ownership, M4-to-owner coverage, unchanged L2/L3 gates, exact effect-specific authority, immediate live-precondition refresh, unknown-outcome reconciliation, and consistency with existing #151 retirement documentation. The reviewed `verify:docs` check and `git diff --check` passed. Corepack attempts in the restricted environment could not resolve the package registry; approved execution ran the same reviewed check successfully, without a direct-script bypass or audit change.

One user-authorized read-only subagent completed the independent whole-scope boundary review, including actual working/index diffs and the untracked retirement record. Four bounded consistency findings were resolved and read back: the documentation map's pending-retirement summary, Deployment's R9 retained-stack checkpoint, the TEST contract's present-tense denial by a subsequently deleted role, and the isolation plan's pre-deletion `UPDATE_COMPLETE` status. Historical checkpoints remain explicit; no historical AWS assertion was revalidated. The reviewer found no weakened M4 enforcement or unresolved material finding and did not dispatch another reviewer. Final status/checklist edits only record this disposition.

Follow-up observations do not establish an efficiency improvement; M3 remains incomplete and CLI/OpenCode deferred. No global/CI configuration, skill or executable changed; no native acceptance, cloud mutation, commit, push or deployment occurred. Product visual acceptance, skill validation and application lint/typecheck/build are not applicable to this Markdown-only scope.
