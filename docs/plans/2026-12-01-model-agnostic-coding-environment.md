# Model-Agnostic Coding Environment Implementation Plan

**Status:** Implemented for Phases 1–3 and delivered under issue #143; Phase 4 completed on 2026-12-02 within the documented Codex desktop/OpenCode native API/model scope. Hotfix and acceptance delivery authorized under issue #144.
**Created:** 2026-12-01 (Pacific/Auckland).
**Goal:** Preserve project knowledge, workflow, verification and task continuity across Codex and OpenCode without placing personal provider/model configuration in the repository.
**Design:** [Final design](../specs/2026-12-01-model-agnostic-coding-environment-design.md).
**Operating contract:** [Coding environment operations](../operations/coding-environment.md).
**Evidence:** [Final implementation and validation record](../releases/2026-12-01-coding-environment.md).
**Governing sources:** [Root instructions](../../AGENTS.md), [Project Workflow](../project-workflow.md), [script instructions](../../scripts/AGENTS.md), [local verification](../local-testing.md#verification-entry-point) and [documentation map](../README.md).

## Final scope and constraints

The repository owns shared instructions, the portable workflow skill, project permissions, generic client diagnostics, task handoffs and deterministic verification. Local clients own provider connections, subscriptions, credentials, endpoints, routing profiles, model catalogs/defaults/variants, model options and provider bridges. Runtime identity in handoffs is observational data rather than model configuration.

Work stays in the existing test checkout and preserves prior staged/unstaged/untracked ownership. Project authorization, real-data boundaries, explicit root-to-target reading, uncommitted review and separate completion categories remain authoritative. Existing global client configuration, Codex installation and curated Superpowers workflow remain intact.

The implementation adds no application feature, financial/auth/schema change, infrastructure change, model gateway or background service. It does not read personal connection settings or grant delivery/operator authority. This plan authorizes no installation/activation, account login, model request, project commit/push or deployment. Phase 4 needs separate authorization.

## Files and responsibilities

| Area | Files | Responsibility |
| --- | --- | --- |
| Shared entry | AGENTS.md, docs/project-workflow.md, .agents/skills/ledger-workflow/SKILL.md | Explicit bootstrap and maintained-contract routing |
| Native project integration | .opencode/opencode.jsonc, .opencode/commands/ledger-start.md, ledger-verify.md, ledger-handoff.md | Project instructions/permissions and pinned workflow integration; thin commands |
| Generic diagnostics | scripts/coding-environment/arguments.ts, cli.ts, doctor.ts, tools.ts | Strict command parsing, local project prerequisites and safe native version discovery |
| Portable task state | scripts/coding-environment/paths.ts, workspace.ts, handoff.ts | Safe paths, workspace identity, immutable baseline, atomic checkpoint and drift inspection |
| Offline verification | scripts/verify-coding-environment.ts, package.json, tsconfig.verification.json | Synthetic configuration/client/task fixtures and strict tooling types |
| Audited integration | scripts/verification/registry-data.json, selection.ts, docs-policy.json, .github/actions/validate/action.yml | Reviewed effects, conservative selection, document coverage and dedicated CI check |
| Documentation | Current design, runbook, local-testing guidance, Superpowers guidance, documentation map and execution record | Consistent boundaries, repeatable operations and actual evidence |

## Phase 1: Shared workflow and discovery — complete

- [x] Record starting branch/HEAD and existing work ownership.
- [x] Establish the shared bootstrap with all seven workflow invariants and preserve the Superpowers compatibility anchor.
- [x] Add one portable ledger-workflow routing skill, distinct from the existing global loader, without client tool APIs or model choices.
- [x] Require explicit root-to-target instructions and behavior/dependency contracts; retain existing Codex coverage and its CLI discovery limitation accurately.
- [x] Validate skill metadata and document the repository/client ownership boundary.

Exit gate: maintained sources own the rules, both clients can reference the shared entry point, and file presence is not mistaken for fresh native discovery acceptance.

## Phase 2: Project configuration and generic diagnostics — complete

- [x] Keep one auto-loaded OpenCode V2 project config with instruction references, ordered permissions and an immutable shared workflow plugin pin.
- [x] Add three thin commands without shell interpolation, model selection or new authorization.
- [x] Preserve explicit shell, external-directory, sensitive-file and policy-edit handling; reject personal provider/model overrides in project configuration.
- [x] Implement doctor --client codex|opencode with strict options and version-1 output. Codex remains independent of another client's readiness.
- [x] Restrict diagnostics to project guidance/configuration and safe executable discovery; use fixed arguments, filtered environments and sanitized output, with no personal setting/credential access.
- [x] Verify missing/invalid prerequisites, competing configuration, duplicate skills, unsafe rules, invalid options, process failures, Windows shims and paths with spaces using offline fixtures.

Exit gate: project prerequisites are checked locally without requiring a provider catalog or connection settings. Native runtime loading and connection correctness remain not checked. Versions and source provenance are owned by the runbook.

## Phase 3: Portable handoffs and offline verification — complete

- [x] Implement version-1 task start/save/inspect under ignored .local/coding-environment/tasks storage, preserving immutable scope and baseline.
- [x] Fingerprint HEAD/branch, separate index/worktree content, relevant untracked files, linked contracts/instructions and changed non-private sources outside ownership.
- [x] Reject missing baseline contracts/guidance, unsafe paths, symlink/junction escapes, unknown schemas, scope changes and secret-shaped notes; keep private file bodies excluded.
- [x] Atomically checkpoint curated briefs, constrain brief/evidence references, identify changed paths/ownership and stale checks, and preserve the original index/worktree.
- [x] Exercise temporary-Git drift, baseline collision, branch/HEAD, contract/instruction changes, outside-owned sources, interrupted temporary writes, malformed records and path safety regressions.
- [x] Register the dedicated local-fixture check, review effects/fingerprints, add strict type coverage and select it for project tooling/skill/configuration changes, including Markdown entry points.
- [x] Add the dedicated CI invocation while preserving the fixed 15-check core, existing pins/versions and cloud/model-credential separation.
- [x] Pass applicable checks and scoped independent review; record actual results without claiming native runtime, hosted CI, deployment or visual acceptance.

Exit gate: the final repository implementation is validated and reviewed offline. A stable HEAD alone cannot establish fresh verification. Task notes and runtime identity never grant permissions or control model selection.

## Phase 4: Native project acceptance — complete within recorded scope

The user authorized resuming Phase 4, including installation if absent, on 2026-12-02. [Native acceptance evidence](../releases/2026-12-02-opencode-native-acceptance.md) records the completed subset and hotfix. Personal connection/model setup and model requests retain their separate boundaries.

- [x] Record exact selected client/workflow versions and separately authorize any installation or activation.
- [x] Check project configuration loading, shared-skill discovery and explicit root-to-target instruction behavior in fresh client sessions.
- [x] Exercise project allow/ask/deny controls with harmless scratch sentinels and confirm the maintained authorization rules through actual model tools and native API replies.
- [x] Verify Codex desktop/OpenCode handoff in both directions and continuation after native manual compaction using a disposable repository without ledger data or application credentials.
- [x] Record observed native outcomes and limitations separately from offline readiness, including untested terminal UI prompts, OpenAI-specific requests and unchanged Codex CLI discovery coverage.

Personal provider/model setup remains outside the repository deliverable and is not a CI prerequisite. Do not modify global settings or make model requests without their own explicit authorization. A provider change requires no repository edit.

## Validation and completion

Implementation validation uses lint/typecheck/build, the reviewed coding-environment fixture, tooling/documentation checks, fixed core, semantic/link review and whitespace checks. Review covers the actual working/index diffs and relevant new files against the recorded baseline. Preserve private logs and decisions until their final outcomes are recorded durably.

[Execution evidence](../releases/2026-12-01-coding-environment.md#verification-and-review) records the completed code checks and independent review. This final documentation consolidation changes prose and links only; it uses documentation/semantic/diff checks without rerunning the code suite. No changed skill or executable/build input is part of the consolidation.

Phases 1–3 were delivered through CI/TEST under issue #143. Phase 4 passed within the evidence record's bounded native API/model scope. Product visual acceptance is not applicable. The user subsequently authorized committing/pushing the hotfix and acceptance records, with CI/automatic TEST monitoring, under issue #144; final delivery evidence belongs to that issue.

