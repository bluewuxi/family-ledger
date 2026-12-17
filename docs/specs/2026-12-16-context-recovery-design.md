# Phase 6.1 · Context recovery

**Approved 16 December 2026.** The user confirmed this design and the revised [implementation plan](../plans/2026-12-16-context-recovery.md). The [comparison](../plans/2026-12-16-context-recovery.md#results) did not meet the adoption threshold. Current rules remain in effect.

[Optimization roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Phase 6.0 baseline](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison)

## Design decision

**What can I safely do next, and what evidence still applies?** A contributor starting a new conversation should be able to answer this without the previous transcript. Add a short continuation prompt, a worked example and an inspection guide to the shared [Handoff procedure](../operations/project-workflow-procedures.md#handoff). Use existing brief fields, commands and review requirements.

## Current assessment

Phase 6.0 observed repeated reading after compaction. The avoidable share and checkpoint availability are unknown. The [December 2 exercise](../releases/2026-12-02-opencode-native-acceptance.md) demonstrated two-way client handoff and manual compaction with synthetic data. Its final checkpoint required baseline review even though no check was stale.

At revision `65f247c`, the [shared bootstrap](../project-workflow.md#shared-task-bootstrap) already permits reuse in an active context. After a handoff or compaction, it requires explicit reading of applicable sources and reconciliation with the original request. The [portable handoff](../operations/coding-environment.md#portable-handoff) already stores an immutable baseline and a replaceable local checkpoint.

| Question | Available evidence | Gap for the returning contributor |
| --- | --- | --- |
| What was agreed and what remains? | The [saved brief](../../scripts/coding-environment/handoff.ts) has decisions, authorization references, checks, unresolved items and next actions. | The inspection result omits the brief. A task ID and the location of the saved decision can be lost at the session boundary. |
| Which sections matter now? | Scope and contracts identify paths. The procedure asks for applicable sections. | File paths alone leave the reader to rediscover the relevant heading or assertion. Section references can live in existing prose fields. |
| What changed? | Inspection distinguishes baseline and checkpoint differences, ownership, source kinds and stale checks. | A baseline alone can yield `current`. A saved checkpoint can still yield `review-required`. Neither status describes completion or permission. |
| What needs attention first? | The [CLI](../../scripts/coding-environment/cli.ts) returns structured inspection results. | Both `review-required` and `blocked` use exit code 2. Reading only the exit code loses the recovery path. |

### Paired assessment

On 16 December, [`verify:coding-environment`](../../scripts/verify-coding-environment.ts) and [`verify:input-evidence`](../../scripts/verify-input-evidence.ts) passed at the revision above. The recovery decisions below interpret those temporary Git fixtures.

| Case | Observed behavior | Recovery decision |
| --- | --- | --- |
| Saved fixture, unchanged inputs | Inspection returns `current` despite staged, unstaged and untracked work already present at the baseline. | Preserve that work. Read the brief to find the pending review and reconcile local-only scope with the request. |
| Same fixture, changed index only | The worktree text and short status look unchanged. The fingerprint differs and `local-check` is stale. | Inspect the staged difference and its owner. Withhold the old result for affected work. |
| Changed procedure or contract | A procedure change marks an instruction and stales the fixture check. A contract edit before first save survives as baseline drift. | Read the changed source and assess dependent decisions even when nothing changed after save. |
| Unrelated narrative edit with scoped evidence | The task requires review while the eligible check remains current. | Account for the outside change separately and preserve the check's limited scope. |

The first two cases share three recovery sections (Shared task bootstrap, Handoff and Portable handoff). The second adds index reconciliation. Both require looking beyond inspection for four facts in the saved brief — goal, phase, excluded effects and next action. This offline assessment identified where to improve lookup. It did not measure repeat reads, recovery time or token savings.

## Proposed behavior

### Optional fresh conversation

At a natural boundary such as explicit design approval, offer a fresh conversation once if context is running low or earlier decisions have become hard to find after compaction. Use a client signal when available. Avoid guessing token counts or prompting at every milestone. The user can stay in the conversation. The suggestion never interrupts authorized work or an operation in progress.

First make the decision and outstanding work recoverable in the existing task documents or local checkpoint. Verify what the next session can access. Flag uncommitted files and local-only records that require the same checkout. Provide one copyable prompt in the user's language with the phase, source path, confirmed status, next permitted action and stopping point. Include the branch or known task ID when it helps. Omit private data and never infer approval from a completed draft.

The example below illustrates the earlier plan review stage, before the user approved the plan. Generate the next action from the latest user instruction and verified artifact status each time.

> Continue Phase 6.1 in the same checkout on `codex/workflow-optimization-baseline`. The design and plan are local changes. Review the existing draft in `docs/plans/2026-12-16-context-recovery.md` against the approved design in `docs/specs/2026-12-16-context-recovery-design.md`. Report any gaps and wait for my confirmation before implementation.

### Checkpoint and recovery

**At a session boundary**, pass the task ID and phase in the private continuation message when available. Keep the saved brief in the [ignored task directory](../operations/coding-environment.md#portable-handoff). Use real paths in scope arrays and heading anchors in prose. Retain check records, original fingerprints and separate completion states.

| Existing field | Example for a plan awaiting approval |
| --- | --- |
| `goal`, `phase` | Improve context recovery. Draft plan under review. |
| `decisions` | The user approved `docs/specs/2026-12-16-context-recovery-design.md#proposed-behavior`. Recheck `docs/project-workflow.md#shared-task-bootstrap`. |
| `authorization` | Reference the user's design confirmation and request for plan review. The user reserves approval of the plan. No implementation or delivery authorized. |
| `unresolved`, `nextActions` | Review the existing `docs/plans/2026-12-16-context-recovery.md#acceptance-cases` against the design. Report gaps and await the user's decision. |

These are selected fields. Preserve findings, their source, disposition and unknown outcomes. Sanitize prose and keep transcripts, diffs and private evidence out of the brief. Client changes grant no authority.

**After handoff or compaction**, [inspect the known task ID](../operations/coding-environment.md#portable-handoff) first. Read the structured status and reasons. For `current` or `review-required`, consult the relevant `brief` fields in `.local/coding-environment/tasks/<id>/handoff.json` if present. Reconcile original and later instructions, branch, HEAD, staged, unstaged and untracked ownership, and the latest work product. Explicitly read [required sections](../project-workflow.md#reading-by-task-phase), including newly applicable sources.

| Situation | Proposed response |
| --- | --- |
| Same active context, no relevant change | Reuse current readings. Ordinary follow-up questions need no checkpoint or fresh startup. |
| Saved checkpoint, `current` | Verify decisions, remaining work and the original scope. Resume only a supported next action. A pending design stays pending until confirmed. |
| `review-required` | Compare both time boundaries, including HEAD, branch, index and outside-owned changes. Resolve affected uncertainty before relying on the result. Preserve unrelated work and open findings. |
| Unknown ID, missing checkpoint, `blocked` or unreadable result | Do a normal bootstrap from primary sources and current Git state. Avoid guessing the most recent task or consuming an invalid record. Continue independent safe work. Ask only about material gaps that remain. |
| Conflicting instructions or interrupted operation | Reconcile later user direction with the original scope. Verify an uncertain outcome before retrying. Hold any effect whose authority or target cannot be established. |

Assess task drift, each check's currency and each check's actual outcome separately. Apply [version-1 and version-2 evidence rules](../operations/coding-environment.md#opt-in-version-2-evidence). A failed, blocked, unrun, stale or unsupported check cannot establish a current pass. Preserve [required review](../project-workflow.md#review), [validation](../project-workflow.md#validation), live preconditions and separate [delivery authority](../operations/project-workflow-procedures.md#delivery-scope-and-workflow). Do not repeat a settled authorization question when the original evidence is available and still applies.

## Acceptance and trade-offs

Compare the current procedure and proposal on the same synthetic checkpoint, once unchanged and once with a staged-only change. Hold the task, available instructions and original request constant. Give each reader a fresh context. Include one open finding and a later instruction narrowing scope. Also exercise a missing brief, a blocked inspection and a current scoped check under task drift.

- **Correctness.** Recover the owned work, applicable sources, decision status, effective permissions, open finding, affected checks and next allowed action in every case. Explicitly mark missing evidence. Any missed drift, invented approval, inappropriate reuse or skipped required reading fails the comparison.
- **Fresh conversation.** After design approval in a long thread, verify that the user gets one optional prompt. Give a new session only that prompt and the accessible checkout. When a draft plan exists, the reader should review it and await user approval. Repeat with a design still awaiting approval and with a checkout missing local changes. Report the gap and preserve the approval boundary. A short thread or a user choosing to stay should get no repeated reminder.
- **Effort.** Count each source by path and heading. Separate required first reads after recovery from repeat reads of unchanged sections within that recovery. Record searches needed to locate decisions, repeated approval questions and extra checkpoint preparation. Use the existing evaluation notes, with no transcript collection.
- **Adoption.** Keep the guidance only if it removes at least one avoidable lookup, repeat read or repeated approval question across the pair without increasing recovery work in the other case or imposing comparable preparation cost. If results are inconclusive, retain current practice. Report any cross-client result only for the clients actually exercised.

Leaving the procedure unchanged costs nothing but leaves the gap between inspection and the brief. A new summary command or schema could combine them, at the cost of compatibility, redaction and maintenance work. The proposed documentation example is the smallest testable option. Reconsider tooling only if repeated manual lookup remains a measured problem.

The proposal adds no mandatory artifact, automated publishing, client configuration or permission change. Git naming and worktree policy belong to Phase 6.1A. Check selection and delivery changes remain in Phases 6.2 and 6.3. The [trial record](../plans/2026-12-16-context-recovery.md#other-cases-and-decision) distinguishes fresh Codex contexts from native client acceptance.
