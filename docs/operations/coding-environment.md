# Coding Environment

This runbook owns repository workflow integration and local task handoffs. [Project Workflow](../project-workflow.md#shared-task-bootstrap) owns execution/authorization; [local testing](../local-testing.md#verification-entry-point) owns reviewed verification. The [current design](../specs/2026-12-01-model-agnostic-coding-environment-design.md) defines the repository/client boundary. The [completed implementation plan](../plans/2026-12-01-model-agnostic-coding-environment.md) records final tasks and acceptance status; [dated evidence](../releases/2026-12-01-coding-environment.md) records actual verification and review.

## Repository and client ownership

| Repository owns | Local agent client owns |
| --- | --- |
| Project instructions, shared workflow and verification | Provider connections, subscription login and credentials |
| Project permissions, safe tool use and instruction references | API endpoints, routing profiles and model catalogs |
| Portable task scope, decisions and verification evidence | Selected/default models, model variants, reasoning and sampling settings |
| Client compatibility for project instructions/configuration | Provider bridges, their executable dependencies and personal plugins |

Keep provider/model configuration in client-managed user settings and native credential storage outside the repository. The repository does not supply provider fragments, inspect credentials, validate model-specific environment variables, or prescribe model IDs/regions/API families. No copy of personal configuration or model setup instructions belongs in project files. This rule does not change the application's separately owned AWS/Supabase configuration and secret contracts.

## Current repository-native skills

Use [ledger-workflow](../../.agents/skills/ledger-workflow/SKILL.md) for project entry. [Brainstorming](../../.agents/skills/brainstorming/SKILL.md), [writing plans](../../.agents/skills/writing-plans/SKILL.md) and [systematic debugging](../../.agents/skills/systematic-debugging/SKILL.md) are conditional methods under [workflow selection](../project-workflow.md#workflow-selection). They require no upstream plugin and add no authorization or review gates.

OpenCode has only AGENTS.md resident, ordered project permissions and an empty plugin list. The project does not assume any globally installed Superpowers plugin and no longer carries a Codex plugin-disable override. Global client configuration and installation state are outside this cleanup.

## Status and provenance

The [December 13 native retest](../plans/2026-12-13-native-core-skills.md#native-acceptance-observations) accepted bounded OpenCode fresh-session routing, conditional native skills, phase reading and real-project permission evaluation. The [Codex CLI check](#codex-cli-discovery) covers a narrower scope. Offline fixtures do not prove native discovery or loading.

The [December 2 native API evidence](../releases/2026-12-02-opencode-native-acceptance.md) preserves the earlier OpenCode installation/configuration, model/tool use, permissions, handoffs and compaction checks. The recorded OpenCode V2 floor was 2.2.3 and tested CLI was 2.4.3. Terminal UI and OpenAI-specific requests were outside that acceptance. [Historical plugin evidence](../releases/superpowers-history.md) preserves desktop isolation and the separate upstream plugin discovery gap.

### Codex CLI discovery

On 2026-12-14, an authorized read-only check used the Issue #155 working tree at `50ce6bb` with the updated entry skill. The terminal CLI 0.111.0 and bundled CLI 0.177.4 each returned all four enabled repository skills from a fresh local app-server `skills/list` request with zero catalog errors.

In a fresh ephemeral `exec` session, 0.177.4 selected `ledger-workflow` for a two-session spending parser task without a supplied skill name or path. The Windows runtime provisioning service was unavailable, so the attempted skill read failed. In a separate session with an explicit skill mention and no tool calls, it returned the new optional lookup command, wording guidance and exact relative handoff link. Version 0.111.0 rejected the configured default model before a turn could run.

These results establish repository skill discovery and bounded explicit loading. Automatic loading through a successful file read remains open. No interactive terminal, upstream plugin, permission or cross-client continuation acceptance was performed. No client settings changed.

## Shared discovery and compatibility

Use the single [repository entry skill](../../.agents/skills/ledger-workflow/SKILL.md) with root instructions, [phase-selected workflow sections](../project-workflow.md#reading-by-task-phase) and applicable component instructions. Reuse current readings; load newly applicable contracts before their effects. Native brainstorming, planning and debugging are conditional methods, not a fixed chain. Clients differ in discovery and tool behavior, so explicitly read the required sections even when native discovery exists. Project entry needs no user-profile files or another skill tree; client configuration/history is not mandatory reading for ordinary ledger tasks. Check fresh-session behavior only during authorized acceptance.

Validate maintained skill metadata and references with `corepack pnpm verify:checks -- run --check verify:docs`. This repository-owned check needs no user-profile validator or Python installation. Pure skill prose uses focused checks plus semantic/applicable independent review; executable and mixed changes retain code checks. Full CI policy remains unchanged.

Use [phase routing](../project-workflow.md#reading-by-task-phase) for startup and link directly to the [owning procedure](project-workflow-procedures.md) for release, migration, client setup or runtime work. All clients follow the same routes. Repair reported obsolete links where feasible.

The [native acceptance record](../plans/2026-12-13-native-core-skills.md#native-acceptance-observations) distinguishes catalog, tool, phase and permission evidence. OpenCode's project-scoped saved `always` approvals can satisfy configured `ask` rules. When native results differ from the configured rules, inspect only the affected project's saved grants via the native API. Revoke only an explicitly scoped conflicting grant, preserving other grants; never change `ask` to blanket `deny` or modify global configuration as a workaround. Use one-time approvals during acceptance. Model requests and actual protected edits require their own authorized scope.

Apply [task-branch policy](../project-workflow.md#task-branches) before source edits. Carry task-owned changes only with a verified selected base and preservation checks; do not silently stash/reset or switch unrelated work. Branch changes require accurate handoff identity/fingerprint reconciliation, not repeated independent review of unchanged content. Task-branch push, TEST integration and main promotion are separate scopes.

| Shared requirement | Maintained owner |
| --- | --- |
| Workspace/delivery | Workflow workspace and delivery scope |
| Uncommitted review | [Workflow review](../project-workflow.md#review) |
| Documents/approval | Workflow documentation maintenance and selection |
| Workflow selection and hotfixes | [Workflow selection](../project-workflow.md#workflow-selection) and [hotfix procedure](../project-workflow.md#hotfix-workflow) |
| Verification | Workflow validation and local testing |
| Agents/rulings | Workflow review and client/skill compatibility |
| Completion | Workflow completion reporting |

## Project configuration and permissions

No Codex project plugin configuration is required. [OpenCode project configuration](../../.opencode/opencode.jsonc) lists only `AGENTS.md` as a resident instruction, retains all ordered permissions and has an empty plugin list. Root rules require phase-based workflow/contract reading; this is not a waiver of workflow enforcement. Offline fixtures reject missing/extra resident instructions. The [2026-12-13 native retest](../plans/2026-12-13-native-core-skills.md#native-acceptance-observations) records bounded fresh-session routing and real-project permission results; it does not guarantee all future model behavior. Project configuration contains no provider/model/credential choices. Thin commands route to maintained sections without new authority; personal connection changes need no repository edit.

Repository-owned client configuration follows [TEST-first delivery](project-workflow-procedures.md#delivery-scope-and-workflow) just like other tracked changes. Native desktop acceptance establishes only the tested checkout/context; it is neither TEST pipeline evidence nor permission for a main-first commit. Preserve unrelated work and recheck applicable context/input changes during an authorized handoff.

Ordered native permissions permit routine project reads/edits and ask for shell commands, subagents, external directories, sensitive files and policy edits. No broad shell allow prefix is supplied. Patterns and environment filtering are defense in depth, not an OS sandbox. Saved client approvals do not grant task authorization. Later valid delivery/operator authorization follows its owning contracts. Exercise permission behavior with harmless scratch sentinels only during authorized native acceptance.

### Detached HEAD edit guard

The [Phase 6.5B implementation](../plans/2026-12-21-detached-head-write-guard.md#phase-closeout) is **complete and inactive**. Native enforcement acceptance is pending. Continue [branch and ownership checks](../project-workflow.md#task-branches) before edits. The [Codex example](../../.codex/hooks.example.json) is a template. The [OpenCode adapter](../../scripts/coding-environment/opencode-write-guard.ts) sits outside discovery. Keep `.codex/hooks.json` and the `.opencode/plugins` directory absent from this checkout. Keep `plugins: []` in the OpenCode configuration. The validator checks this layout and ordered OpenCode edit prompts already cover the executable sources and registration helper.

#### Isolated readiness

Revisit the affected client on a [roadmap trigger](../roadmaps/ai-native-workflow-optimization.md#when-to-revisit-phase-65b). Under separate test authority, use a disposable repository and isolated client home with the reviewed [registration definitions](../../scripts/coding-environment/guard-registration.ts). Recheck affected evidence after changes to the client, source, path or configuration. A successful doctor result or plugin listing alone cannot establish interception.

| Tested client | What to verify before native acceptance |
| --- | --- |
| Codex Desktop bundled `0.179.0-alpha.5.1` | Bind the command to the reviewed absolute entry URL with `registration(root)`. Regenerate after relocation. The encoded URL is public and protects quoting. Use the event directory for Git state. Verify project trust and separate trust for exactly one enabled synchronous `PreToolUse` command matching `^apply_patch$`. Review changed definitions and executable sources even when the reported hash stays unchanged. Standalone CLI `0.111.0` is unsupported. |
| OpenCode `2.4.3` | Wait for discovery at the intended location. Confirm a single active local server plugin named `family-ledger-git-write-guard` from the expected file. Check the revised adapter and imports against reviewed fingerprints. Treat a failed catalog request as inconclusive. |

#### Activation and recovery

1. Keep the client inactive until [native acceptance](../plans/2026-12-21-detached-head-write-guard.md#native-evidence-by-client) passes in isolation for every intended tool on that client. Require ordered evidence of rejection before any mutation, successful attached and reattached controls, unchanged allow, ask and deny behavior, and separate Git and handler failure checks. Verify Codex `onFailure: block` or OpenCode registration failure and callback error propagation as applicable. Stop on missing evidence, a detached mutation or an unnecessary block.
2. Obtain explicit activation authority for that client, checkout, registration and required trust changes. Preserve the prior registration and trust state for scoped recovery. Review the validator and fixture changes together so the other client can stay inactive. Retain policy prompts, independent review and applicable checks. Delivery requires separate authority.
3. After authorized activation, recheck the target version, discovery, trust and permissions. A missing, disabled, untrusted or failed integration leaves that path unprotected. If readiness or enforcement fails, stop the affected session, disable the affected integration and restore only its prior registration and trust state within authority. Recheck discovery and permissions before resuming. Preserve unrelated settings and user work.

On a guard rejection, keep reads available and check attachment or Git availability under [task branches](../project-workflow.md#task-branches). Never retry automatically or change writers to bypass a rejection. The guard cannot prevent a checkout switch after the probe and does not cover Shell, MCP, external editors or cross-checkout writes.

## Local diagnostics

Run `corepack pnpm coding:env -- doctor --client codex --json` or select `--client opencode`. Both require the [shared procedures](project-workflow-procedures.md#task-shortcuts). OpenCode additionally checks project configuration, permissions and a compatible executable. Its three command files are optional pointers. When present, each must reference its shared section and pass safety checks. Exit 0 means local prerequisites are present. Exit 2 means blocked or invalid input. Doctor does not inspect provider settings or test native skill loading.

Version discovery uses fixed local --version argument arrays, no shell, bounded hidden subprocesses and a filtered environment. Unsupported Windows shims are blocked rather than reconstructed as shell text. Diagnostics never capture arbitrary tool output or inspect personal effective configuration, credential stores, model catalogs or connection environment settings. The offline fixture injects synthetic tool discovery and uses temporary Git repositories; it never launches a client runtime.

## Portable handoff

Task artifacts reside only in ignored `.local/coding-environment/tasks/<id>/`. IDs use ASCII letters/digits/hyphens/underscores. Root-relative scope paths accept Windows separators and spaces, but reject traversal, absolute/UNC paths and symlink/junction components. Root, core workflow, procedural companion and applicable component instructions are included in drift fingerprints; hashing does not require loading all their prose into model context. Doctor and task initialization require the procedural companion. Record applicable section scopes in curated handoffs and add behavior/dependency contracts explicitly. The record schema is unchanged; the companion restores coverage of the relocated policy. Older baselines remain immutable and may require review because their instruction sets differ.

```text
corepack pnpm coding:env -- task start --id example --path scripts/coding-environment --contract docs/operations/coding-environment.md
corepack pnpm coding:env -- task save --id example --brief .local/coding-environment/tasks/example/brief.json
corepack pnpm coding:env -- task inspect --id example --json
```

`start` writes immutable version-1 `baseline.json`; `save` validates a curated brief then atomically replaces `handoff.json`; `inspect` only recomputes metadata/hashes and returns the current `workspaceFingerprint`, changed path metadata, ownership, source kind and whether each change is since baseline/checkpoint. Record a check against that fingerprint only when it actually ran on that state. Brief schema is defined by exported `TaskBrief` in [handoff.ts](../../scripts/coding-environment/handoff.ts). Scope must equal the baseline scope. To expand it, start a new ID and link the prior record in decisions; checks do not transfer automatically. Brief/evidence paths must resolve inside that task directory. Unknown schemas and malformed fields fail visibly.

Workspace identity includes HEAD/branch, separate index/worktree hashes, untracked content, scoped tracked files, linked contracts/instructions and changed non-private files outside ownership. Drift requires review and invalidates version-1 checks tied to other fingerprints. A contract changed before the first save still differs from the immutable baseline. Ownership remains explicit; unrelated work is recorded as metadata, never adopted or reverted. Private paths are excluded from content capture and changes conservatively require review. Notes contain hashes/curated text, never automatic raw diffs or file bodies. Known secret shapes/markers are rejected; manually sanitize arbitrary prose because detection cannot guarantee absence of all private data. Authorization references are evidence to reconcile with original user instructions, never executable grants. Runtime identities stay `unknown` until observed.

Use checkpoints at useful handoff/compaction boundaries rather than after every small edit; keep the immutable baseline and accurate current drift. Version-1 invalidation covers the whole workspace identity: documentation edits, staging and commits can stale earlier checks. Do not clear stale records or relabel evidence against a fingerprint on which it did not run. Source reuse follows [evidence currency](../project-workflow.md#evidence-currency); changing client/model does not transfer stale evidence or require model configuration in the repository.

### Opt-in version-2 evidence

After starting an existing task, run `corepack pnpm verify:checks -- run --check verify:coding-environment --task example --json`. Every requested check still executes. Results add its original `workspaceFingerprint` and task-relative `inputEvidenceRef`. Atomic bounded records in `checks/<uuid>.json` contain command/definition identity, actual outcome, runtime, timestamp and before/after input hashes when capture started. Blocked/unstarted checks have no fabricated execution proof; failed or interrupted-input runs cannot establish current successful evidence. No child output, source bodies, environment values or credentials are stored in these records.

Opt in by adding `version: 2` to the brief and copying the actual result fields plus the exact registered command into its check record. Save uses the same CLI and produces handoff version 2 with the unchanged version-1 baseline. Inspect then adds `checkCurrency` entries (`current`, `stale`, `unsupported`) with reasons. Evidence must match task/check/command/status/original fingerprint; missing, malformed, cross-task, linked, oversized or tampered references fail visibly. Neither save nor inspect promotes old records or rewrites the baseline. Unknown schema versions fail.

Only `verify:tooling-fixtures` and `verify:coding-environment` initially have registry-v2 scoped input definitions. Their broad inventories cover source/import trees, runtime-opened configuration/workflows, all registry effect guards/contracts, root-to-input instructions, package/lock/compiler configuration, directory membership, relevant index identity and Node/platform/architecture. Unknown/private/unsafe/missing inputs force whole-workspace fallback or block capture. HEAD/branch/runtime changes invalidate scoped evidence. Newly applicable instructions and changes during execution invalidate it. Effect-audit currency remains independently mandatory. Other checks, old records and unregistered IDs use whole-workspace currency.

An eligible successful check can remain current after a known unrelated narrative edit while the task remains `review-required`. Inspection never clears full-workspace drift or replaces required reading, whole-scope/independent review, final checks or delivery authority. Evidence is untrusted continuation metadata, not a pass-result cache or hosted/native acceptance. Existing version-1 artifacts remain supported without conversion; older native client acceptance covers only its dated scope.

## Later acceptance and recovery

Phase 4 is accepted only within the native API/model scope recorded above. Native CLI noninteractive run automatically rejects ask permissions; use an interactive client for ordinary work or a bounded native API controller for scripted acceptance, without global auto-approval. Wait for asynchronous plugin/configuration discovery before evaluating catalogs or rules. Local connection setup and model selection belong to the user's client settings, under their own authorization; they are not repository deliverables or CI prerequisites. Handoff runtime client/provider/model/variant values are optional observations recorded as unknown until observed, not executable choices or permission grants.

If a future client integration must be disabled, stop that session and remove only the task-added local integration settings using the private backup. Preserve user work, Codex, subscriptions and unrelated plugins; do not apply an upstream cleanup recipe to user configuration blindly. A repository rollback preserves unrelated edits and requires no application/database rollback. Tooling changes still follow normal CI/automatic TEST classification for a later authorized push; product visual acceptance is not applicable while UI behavior is unchanged.
