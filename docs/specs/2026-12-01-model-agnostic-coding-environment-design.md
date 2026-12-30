# Model-Agnostic Coding Environment Design

**Status:** Approved final delivery scope; Phases 1–3 delivered. Phase 4 passed bounded Codex desktop/OpenCode native API/model acceptance on 2026-12-02; see the evidence record for limits.
**Created:** 2026-12-01 (Pacific/Auckland).
**Governing contracts:** [Project rules](../../AGENTS.md), [Project Workflow](../project-workflow.md), [local testing](../local-testing.md), [coding environment operations](../operations/coding-environment.md), [documentation map](../README.md).
**Implementation:** [Final plan and acceptance status](../plans/2026-12-01-model-agnostic-coding-environment.md) and [execution evidence](../releases/2026-12-01-coding-environment.md).

## Intent and ownership

Keep Family Ledger development knowledge, rules, verification, review evidence and task handoffs portable across agent clients and selected models. The repository is the shared project core; the local client owns personal connections and model choices.

Repository content owns root/component instructions, maintained contracts, shared skill, reviewed verification commands, project permissions and task handoff semantics. User-level client settings own providers, subscriptions, credentials, endpoints, routing profiles, model catalogs, model/default selection, variants, reasoning/sampling settings, provider bridges and their executable dependencies. The repository neither supplies connection examples nor inspects those personal settings. Changing a model or its routing must not require project changes.

Application services, financial calculations, ledger data/permissions, migrations, infrastructure, deployment and application runtime configuration retain their separate maintained contracts. This boundary concerns developer agent configuration only.

## Shared project core

Use root AGENTS.md and explicit root-to-target instructions plus behavior/dependency contracts. The single ledger-workflow skill routes to these owners and reviewed verification; it does not copy policies, select a model or expose client-specific tool APIs. Project workflow entry has no user-profile skill dependency; client installations remain outside this repository change. Preserve all shared bootstrap invariants, authorization and completion categories.

One OpenCode V2 project configuration provides schema metadata, `instructions: ["AGENTS.md"]`, ordered permissions and an empty plugin list. The compact root retains critical constraints and routes to [phase-selected workflow sections](../project-workflow.md#reading-by-task-phase); the full workflow is not a resident instruction. The constrained validator requires that exact root-only list and rejects extra/missing instruction entries and nonempty/malformed plugin declarations, preserving existing permission protections. Repository-native methods load through ledger-workflow when needed. Shared start/verify/handoff procedures live in the procedural companion; optional OpenCode command adapters are not required and, if present, must remain thin pointers without shell interpolation or authorization. No personal connection/model entries or upstream plugin are required. The client version floor establishes project-tool compatibility rather than a preferred model. [Fresh-session acceptance](../plans/2026-12-13-native-core-skills.md#native-acceptance-observations) covers root-only guidance, conditional methods, physically separated procedures and real-project permission evaluation. It is bounded behavioral evidence, not deterministic control of model reading.

Project permissions allow ordinary code work and retain explicit shell, external-directory, sensitive-file and policy-edit handling. Delivery/operator scope follows the existing workflow; permission patterns are not an OS sandbox. Future native acceptance uses harmless sentinels under its own authorization, never live ledger data or destructive denial probes.

## Generic local diagnostics

The coding:env doctor command defaults to generic and accepts generic, codex or opencode, reporting project prerequisites only. Generic and Codex modes check shared guidance without requiring another client. OpenCode additionally checks the constrained project configuration and compatible native version through injected/local fixed-argument discovery. Provider options, connection environment/credential readers and provider-bridge version checks are absent. Invalid/unknown options fail visibly. Exit 0/2 means local prerequisites ready/blocked; native runtime and personal connections are not checked.

Fixed --version subprocesses are bounded, hidden and shell-free, with a filtered environment and sanitized output. Windows shims are blocked rather than reinterpreted. CI uses synthetic dependencies, never invokes client runtimes and receives no provider or ledger credentials. Configuration checks cover actual repository structure as well as scratch mutations, including competing configs, duplicate skills, missing guidance and unsafe project model overrides.

The existing documentation check maintains all four repository skills and validates their YAML name/description metadata plus body links and anchors using the existing YAML dependency. Skill entry Markdown selects that focused check without application builds; code/configuration changes retain their checks. Metadata checks do not establish native discovery or behavioral acceptance and do not replace applicable review.

## Portable task handoff

Retain the version-1 task start/save/inspect interface and ignored .local/coding-environment/tasks storage described in [operations](../operations/coding-environment.md#portable-handoff). Baselines remain immutable. Scope/contracts and root/component instructions are explicit. Identity includes HEAD/branch, separate index/worktree content, relevant untracked files, contracts/instructions and changed non-private sources outside ownership. Changed private paths conservatively require review without reading bodies.

Checkpoint briefs contain curated decisions, existing-work ownership, next actions, unresolved questions, verification records/fingerprints, evidence references and original authorization source references. Runtime client/provider/model/variant strings describe observed execution only and remain unknown if unobserved; they never configure a connection or select a model. Inspection identifies changed paths, ownership, source kind, baseline/checkpoint drift and stale checks. Root, core workflow and its procedural companion retain automatic instruction fingerprints; local readiness and task initialization require the companion. This preserves relocated-policy coverage without adding resident model context or changing record schemas. Existing baselines are not rewritten; changed instruction sets require review. Scope expansion uses a new task ID; notes cannot grant authority or replay operations.

The [tooling/CI plan](../plans/2026-12-03-agent-tooling-and-ci-performance.md) adds opt-in version-2 briefs/handoffs and actual-run input evidence while retaining version-1 baselines and behavior. Registry-defined inputs, command identity, before/after hashes, relevant index state and Node/platform/architecture determine eligible check currency; client/provider/model labels never do. Unknown/private/unsafe dependencies fall back conservatively, and stale effect guards block execution. Whole-task drift remains review-required even if an eligible check remains current. Evidence is untrusted metadata, not cached execution, authorization or acceptance in another environment. [Operations](../operations/coding-environment.md#opt-in-version-2-evidence) owns the current schema/procedure.

Brief/evidence paths stay inside the resolved task directory. Reject traversal, absolute/UNC escapes, symlinks/junctions, unknown schemas and secret-shaped content. Atomic checkpoints do not stage/restore/edit project files or change the index. Manual sanitization remains necessary for arbitrary prose. Preserve still-applicable explicit user authorization through source reconciliation.

## Acceptance and non-goals

Offline code completion requires lint/typecheck/build, dedicated configuration/doctor/handoff fixtures, reviewed registry/effect coverage, tooling/docs checks, fixed core and scoped review including untracked content. CI's narrow narrative lane follows [local testing](../local-testing.md#verification-entry-point); existing deployment gates remain unchanged. Report implementation, deployment, native runtime acceptance and product visual acceptance separately.

Phase 4 installation, native catalogs, model-backed instruction/permission behavior, Codex desktop/OpenCode handoffs and manual-compaction continuation passed under explicit authorization on 2026-12-02; see [acceptance evidence and coverage limits](../releases/2026-12-02-opencode-native-acceptance.md). Personal provider/model setup remains outside repository scope. No model gateway, provider adapter, automatic role/model routing, region failover, credential normalization, transcript synchronization, app backend or product feature is introduced.
