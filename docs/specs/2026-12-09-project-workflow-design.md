# Project Workflow Selection Design

**Status:** Approved. Local documentation implementation; validation and independent boundary review are recorded in the [#151 plan](../plans/2026-12-08-selective-superpowers-workflow.md).
**Created:** 2026-12-09 (Pacific/Auckland).
**Scope:** Maintained design for project settings, workflow and skill selection. This is a human/agent routing model, not an automatic classifier or a new client configuration.

## Ownership and maintenance

[Project Workflow](../project-workflow.md) owns execution, risk, review and authorization. [Root rules](../../AGENTS.md) own universal constraints, [Local Testing](../local-testing.md#verification-entry-point) owns check effects, and [coding environment operations](../operations/coding-environment.md) owns current client and skill guidance. The existing `ledger-workflow` skill routes to these owners. Eight conditional repository-native methods (`brainstorming`, `writing-plans`, `systematic-debugging`, `writing-specs`, `grill-me`, `verification-before-completion`, `requesting-code-review`, and `sync-specs`) support design, specification authoring, planning, debugging, closeout sync, verification and review; they add no approval or delivery gate and form no automatic skill chain or agent dispatch. Navigate maintained product behavior through [docs/specs/README.md](README.md).

Maintain this flowchart in the same change as any routing, review-trigger or completion-boundary amendment. Reconcile it against the owners during semantic review; do not duplicate the diagram in entry points. Historical plans/receipts retain their dated evidence. This design neither expands authorization nor overrides a protected contract.

For substantive work every client enters through the repository skill and [shared phase routing](../project-workflow.md#reading-by-task-phase). Root keeps critical constraints and the behavior index. Load recovery, branch creation, IAM, delegation and measurement details only as needed. Link directly to the [procedural companion](../operations/project-workflow-procedures.md) for release, migration, setup or runtime work. Retired core fragments may break external links. Repair reported links where feasible. OpenCode keeps only `AGENTS.md` resident.

Apply [benefit and maintenance cost](../project-workflow.md#benefit-and-maintenance-cost) when choosing controls or implementation detail. Establish the full required effect first, drop speculative scope and prefer existing project mechanisms, platform capabilities and installed dependencies where sufficient; financial correctness, access boundaries, data integrity, accessibility and verification override diff size. This assessment fits the existing design/plan/result and adds no approval ceremony or permission to relax a maintained boundary.

## Selection flow

```mermaid
flowchart TD
    A[User goal and authorized scope] --> RQ{Narrow explanation or source-specific read-only question?}
    RQ -->|Yes| RS[Use root rules and affected source; refresh only if needed]
    RS --> T
    RQ -->|No| B{Task entry or recovery?}
    B -->|Yes| C[Use ledger-workflow in the selected checkout. Reconcile scope, authority and workspace]
    C --> RC{Continuing earlier work?}
    RC -->|Yes| READ[Inspect any handoff, reload required sources and verify evidence currency]
    READ --> START
    RC -->|No| START[Read phase routing and selection, root-to-target instructions and affected contracts]
    B -->|No| D[Reuse current context and valid evidence]
    START --> D
    D --> E{Explanation, advice or status only?}
    E -->|Yes| F[Answer from valid evidence; refresh only if needed]
    E -->|No| G[Check inputs and select risk by effects, contracts and reversibility]
    G --> CP{Finalized solution, design or plan approved, or commit authorized?}
    CP -->|Yes| IS[Verify issue and branch independently. Reuse matches or create missing issue unless opted out]
    IS --> BR{Verified same-task branch available?}
    CP -->|No| W{Repository edits needed?}
    W -->|Yes| BR
    BR -->|Yes| KEEP[Keep name, base and existing work]
    BR -->|No| BASE[Resolve conflicts. Preview task/topic and source SHA. Default main or explicit alternative]
    BASE --> SAFE{Base choice and safe checkout established?}
    SAFE -->|No| HOLD[Continue safe preparation. Resolve the branch choice before editing or committing]
    HOLD --> O
    SAFE -->|Yes| NEW[Create one local task branch at verified revision]
    KEEP --> X{Repository edits requested?}
    NEW --> X
    X -->|No| H
    X -->|Yes| CX[Optional context lookup for spending import sources]
    CX --> H[Load newly applicable sections and choose sufficient methods and safeguards]
    W -->|No| H
    H --> MODE{Authorized work?}
    MODE -->|Read-only| RO[Inspect scoped evidence. Meet explicit or contractual independence requirements]
    RO --> FIND[Report findings or blocked review without mutation]
    FIND --> T
    MODE -->|Design or plan only| PLAN[Complete requested artifact and tracking within limits]
    PLAN --> I
    MODE -->|Defect correction| DIAG[Diagnose cause, contract and effects]
    DIAG --> FIX{Bounded restoration meets hotfix admission and authorization?}
    FIX -->|Yes| HOT[Smallest patch. Keep triage through close-out evidence in notes or report]
    FIX -->|No| ESC[Resolve material decisions and plan before further implementation]
    ESC --> AUTH{Implementation authorized and prerequisites met?}
    AUTH -->|No| O
    AUTH -->|Yes| WORK[Follow operator safeguards and dependencies. Check affected consumers]
    HOT --> I
    MODE -->|Implementation or operation| AUTH
    WORK --> SYNC{Maintained contract changed or sync-specs requested?}
    SYNC -->|Yes| SS[Sync affected owners and retain history before final checks]
    SYNC -->|No| I
    SS --> I[Applicable verification and author review across the task including local changes]
    MODE -->|Delivery only| I
    I --> J{L2/L3, explicit request or contract requires independent review?}
    J -->|Yes| K[Independent whole-scope review within delegation authority]
    K --> L{Material issue or missing authority/capability?}
    L -->|Yes| M[Resolve affected scope or report remaining boundary]
    M -->|Resolved within authority| H
    M -->|Unresolved| O
    L -->|No| N{Authorized delivery requested?}
    J -->|No| L
    N -->|No| O[Report implementation, deployment and visual acceptance separately within scope]
    N -->|Yes| READY{Required issue, branch and delivery prerequisites satisfied?}
    READY -->|No| O
    READY -->|Yes| P{Commit-only request?}
    P -->|Yes| Q[Commit locally and stop before push or hosted tracking]
    Q --> T
    P -->|No| Y[Check push target, inherited changes and authorized TEST batch scope]
    Y --> U{"Documentation-only push without tracking,<br/>qualification or issue-closure scope?"}
    U -->|Yes| V[Authorized push; confirm exact remote ref]
    V --> R[Stop with CI and deployment untracked and unverified]
    U -->|No| S[Authorized delivery and configured checks for its branch/scope]
    F --> T[End at requested scope]
    O --> T
    R --> T
    S --> EV[Match applicable runs to target and SHA. Close only authorized and qualified issue scope]
    EV --> Z{Accepted TEST scope, authorized main promotion and PROD publisher activated?}
    Z -->|Yes| AA[main CI success then isolated PROD code publication]
    Z -->|No| T
    AA --> T
```

The unresolved-boundary path continues only work that is already authorized and safe; missing authority or review capability leaves the affected gate pending. It is not permission to loop, mutate or spawn a reviewer. Simple tasks need no published risk report or formal plan.

## Conditional capabilities and safeguards

| Trigger | Necessary capability / boundary |
| --- | --- |
| Read-only question within current context | Answer directly; no routine repository scan or validation rerun |
| New/recovered task or advancing phase | Explicitly read the phase-selected sections and affected contracts before their effects; reuse current readings |
| Long task crossing sessions or compaction | Default to the shared [handoff procedure](../operations/project-workflow-procedures.md#handoff) and inspect existing state on resumption |
| [Issue and branch checkpoints](../project-workflow.md#issue-and-branch-checkpoints) | Solution, design or plan approval directly authorizes reusing or creating a missing tracking issue without asking again (unless opted out), while granting no implementation or delivery. An unresolved or client-denied issue gate blocks a required commit while unaffected planning can continue. |
| Repository edits | Keep a verified same-task branch. Preview a new `task/<topic>` from confirmed `main` or an explicit alternative before creation. An early draft alone grants no issue authority. Preserve existing work. Direct `main` or `test` edits require an explicit exception. |
| L0 prose correction or L1 bounded low-risk implementation | Inline work and applicable checks; no automatic plan or independent reviewer |
| Important unanswered design question or meaningful dependencies | Proportional design discussion or short plan; reuse approved decisions |
| Material architecture, security granularity, abstraction or process choice | Compare concrete benefit with lifecycle cost in existing task material; retain required safeguards and authorization |
| Unknown defect | Diagnose before [hotfix admission](../project-workflow.md#admission-and-escalation). Keep procedure evidence without a prescribed format |
| Cross-layer changes | Order by dependencies and check affected consumers and contracts. Retain mandatory migration and release order |
| L2 cross-layer, financial/date semantics or changed safety/review enforcement | Relevant regression evidence and one appropriate whole-scope independent review |
| L3 permission, shared-data or consequential operational effects | Owning procedure, effect-specific authority, independent review, current live preconditions and recovery prerequisites |
| Localized fix | Recheck affected inputs and dependents; broader repetition needs a reason |
| Documentation-only Git delivery | Exact eligibility and endpoint in [delivery scope](../operations/project-workflow-procedures.md#documentation-only-delivery-endpoint); no automatic issue closure or main promotion |
| Commit, task push or TEST delivery | Commit locally on the task branch; pushing it grants no TEST integration/publication. Explicit TEST delivery includes selected-scope integration and applicable release checks; main promotion remains separate. An authorized tracked or qualified delivery request includes appending one factual delivery-status comment to the existing tracking issue unless opted out, while existing-issue edits, reopening and closure remain separately authorized |

Author checks apply throughout. Pure Markdown does not imply L0. Final code checks, financial/auth/date correctness, real-login/UI requirements, data protection, locks and unknown-outcome reconciliation remain intact. Skill invocation never grants commit, push, operation or delegation authority. Fixing ordinary review wording/receipts needs focused author readback; substantive changes to reviewed effects need applicable independent follow-up.

Follow [task-branch policy](../project-workflow.md#task-branches) for the base choice and any early draft. Worktrees and unrelated switches need explicit authority. Unknown base/ownership blocks unsafe transfer; never automatically stash, reset or discard. Task commits are development history, not release integration into test. Changing the current branch does not invalidate unchanged semantic review by itself; current workspace/handoff fingerprints and branch-specific delivery checks must still be reconciled.

## Acceptance and limits

Review this design alongside the actual root/workflow/entry-point diffs, check links and Mermaid paths, and run the reviewed documentation check plus `git diff --check`. Validate changed skills with their validator and applicable reviewed fixtures. No executable change is required; native isolation reruns and application builds do not establish this prose policy's correctness.

Documentation-only task completion is separate from the [CI/CD skip policy](../test-auto-deployment.md#release-contract). Release qualification requires successful CI and the expected publisher skip for the exact commit plus applicable local checks/review. Narrative-only changes may use lightweight CI; instruction/skill/client changes retain full CI while skipping deployment. Omitted code checks and deployment are never reported as passed. Unobserved outcomes stay unverified, known failures must be disclosed, and later release qualification/main promotion retain their evidence gates. No measured time/token savings or expanded M3/client acceptance is claimed.
