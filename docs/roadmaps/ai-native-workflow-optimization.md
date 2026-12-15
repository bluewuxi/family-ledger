# AI-native workflow optimization roadmap

**Phase 6 · Updated 16 December 2026**

[Phase 6.0 evaluation](../evaluations/2026-12-15-ai-native-workflow-evaluation.md) · [Project roadmap](../roadmap.md) · [Workflow rules](../project-workflow.md)

**Current position.** Phase 6.0 is complete. Phase 6.1 is the next proposed investigation. No later phase has started.

The goal is to reduce repeated reading, verification effort and avoidable interruptions while preserving financial correctness, access controls and independent review. This roadmap tracks decisions. The existing [workflow selection rules](../project-workflow.md#workflow-selection) govern execution and authorization.

## Phase decisions

| Phase | Priority | Status | Question and intended result | Evidence for the decision |
| --- | --- | --- | --- | --- |
| 6.0 · Baseline | P0 | Complete | What worked in the first cross-layer delivery? Preserve a dated assessment and a navigable roadmap. | [Case and evidence](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence) connect design, review and both releases. Unknown costs remain explicit. |
| 6.1 · Context recovery | P1 | Next | Which reading and reconstruction can a returning contributor avoid? Assess the existing portable handoff and propose the smallest useful improvement. | Compare a clean continuation with one containing changed inputs. Count repeated sections and check whether drift, scope, approvals, outstanding findings and invalidated checks are identified. |
| 6.1A · Git workspace lifecycle | P1 | Proposed | Can different AI agents create and resume the same task regardless of branch prefix? Review naming, local and remote branch lifecycles, and when to use or retire a worktree. | Trace a cross-agent handoff and a completed task. Check whether each agent can identify ownership, preserve unfinished work and distinguish cleanup candidates from authorized removals. |
| 6.2 · Verification efficiency | P1 | Proposed | Can contributors distinguish required checks, direct matches, shared dependencies, fallback recommendations and restricted operations more quickly? | Replay the [baseline range](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#reproducing-the-planner-observation) and a narrow change. Compare selection reasons, missed checks, repeated runs and audit effort. Preserve effect review and all required gates. |
| 6.3 · Delivery workflow | P1 | Proposed | Can delivery requests make Issue creation, closure and release targets explicit at the outset? Make exact release evidence easy to find after a local plan is completed. | On a real delivery, count avoidable stops and verify that a reader can recover the Issue, commit, workflow result, environment and remaining acceptance from existing records. Respect client approval decisions. |
| 6.4 · Traceability pilot | P2 | Conditional | Would a second domain benefit from the spending pilot's lookup approach? Compare [FX-HISTORY-001](../specs/2026-12-14-currency-allocation-design.md#fx-history-001) and [MD-VALUE-001](../specs/2026-12-14-market-closures-design.md#md-value-001) as candidate questions. | Start with a real maintenance need. Compare finding the relevant sentence and assertion with ordinary search versus a mapping. Expand only if better precision repays ongoing maintenance. |
| 6.5 · Field evaluation | P2 | Proposed | Which changes should be kept, revised or retired? Review the next two or three comparable product tasks. | Compare the [baseline measures](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison), record differences in task size and risk, and report unresolved evidence gaps. |

## Sequence and scope

Proceed in numerical order by default. Phase 6.1 informs both verification and delivery work. Phase 6.3 can proceed independently of planner implementation. Use the Phase 6.2 findings to decide whether Phase 6.4 is worthwhile. A decision to defer the pilot is a valid input to Phase 6.5.

For Phase 6.1, begin with the [portable handoff](../operations/coding-environment.md#portable-handoff) and [recovery requirements](../project-workflow.md#shared-task-bootstrap). Check what a second session can recover from the existing plan, Git state and a curated handoff. Distinguish missing information from information that was available but hard to find. Keep private task state in its existing local location. Compare equivalent tasks or checkpoints before claiming savings.

For Phase 6.1A, review whether `codex/*` is hard-coded in [task branch rules](../project-workflow.md#task-branches), client defaults, scripts or CI. Distinguish naming preferences from enforced constraints and historical references. Compare a typical `codex/*` task with an equivalent task using an agent-neutral prefix, including handoff between clients. Use the evidence to decide whether naming changes are needed. Feed any proposed task closure rules into Phase 6.3.

## Maintaining this roadmap

- When a phase begins, investigate the current behavior and reuse prior decisions. For material changes, agree on the specification before writing that phase's implementation plan. Keep routine corrections lightweight.
- Link the active phase's specification, plan and evidence from its row as they become available. Update the status and date when a decision changes. Keep the dated evaluation stable.
- At each review, ask whether the problem improved, what recurring work the change adds and whether the next phase is still justified. Prefer a simpler process when the evidence is inconclusive.
- Use existing Git history, reviewed checks and delivery records. Preserve [review and validation](../project-workflow.md#review), [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow) and [separate acceptance reporting](../operations/project-workflow-procedures.md#completion-reporting). No additional mandatory task document, telemetry service or approval gate is introduced.
