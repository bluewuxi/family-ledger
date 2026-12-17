# AI-native workflow optimization roadmap

**Phase 6 · Updated 17 December 2026**

[Phase 6.0 evaluation](../evaluations/2026-12-15-ai-native-workflow-evaluation.md) · [Project roadmap](../roadmap.md) · [Workflow rules](../project-workflow.md)

**Current position.** [Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) remains open. Local work through Phase 6.4A is complete. The user confirmed the catalog deferral and the context efficiency implementation. Native client acceptance remains partial, real delivery evidence is pending and Phase 6.5 remains paused.

The goal is to reduce repeated reading, verification effort and avoidable interruptions while preserving financial correctness, access controls and independent review. This roadmap tracks decisions. The existing [workflow selection rules](../project-workflow.md#workflow-selection) govern execution and authorization.

## Phase decisions

| Phase | Priority | Status | Question and intended result | Evidence for the decision |
| --- | --- | --- | --- | --- |
| 6.0 · Baseline | P0 | Complete | What worked in the first cross-layer delivery? Preserve a dated assessment and a navigable roadmap. | [Case and evidence](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence) connect design, review and both releases. Unknown costs remain explicit. |
| 6.1 · Context recovery | P1 | Evaluated · Keep current practice | The [approved design](../specs/2026-12-16-context-recovery-design.md) added guidance for resuming work. The [trial](../plans/2026-12-16-context-recovery.md#results) found no reduction in repeat reads, searches or approval questions. | [Four fresh Codex readings](../plans/2026-12-16-context-recovery.md#fresh-context-comparison) and [remaining evidence gaps](../plans/2026-12-16-context-recovery.md#other-cases-and-decision). Native and cross-client switching remain unverified. |
| 6.1A · Git workspace lifecycle | P1 | Implemented locally · Partial native acceptance | [Design](../specs/2026-12-16-git-workspace-lifecycle-design.md) and [implementation plan](../plans/2026-12-16-git-workspace-lifecycle.md) for new `task/` branches, unchanged existing names and `AI-Agent` trailers. | [Results and limits](../plans/2026-12-16-git-workspace-lifecycle.md#results) cover both prefixes, synthetic handoffs and attribution. |
| 6.2 · Verification efficiency | P1 | Implemented locally · Keep full output | The [design](../specs/2026-12-16-verification-efficiency-design.md) and [implementation plan](../plans/2026-12-16-verification-efficiency.md) separate missed entry points from the cost of interpreting recommendations. | [Results](../plans/2026-12-16-verification-efficiency.md#results) show all 114 entry-point pairs covered. The compact view did not reduce follow-up lookups on the historical range. |
| 6.3 · Delivery workflow | P1 | Implemented locally · Field evaluation pending | The [design](../specs/2026-12-16-delivery-workflow-design.md) covers issue reuse, three confirmation points and a preview of the proposed branch base, defaulting to `main`. | [Local results and field evaluation](../plans/2026-12-16-delivery-workflow.md#results) distinguish checkpoint and batch decisions from evidence on the next authorized delivery. |
| 6.4 · Traceability pilot | P2 | Deferral confirmed | [Keep the spending catalog](../specs/2026-12-16-traceability-pilot-design.md). Use ordinary search for FX history and listed closures. | [The comparison](../specs/2026-12-16-traceability-pilot-design.md#comparison) found limited help locating assertions. [Reconsider](../specs/2026-12-16-traceability-pilot-design.md#cost-and-reconsideration) if a real edit exposes a recurring gap. |
| 6.4A · Context efficiency | — | Local implementation confirmed | Reduce repeated reading while keeping one client entry and the detailed flowchart. | The [design](../specs/2026-12-17-context-efficiency-design.md) defines the baseline. [Five paired cases](../plans/2026-12-17-context-efficiency.md#results) retained their decisions. The static common entry sample fell from 26,922 to 13,863 characters. |
| 6.5 · Field evaluation | P2 | Paused | Which changes should be kept, revised or retired? Review the next two or three comparable product tasks. | Compare the [baseline measures](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison), record differences in task size and risk, and report unresolved evidence gaps. |

## Sequence and scope

On the next separately authorized delivery, follow the [Phase 6.3 field check](../plans/2026-12-16-delivery-workflow.md#results). Keep the issue open for outstanding acceptance. The Phase 6.4 decision requires no additional implementation and does not start Phase 6.5.

For Phase 6.1, begin with the [portable handoff](../operations/coding-environment.md#portable-handoff) and [recovery requirements](../project-workflow.md#shared-task-bootstrap). Check what a second session can recover from the existing plan, Git state and a curated handoff. Distinguish missing information from information that was available but hard to find. Keep private task state in its existing local location. Compare equivalent tasks or checkpoints before claiming savings.

Phase 6.3 carries the [workspace proposal](../specs/2026-12-16-git-workspace-lifecycle-design.md#lifecycle-and-closure) into [evidence and closure](../specs/2026-12-16-delivery-workflow-design.md#evidence-and-closure).

## Maintaining this roadmap

- When a phase begins, investigate the current behavior and reuse prior decisions. For material changes, agree on the specification before writing that phase's implementation plan. Keep routine corrections lightweight.
- Link the active phase's specification, plan and evidence from its row as they become available. Update the status and date when a decision changes. Keep the dated evaluation stable.
- At each review, ask whether the problem improved, what recurring work the change adds and whether the next phase is still justified. Prefer a simpler process when the evidence is inconclusive.
- Use existing Git history, reviewed checks and delivery records. Preserve [review and validation](../project-workflow.md#review), [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow) and [separate acceptance reporting](../operations/project-workflow-procedures.md#completion-reporting). No additional mandatory task document, telemetry service or approval gate is introduced.
