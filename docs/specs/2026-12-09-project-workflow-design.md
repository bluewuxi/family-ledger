# Project Workflow Selection Design

**Status:** Approved. Local documentation implementation; validation and independent boundary review are recorded in the [#151 plan](../plans/2026-12-08-selective-superpowers-workflow.md).
**Created:** 2026-12-09 (Pacific/Auckland).
**Scope:** Maintained design for project settings, workflow and skill selection. This is a human/agent routing model, not an automatic classifier or a new client configuration.

## Ownership and maintenance

[Project Workflow](../project-workflow.md) owns execution, risk, review and authorization. [Root rules](../../AGENTS.md) own universal constraints, [Local Testing](../local-testing.md#verification-entry-point) owns check effects, and [Superpowers operations](../operations/superpowers.md) owns client/isolation evidence. The existing `ledger-workflow` skill routes to these owners. The project disables upstream Superpowers discovery; capabilities are selected only as needed, without automatic skill chains or agent dispatch.

Maintain this flowchart in the same change as any routing, review-trigger or completion-boundary amendment. Reconcile it against the owners during semantic review; do not duplicate the diagram in entry points. Historical plans/receipts retain their dated evidence. This design neither expands authorization nor overrides a protected contract.

The repository `ledger-workflow` is the portable, versioned entry. It routes directly to tracked project rules and applicable contracts, with no user-profile skill or machine-specific entry stage. Keep all required project workflow guidance inside the selected checkout; user-specific installations and preferences are not project prerequisites.

## Selection flow

```mermaid
flowchart TD
    A[User goal and authorized scope] --> B{Task entry or changed context?}
    B -->|Yes| C[Bootstrap: workspace and applicable contracts]
    B -->|No| D[Reuse current context and valid evidence]
    C --> D
    D --> E{Explanation, advice or status only?}
    E -->|Yes| F[Answer from valid evidence; refresh only if needed]
    E -->|No| G[Confirm relevant input currency and select actual risk]
    G --> W{Repository edits needed?}
    W -->|Yes| X[Use same-task branch or create codex/topic from confirmed test base]
    X --> H[Perform necessary work with conditional capabilities]
    W -->|No| H
    H --> I[Applicable verification and author review]
    I --> J{L2/L3 or specific independent-review requirement?}
    J -->|Yes| K[Independent whole-scope review; delegation needs authority]
    K --> L{Material issue or missing authority/capability?}
    L -->|Yes| M[Resolve affected scope or report remaining boundary]
    M -->|Resolved within authority| H
    M -->|Unresolved| O
    L -->|No| N{Authorized delivery requested?}
    J -->|No| N
    N -->|No| O[Report local result and stop]
    N -->|Yes| P{Commit-only request?}
    P -->|Yes| Q[Commit locally; no push or hosted tracking]
    Q --> T
    P -->|No| Y[Confirm push target and any TEST integration authority]
    Y --> U{"Documentation-only push without tracking,<br/>qualification or issue-closure scope?"}
    U -->|Yes| V[Authorized push; confirm exact remote ref]
    V --> R[Stop; CI/deployment not tracked and unverified]
    U -->|No| S[Authorized delivery and configured checks for its branch/scope]
    F --> T[End at requested scope]
    O --> T
    R --> T
    S --> Z{Authorized main promotion and PROD publisher activated?}
    Z -->|Yes| AA[main CI success then isolated PROD code publication]
    Z -->|No| T
    AA --> T
```

The unresolved-boundary path continues only work that is already authorized and safe; missing authority or review capability leaves the affected gate pending. It is not permission to loop, mutate or spawn a reviewer. Simple tasks need no published risk report or formal plan.

## Conditional capabilities and safeguards

| Trigger | Necessary capability / boundary |
| --- | --- |
| Read-only question within current context | Answer directly; no routine repository scan or validation rerun |
| Repository edits | One local task branch from confirmed test; reuse only the same task's branch, preserve existing work and require an explicit exception for direct main/test edits |
| L0 prose correction or L1 bounded low-risk implementation | Inline work and applicable checks; no automatic plan or independent reviewer |
| Important unanswered design question or meaningful dependencies | Proportional design discussion or short plan; reuse approved decisions |
| Unknown defect | Diagnose before choosing the bounded hotfix path |
| L2 cross-layer, financial/date semantics or changed safety/review enforcement | Relevant regression evidence and one appropriate whole-scope independent review |
| L3 permission, shared-data or consequential operational effects | Owning procedure, effect-specific authority, independent review, current live preconditions and recovery prerequisites |
| Localized fix | Recheck affected inputs and dependents; broader repetition needs a reason |
| Documentation-only Git delivery | Exact eligibility and endpoint in [delivery scope](../project-workflow.md#documentation-only-delivery-endpoint); no automatic issue closure or main promotion |
| Commit, task push or TEST delivery | Commit locally on the task branch; pushing it grants no TEST integration/publication. Explicit TEST delivery includes selected-scope integration and applicable release checks; main promotion remains separate |

Author checks apply throughout. Pure Markdown does not imply L0. Final code checks, financial/auth/date correctness, real-login/UI requirements, data protection, locks and unknown-outcome reconciliation remain intact. Skill invocation never grants commit, push, operation or delegation authority. Fixing ordinary review wording/receipts needs focused author readback; substantive changes to reviewed effects need applicable independent follow-up.

Development requests preauthorize one local task branch under [task-branch policy](../project-workflow.md#task-branches), not an automatic worktree or unrelated switch. Unknown base/ownership blocks unsafe transfer; never automatically stash, reset or discard. Task commits are development history, not release integration into test. Changing the current branch does not invalidate unchanged semantic review by itself; current workspace/handoff fingerprints and branch-specific delivery checks must still be reconciled.

## Acceptance and limits

Review this design alongside the actual root/workflow/entry-point diffs, check links and Mermaid paths, and run the reviewed documentation check plus `git diff --check`. Validate changed skills with their validator and applicable reviewed fixtures. No executable change is required; native isolation reruns and application builds do not establish this prose policy's correctness.

Documentation-only task completion is separate from the [CI/CD skip policy](../test-auto-deployment.md#release-contract). Release qualification requires successful CI and the expected publisher skip for the exact commit plus applicable local checks/review. Narrative-only changes may use lightweight CI; instruction/skill/client changes retain full CI while skipping deployment. Omitted code checks and deployment are never reported as passed. Unobserved outcomes stay unverified, known failures must be disclosed, and later release qualification/main promotion retain their evidence gates. No measured time/token savings or expanded M3/client acceptance is claimed.
