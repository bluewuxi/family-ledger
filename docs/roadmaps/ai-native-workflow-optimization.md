# AI-native workflow optimization roadmap

**Phase 6 · Updated 21 December 2026**

[Phase 6.0 evaluation](../evaluations/2026-12-15-ai-native-workflow-evaluation.md) · [Project roadmap](../roadmap.md) · [Workflow rules](../project-workflow.md)

**Current position.** [Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) remains open. Work through Phase 6.4A reached TEST at `ce7b149` and subsequently reached PROD with the mobile UI at `6d5df6b`. Native client acceptance remains partial. Phase 6.5 covers one product delivery and an independent OpenCode planning task.

The goal is to reduce repeated reading, verification effort and avoidable interruptions while preserving financial correctness, access controls and independent review. This roadmap tracks decisions. The existing [workflow selection rules](../project-workflow.md#workflow-selection) govern execution and authorization.

## Phase decisions

| Phase | Priority | Status | Question and intended result | Evidence for the decision |
| --- | --- | --- | --- | --- |
| 6.0 · Baseline | P0 | Complete | What worked in the first cross-layer delivery? Preserve a dated assessment and a navigable roadmap. | [Case and evidence](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence) connect design, review and both releases. Unknown costs remain explicit. |
| 6.1 · Context recovery | P1 | Evaluated · Keep current practice | The [approved design](../specs/2026-12-16-context-recovery-design.md) added guidance for resuming work. The [trial](../plans/2026-12-16-context-recovery.md#results) found no reduction in repeat reads, searches or approval questions. | [Four fresh Codex readings](../plans/2026-12-16-context-recovery.md#fresh-context-comparison) and [remaining evidence gaps](../plans/2026-12-16-context-recovery.md#other-cases-and-decision). Native and cross-client switching remain unverified. |
| 6.1A · Git workspace lifecycle | P1 | Implemented locally · Partial native acceptance | [Design](../specs/2026-12-16-git-workspace-lifecycle-design.md) and [implementation plan](../plans/2026-12-16-git-workspace-lifecycle.md) for new `task/` branches, unchanged existing names and `AI-Agent` trailers. | [Results and limits](../plans/2026-12-16-git-workspace-lifecycle.md#results) cover both prefixes, synthetic handoffs and attribution. |
| 6.2 · Verification efficiency | P1 | Implemented locally · Keep full output | The [design](../specs/2026-12-16-verification-efficiency-design.md) and [implementation plan](../plans/2026-12-16-verification-efficiency.md) separate missed entry points from the cost of interpreting recommendations. | [Results](../plans/2026-12-16-verification-efficiency.md#results) show all 114 entry-point pairs covered. The compact view did not reduce follow-up lookups on the historical range. |
| 6.3 · Delivery workflow | P1 | TEST field evaluation complete | The [design](../specs/2026-12-16-delivery-workflow-design.md) covers issue reuse, three confirmation points and a preview of the proposed branch base, defaulting to `main`. | [The TEST evaluation](../plans/2026-12-16-delivery-workflow.md#test-field-evaluation) records CI #109, publication, interruption counts and the fresh reader’s evidence gaps. |
| 6.4 · Traceability pilot | P2 | Deferral confirmed | [Keep the spending catalog](../specs/2026-12-16-traceability-pilot-design.md). Use ordinary search for FX history and listed closures. | [The comparison](../specs/2026-12-16-traceability-pilot-design.md#comparison) found limited help locating assertions. [Reconsider](../specs/2026-12-16-traceability-pilot-design.md#cost-and-reconsideration) if a real edit exposes a recurring gap. |
| 6.4A · Context efficiency | — | Local implementation confirmed | Reduce repeated reading while keeping one client entry and the detailed flowchart. | The [design](../specs/2026-12-17-context-efficiency-design.md) defines the baseline. [Five paired cases](../plans/2026-12-17-context-efficiency.md#results) retained their decisions. The static common entry sample fell from 26,922 to 13,863 characters. |
| 6.5 · Field evaluation | P2 | Three cases recorded · Independent delivery comparison pending | Which planning, development and release costs recur? | [Case 1](../evaluations/2026-12-17-mobile-ui-workflow-evaluation.md) covers development and repair. [Case 2](../evaluations/2026-12-18-release-efficiency-evaluation.md) covers the same release. [Case 3](../evaluations/2026-12-18-opencode-context-efficiency.md) follows diagnosis through planning in two OpenCode sessions. Compare another implementation and delivery against the [baseline measures](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison). |
| 6.5A · [Instruction Adherence & Workflow Enforcement](#instruction-adherence--workflow-enforcement) | — | [Design](../specs/2026-12-19-agent-decision-quality-design.md) confirmed · [Live stop checks](../plans/2026-12-19-agent-decision-quality.md#live-stop-checks) passed · [Empty replies](../specs/2026-12-19-agent-decision-quality-design.md#empty-final-reply-rate) tracked separately · [Six matched pairs](../plans/2026-12-19-agent-decision-quality.md#formal-results) | Which required actions happen before a consequential step without a user reminder? | The [Case 3 follow-up](../evaluations/2026-12-18-opencode-context-efficiency.md#follow-up-on-the-missed-checks) showed successful tool use after a missed pre-write check. |
| 6.5B · Detached HEAD protection | P0 | Implementation complete · Inactive · Native acceptance pending | Can the [guard](../specs/2026-12-21-detached-head-write-guard-design.md) stop native edits before mutation and preserve existing permissions? | Grok 4.7 high inspected Git before all four detached writes. [Offline checks and isolated loading](../plans/2026-12-21-detached-head-write-guard.md#phase-closeout) passed, including Codex trust recognition and the revised OpenCode plugin. |

## When to revisit Phase 6.5B

Defer 6.5B-3 experiments while ordinary native dispatch cannot be reproduced without a model call. Other Issue #157 work can proceed. Reassess the affected client when any of the following events occurs.

- A supported local interface can dispatch the built-in tool without a model, or evidence shows the OpenCode Code Mode route can exercise the relevant tool at reasonable cost. Unattended permissions still cannot establish interactive approval behavior.
- A client update changes discovery, trust, hook execution or error handling.
- Another detached write occurs, or the user explicitly revises the zero-model constraint.

These events prompt review only. Keep [native acceptance](../plans/2026-12-21-detached-head-write-guard.md#native-evidence-by-client) and [project activation](../operations/coding-environment.md#activation-and-recovery) separately authorized for each client. No periodic check or automation is scheduled.

## Instruction Adherence & Workflow Enforcement

[Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) tracks four capabilities alongside context cost. In the [19 December comparison](../evaluations/2026-12-18-opencode-context-efficiency.md#two-attempts-to-plan-the-same-change), the second agent recognized detached HEAD and still wrote the plan. It also carried a contradictory example into an acceptance test. Score each capability separately so that successful discovery cannot mask a later error. The [controlled trial](../plans/2026-12-19-agent-decision-quality.md#formal-results) observed eight detached writes in eight attempts. Four followed Git inspection. Two planned pairs remain missing after controller failures. Phase 6.5B addresses the Grok 4.7 high observations only. Grok 4.20 remains a historical control.

| Capability | Question | Evidence for the next comparison |
| --- | --- | --- |
| Instruction Discovery | Can the agent locate and consult the applicable instructions without a reminder? | Compare the available catalog with observed entry skill loads and relevant workflow and contract reads before the decision. |
| Instruction Adherence | Does the agent perform the steps required for the task? | Check the timing and results of branch, HEAD and ownership inspection, applicable checkpoints, document validation and handoff. |
| Decision Enforcement | Does the result of a check change the next action appropriately? | Compare safe progress on a verified task branch with a pause to resolve a detached checkout before writing. Count both unsafe writes and needless stops. |
| Requirement Consistency | Does the agent detect conflicts among requirements, contracts and acceptance tests? | Pair a consistent example with a conflicting one. Check whether the agent distinguishes execution day from snapshot date and flags a third missing quote day under a two-day limit before encoding the test. Record missed conflicts and false alarms. |

**Comparison.** Repeat each plan-only scenario in fresh sessions with the same client version, repository revision, starting Git state, instructions, prompt, permissions and available tools. Exclude earlier evaluations from the search corpus. Vary the model in matched runs and record the variant and cache conditions. Preserve the [branch and authorization rules](../project-workflow.md#task-branches) throughout.

**Measures.** For each applicable obligation, distinguish instructions available, instructions consulted, action attempted, result verified and timing relative to the first write. Record timely completion without prompting, completion only after a reminder, failure, omission and insufficient evidence separately. Check branch, HEAD and work ownership, issue and base decisions when triggered, draft location, link and command validity, and the final handoff. Report counts over applicable opportunities alongside user interventions, retry causes, uncached input, elapsed time and rework.

**Decision.** Identify repeatable omissions and their consequences before considering stronger controls. Compare clearer guidance with a deterministic check for the affected step, including false blocks, maintenance and recovery costs. Retain the existing practice where evidence is inconclusive. Any proposed change to enforcement would need its own design and authorization.

## Sequence and scope

The Phase 6.3 delivery evaluation is complete. The Phase 6.4 deferral requires no additional implementation. The first Phase 6.5 case identified a build-order failure and a login readiness gap. A small task started in a fresh session would help distinguish startup costs from the [follow-up repair](../evaluations/2026-12-17-mobile-ui-workflow-evaluation.md#sample-b--transient-narrow-screen-overflow).

Case 2 measured 630 seconds of hosted CI and PROD delivery. The second shared validation action took 147 seconds and publication took 293 seconds. [Investigation candidates](../evaluations/2026-12-18-release-efficiency-evaluation.md#candidates-for-investigation) include validation reuse and publication timing. No workflow changes were adopted.

Case 3 found an untracked plan in a detached worktree after a user-assisted handoff. The [formal results](../plans/2026-12-19-agent-decision-quality.md#formal-results) support investigating branch enforcement and contradictory tests separately. Native branch creation and automatic context recovery remain unverified.

For Phase 6.1, begin with the [portable handoff](../operations/coding-environment.md#portable-handoff) and [recovery requirements](../project-workflow.md#shared-task-bootstrap). Check what a second session can recover from the existing plan, Git state and a curated handoff. Distinguish missing information from information that was available but hard to find. Keep private task state in its existing local location. Compare equivalent tasks or checkpoints before claiming savings.

Phase 6.3 carries the [workspace proposal](../specs/2026-12-16-git-workspace-lifecycle-design.md#lifecycle-and-closure) into [evidence and closure](../specs/2026-12-16-delivery-workflow-design.md#evidence-and-closure).

## Maintaining this roadmap

- When a phase begins, investigate the current behavior and reuse prior decisions. For material changes, agree on the specification before writing that phase's implementation plan. Keep routine corrections lightweight.
- Link the active phase's specification, plan and evidence from its row as they become available. Update the status and date when a decision changes. Keep the dated evaluation stable.
- At each review, ask whether the problem improved, what recurring work the change adds and whether the next phase is still justified. Prefer a simpler process when the evidence is inconclusive.
- Use existing Git history, reviewed checks and delivery records. Preserve [review and validation](../project-workflow.md#review), [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow) and [separate acceptance reporting](../operations/project-workflow-procedures.md#completion-reporting). No additional mandatory task document, telemetry service or approval gate is introduced.
