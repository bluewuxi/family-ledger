# Rules Cleanup: Adopted Policy Decisions

Originally approved by the user on 2026-10-27. All seven decisions below are maintained through [AGENTS.md](../../AGENTS.md) and [Project Workflow](../project-workflow.md), including their current checkout-preservation and TEST-first delivery clarification. This record supersedes the former pending proposals. Business contracts, TEST-first delivery, deployment mechanisms, and login/viewport requirements remain in place. Superpowers was not enabled during this preparation stage; [subsequent authorized adoption](#subsequent-authorized-adoption-2026-10-27) records its later activation and current operating guidance.

| Topic | Adopted decision |
| --- | --- |
| Delivery trigger | Development permits one local task branch; implementation/finish/complete stops at changes, validation and summary. Commit-only stops locally on that branch; push includes necessary commit preparation for its target. Documentation-only push tasks stop at remote-ref confirmation unless tracking/qualification was requested; other pushes track applicable configured checks. Only authorized test delivery includes TEST integration/publication. Existing authorization persists within scope; deploying a committed version excludes uncommitted edits. |
| Deployment authorization | A test push includes configured automatic TEST deployment; a task-branch push grants no TEST integration or publication. Migration application, data repair, independent infrastructure/configuration changes, enabling automation, and manual deployment/bootstrap/recovery require separate explicit authorization. Diagnose disabled/failed/blocked automation without bypassing gates or substituting manual deployment. Production remains operator-run. |
| Issue references | Use `Refs #<issue-number>` for project delivery commits. Close explicitly after verification; do not use automatic closing keywords. |
| Documentation-only delivery | The bounded task endpoint does not require background CI/CD monitoring or authorize automatic issue closure/main promotion. Report unobserved outcomes as unverified. Later qualification/closure still needs its applicable local/CI/publication evidence; a documentation skip requires actual publisher/run proof. The isolated publisher has not implemented the legacy skip. See the owning workflow for exact scope and exclusions. |
| Completion checks | Code changes retain typecheck/build and affected focused verification. Documentation/instruction-only changes use meaning, consistency, link, diff, and applicable skill checks; no typecheck/build unless executable behavior/build inputs change. Read-only analysis uses evidence review. Mixed changes require all applicable checks. |
| Authenticated frontend acceptance | Report implementation, deployment, and visual acceptance separately. User-deferred visual acceptance remains outstanding but does not block reporting implementation/deployment completion or deployment-verified issue closure. Never claim unperformed acceptance passed. Retain all five viewports and user agreement/login/readiness requirements. |
| Task branches | Development requests authorize one local `codex/<topic>` branch from a confirmed `test` baseline in the selected checkout; reuse only the same task's branch and preserve existing work. Commit, task push, TEST integration and main promotion retain their separate scope. Direct maintenance-branch edits need an explicit bounded exception. Worktrees and unrelated switches need explicit authorization. |

## Maintained sources

- AGENTS.md holds project constraints and essential policy boundaries.
- `docs/project-workflow.md` holds implementation, verification, migration tools, delivery scope, and completion reporting.
- The repository `ledger-workflow` skill routes to these tracked sources rather than duplicating their procedures. Project workflow entry does not depend on user-profile skills or a machine-specific fallback checkout.
- `docs/test-auto-deployment.md` remains the authority for deployment mechanics, locks, independent verification, and operator registration. No CI, deployment script, or infrastructure changes are made by this policy update.

## Documentation and SuperPowers preparation (2026-10-27)

Subsequent user-approved preparation establishes the lightweight [documentation structure](../README.md) and [SuperPowers compatibility rules](../project-workflow.md#superpowers-compatibility). Formal plans are version-controlled, small contract-restoring hotfixes do not require retrospective plans, and the root README's bilingual opening description is the sole documentation-prose language exception. Maintained contracts, plans, operations, decisions, and historical release evidence have separate locations and responsibilities.

The compatibility rules resolve workspace defaults, planning/approval scope, commit authorization, review of uncommitted changes, verification, delegated authority, and delivery ownership. The local workflow skill's decision-document reference is updated to this location. Browser acceptance retains real user login; the existing local bypass mechanism is not an acceptance path. These decisions do not install or enable SuperPowers. Actual distribution/version verification and helper-script checks remain part of a separately authorized activation.

## Subsequent authorized adoption (2026-10-27)

The user subsequently authorized installation, activation, and an isolated pilot, with no commit or push. Superpowers 7.0.1 is installed and available in the Codex desktop workflow. The [adoption record](../plans/2026-10-27-superpowers-adoption.md) and [operating guidance](../operations/superpowers.md) record evidence and coverage limits. Earlier disabled-state statements above describe the preparation stage and are preserved as history.
