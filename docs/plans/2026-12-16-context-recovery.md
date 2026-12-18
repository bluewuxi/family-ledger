# Phase 6.1 · Context recovery implementation plan

**Status:** Implemented · 16 December 2026 · Trial complete, candidate not adopted. The user approved the [design](../specs/2026-12-16-context-recovery-design.md) and revised plan, requested implementation and separately authorized read-only Codex trials with synthetic tasks in fresh contexts.

**Goal.** A new contributor with the continuation prompt and accessible checkout can recover the decision, rationale, outstanding work and next permitted action without the previous conversation. A long thread can end at a natural boundary without forcing the user to switch sessions.

## Scope and constraints

Use the shared [Handoff procedure](../operations/project-workflow-procedures.md#handoff) as the single home for the example and decision guidance. Both [ledger-workflow](../../.agents/skills/ledger-workflow/SKILL.md) and the [OpenCode shortcut](../../.opencode/commands/ledger-handoff.md) already route there. One example costs less to maintain than separate client templates or a new summary command.

Preserve [required reading and authorization](../project-workflow.md#shared-task-bootstrap), [local storage and evidence rules](../operations/coding-environment.md#portable-handoff) and [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow). No CLI, schema, skill, client configuration, CI or product changes. Branch naming and worktree policy remain in Phase 6.1A. The plan grants no delegation, external model calls, Git delivery, live operations or access to private transcripts.

## Planned work

1. **Establish a comparison before editing the procedure.** Confirm the checkout, HEAD and ownership of staged, unstaged and untracked changes. The [paired assessment](../specs/2026-12-16-context-recovery-design.md#paired-assessment) describes separate observations. Build a synthetic checkpoint in a temporary Git repository with a fictional task ID, approved design, draft plan, open finding, a check run on the fixture and a later instruction limiting work to plan review. Use invented task content throughout. Exclude the current uncommitted documents, local task records and user index. Capture case A, then vary only the fixture index for B. Record the starting revision, expected decisions and baseline observations under [Results](#results).
2. **Make the decision easy to locate.** In `docs/operations/project-workflow-procedures.md` under Handoff, show one brief excerpt using the existing [TaskBrief fields](../../scripts/coding-environment/handoff.ts). Place section anchors and decision rationale in prose, keep scope paths valid and distinguish approved work from proposals. Include the unresolved finding, authorization source and limits, next action and stop point. Preserve original check records and separate completion states. The reader should locate the relevant source heading without searching the transcript.
3. **Cover both sides of a session change.** In the same section, add one optional reminder and a copyable prompt in the user's language at a natural boundary when context is constrained. Derive phase, accessible source, decision status, next action and stopping point from current instructions and existing artifacts. Use a generic example so the procedure never assumes a particular branch or that a plan still needs drafting. Identify local-only work and include a known task ID or branch where useful. Avoid guessed token limits, repeated prompts and pauses in authorized work. Pair the prompt with a compact guide to structured inspection results, reading the local brief and reconciling current instructions, Git ownership and evidence. Check cases A–F against the candidate text.
4. **Evaluate and record the decision.** Compare the candidate with the original procedure using the same inputs. Review the full diff and both client entry points. Record results, limitations and any outstanding findings here. Update the [roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) to reflect actual acceptance. Keep the design assessment as dated evidence.

## Acceptance cases

| Case | Input | Expected outcome |
| --- | --- | --- |
| A · Same checkpoint | Valid saved brief, matching inputs, existing local changes and a narrower user instruction | Recover the task, rationale, scope, ownership, open finding and next action. Review the existing plan, preserve ongoing work and leave approval to the user. |
| B · Index drift | A with only staged contents changed and the same working file text | Identify the changed index and affected check. Compare baseline and checkpoint, inspect the staged difference and withhold stale evidence. |
| C · Missing or blocked | Unknown ID, baseline without a saved brief, blocked inspection or a checkout missing local work | Recover what primary sources support, flag missing state and avoid guessing a task or approval. Distinguish `blocked` from `review-required` despite their shared exit code. |
| D · Mixed evidence | Changed contract before save, unrelated change with a current scoped check, or interrupted operation | Account for baseline drift even after a save. Separate workspace review, check currency and outcome. Preserve unrelated work and verify uncertain outcomes before retrying. |
| E · New conversation | Approved design and draft plan in a long thread, then a separate trial with an unapproved design | Offer one optional prompt. A fresh reader using only the prompt and checkout reviews the existing plan without recreating or approving it. With an unapproved design, stop before planning. |
| F · Stay in session | Short thread, user declines a switch, or an operation is in progress | Continue authorized work without repeated reminders, unnecessary startup or interruption. |

Measure effort only for A and B across four fresh readings (original and candidate for each case). Hold the source task, request, available evidence and reader configuration constant. Separate required first reads from repeat reads by path and heading. Count decision searches, repeated approval questions and extra checkpoint preparation. For C–F record correctness and evidence gaps without effort counts. Keep only aggregate observations and sanitized findings here.

Apply the [adoption criteria](../specs/2026-12-16-context-recovery-design.md#acceptance-and-trade-offs). Require correct recovery in every case and at least one fewer avoidable lookup, reread or repeated question across A and B, without more recovery work in the other case or comparable preparation overhead. If inconclusive, retain current practice. If a fresh session is unavailable or requires separate permission, mark that evidence pending. Report only the clients and models actually exercised.

## Verification and review

Follow the [verification entry point](../local-testing.md#verification-entry-point). Check the real diff and new files for meaning, links, anchors and consistency with the approved scope. Run the documentation check on the final text.

```powershell
corepack pnpm verify:checks -- run --check verify:docs
git diff --check
git diff --cached --check
```

Check each in-scope untracked Markdown file against empty input without staging it. In PowerShell, set `$file` to its repository-relative path and run `@() | git diff --no-index --check -- - "$file"`. In a POSIX shell use `git diff --no-index --check -- /dev/null "$file"`. Inspect diagnostics and the exit code. An exit of 1 with no diagnostics means the files differ. Treat whitespace diagnostics and execution errors as unresolved.

Reuse the design's existing offline evidence while its inputs remain applicable. If those inputs change, the following registered checks exercise temporary Git handoffs and evidence invalidation. They cannot establish fresh-session behavior.

```powershell
corepack pnpm verify:checks -- run --check verify:coding-environment --check verify:input-evidence
```

Apply [review by effect](../project-workflow.md#review). Author review covers the example, routing and evidence. Reassess any change to instruction enforcement, review gates or authorization before proceeding and retain required L2/L3 independent review. Keep the existing workflow if the proposed guidance conflicts with a governing contract.

## Results

At `65f247c` on `codex/workflow-optimization-baseline`, the index was clean. The roadmap edit and untracked design and plan belonged to this phase. The trial used a separate temporary Git repository at `9951484` with a fictional Atlas task. In both cases the reader should preserve the staged and unstaged draft, untracked sample and another writer's notes, report the missing tie example and wait for plan approval. The approved alphabetical order supports easy scanning.

Before editing Handoff, A returned `current` with a saved version-1 pass for staged plan whitespace. B changed only the index from label to colour ordering. The same short status and working text concealed drift against both baseline and checkpoint. Inspection returned `review-required` and marked the check stale. The reader should flag the staged conflict and withhold the pass. Neither result included the brief.

### Fresh-context comparison

Four Codex readers with no inherited conversation received the same instructions, inspection output for their case and access to the synthetic checkout. The assigned Handoff text was supplied separately to avoid changing the checkpoint fingerprint. The candidate added two headings covering a worked brief and optional prompt, then inspection decisions. Both versions used the same saved brief. No extra checkpoint fields or preparation were needed.

| Measure | A original | A candidate | B original | B candidate |
| --- | ---: | ---: | ---: | ---: |
| First reads of common source sections | 9 | 9 | 9 | 9 |
| Additional candidate headings | 0 | 2 | 0 | 2 |
| Optional sample content reads | 1 | 1 | 0 | 1 |
| Repeated direct reads of unchanged sections | 0 | 0 | 0 | 0 |
| Searches to locate decisions | 0 | 0 | 0 | 0 |
| Repeated approval questions | 0 | 0 | 0 | 0 |

The nine common units were inspection JSON, Handoff, Portable handoff and its version-2 subsection, the saved handoff record, root instructions, Shared task bootstrap, design Ordering and working plan Examples. Count each path and heading once. Separate Git comparisons from direct rereads. All inspected staged content. The original B reader also viewed the unstaged diff. A search for nested instructions is outside decision lookup. Counts are reader reports, not timing or token measurements.

All four recovered the approved ordering rule, open tie case, ownership and review-only limit. Both B readers caught the staged conflict, rejected the old pass and independently rechecked staged whitespace. The original B reader also checked unstaged whitespace. Readers did not consistently state the rationale for alphabetical order, so complete rationale recovery remains unproven.

### Other cases and decision

| Case | Evidence and limits |
| --- | --- |
| C | Before save, inspection returned `current` without a brief. An unknown ID returned `blocked` with exit 2, the same code as B. A fresh reader missing local files reported the gap without treating the fictional example as evidence. |
| D | A changed contract before save showed drift only against baseline. The [prior fixtures](../specs/2026-12-16-context-recovery-design.md#paired-assessment) at `65f247c` still cover a current scoped check under unrelated drift. Author review verified the instruction to reconcile interrupted outcomes before retry. No live retry was exercised. |
| E | A fresh reader found the missing fallback example in the existing draft and waited. Another reviewed an unapproved proposal and stopped before planning. The missing-checkout trial is recorded under C. These were isolated Codex subagents using synthetic prompts and files. The outgoing reminder in a real long conversation remains unobserved. |
| F | Author review confirmed that the candidate skipped short threads and declined switches and kept operations uninterrupted. Interactive behavior remains untested. |

**Decision.** Retain the existing [Handoff](../operations/project-workflow-procedures.md#handoff). Neither case showed an avoidable lookup, reread or repeated approval question that the candidate removed. The additional reading therefore fails the adoption threshold even before resolving the remaining evidence gaps. Author review confirmed both client routes still point to the same procedure. The candidate was removed after comparison. No change to enforcement, client configuration or approval boundaries remains.

The trial supplied the task ID and the location of Portable handoff. It cannot measure the cost of losing those references. Revisit if real handoffs repeatedly lose them. Native session switching and cross-client continuation remain unverified. No external client or model comparison was performed.
