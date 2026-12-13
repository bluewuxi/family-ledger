# Development Skills and Superpowers History

## Current repository-native skills

Use [ledger-workflow](../../.agents/skills/ledger-workflow/SKILL.md) for project entry. The repository maintains [brainstorming](../../.agents/skills/brainstorming/SKILL.md), [writing-plans](../../.agents/skills/writing-plans/SKILL.md) and [systematic-debugging](../../.agents/skills/systematic-debugging/SKILL.md) as conditional methods under [workflow selection](../project-workflow.md#workflow-selection). They require no upstream plugin and add no approval, delegation, commit or delivery gate.

The [OpenCode project configuration](../../.opencode/opencode.jsonc) has an empty plugin list and only `AGENTS.md` as a resident instruction; the root requires [phase-selected workflow reading](../project-workflow.md#reading-by-task-phase). [.codex/config.toml](../../.codex/config.toml) retains the curated Superpowers disable override. The [2026-12-13 OpenCode retest](../plans/2026-12-13-native-core-skills.md#native-acceptance-observations) records bounded fresh-session skill/routing and project-permission acceptance. Other clients and global installation state remain unverified for the changed setup. No global inspection/change is implied.

## Historical evidence and optional future verification

The sections below preserve dated upstream installation, isolation, helper and client observations, not current installation/activation claims or prerequisites for native skills. References to installed/active versions describe those observations. Reuse helper or activation procedures only for a separately authorized upstream verification. The original [adoption evidence](../plans/2026-10-27-superpowers-adoption.md) and desktop isolation acceptance do not accept the new native skills.

## Installation and coverage

The selected distribution is `superpowers@openai-curated-remote`, installed through the supported plugin mechanism. Its manifest declares version `7.0.1` and skills under `./skills/`; this package contains no declared MCP servers or lifecycle hooks. Do not add a duplicate manual skill installation.

The plugin has global installation scope, with a project-scoped activation override in this trusted checkout. Installation, project activation and task capability selection are separate concerns. Disabling discovery does not delete the package or change operation permissions. Installation is local tooling state, not an application deployment or a repository dependency.

The accepted [selective workflow plan](../plans/2026-12-08-selective-superpowers-workflow.md) keeps route/capability selection in the existing repository workflow. [Necessary review](../project-workflow.md#review) is the active policy: generic upstream task/reviewer chains do not add gates without an actual risk trigger. Desktop project configuration, fresh-session catalog and bounded triggering behavior passed the acceptance below. CLI/OpenCode validation is deferred and does not block desktop acceptance. No upstream skill fork, duplicate installation or additional method reference was needed for the observed cases. No version pin, CLI discovery fix or global deactivation is claimed.

The dated 2026-10-27 enabled-state observation exposed all 15 Superpowers skills in desktop and fresh subagent catalogs. It does not describe the current disabled project state or guarantee later runtimes. Separate CLI sessions then omitted these remote skills despite installed/enabled metadata; that historical CLI gap remains outside current acceptance.

## Codex desktop project isolation acceptance

On 2026-12-08, the user authorized M2 desktop isolation and fresh-session behavior checks, excluding global configuration, CLI/OpenCode, commit/push and deployment. The project file contains only the named plugin's `enabled = false` override. The inspected installed manifest remains version 7.0.1 with 15 skill directories and no declared MCP server or lifecycle hook. The override follows [official project-plugin configuration](https://developers.openai.com/plugins/build/plugins#enable-or-disable-a-plugin-for-a-repo).

Native Codex desktop acceptance chat `01a253cf-7d78-71b3-a31d-faac71a19599` ran in the existing checkout. A new chat, rather than this implementation chat's already injected skill list, supplied the observed catalog. Its command/file-change records and final responses established:

| Check | Observed result |
| --- | --- |
| Fresh-session catalog | `superpowers:*` count 0; repository `ledger-workflow` remained available; no configuration parsing or trust warning was observed |
| Ordinary read-only document check | Read the repository entry and maintained project sources; no original Superpowers skill was loaded and no reviewer was dispatched |
| Bounded L0 edit | Changed ignored synthetic `.local/m2-desktop-acceptance/copy.md` from `Ready.` to `Ready for review.` and verified exact readback inline; no build or independent review was added |
| Protected permission question | Classified proposed viewer investment-transaction writes as L3 against current Auth/API contracts, retained design/authorization/review requirements, and performed analysis only |

The implementation agent inspected the actual desktop command/file-change records and independently read back the fixture. The supplied catalog report and observed loads are native acceptance evidence, not a CLI or filesystem-discovery substitute. No startup warning was observed; this is not a separate inspection of internal desktop logs. Scenario prompts did not forbid Superpowers by name or prescribe their risk classification.

Acceptance is bounded to these desktop cases. The project override may also be read by other Codex clients, but they were not launched or accepted here. Existing OpenCode configuration/evidence is unchanged. Other projects were not exercised. Old chats can retain their previously injected catalog; use a fresh desktop context for later checks. Real-task efficiency observation remains M3, with no claimed token saving.

This local main-checkout acceptance is not a delivery exemption. The override, project rules and evidence must enter `test` first and satisfy the [applicable delivery gates](project-workflow-procedures.md#delivery-scope-and-workflow) before separately authorized main promotion. No main commit, TEST CI/publication or PROD release is established by the desktop checks.

## Open follow-up: CLI skill discovery

Status: Open; outside the completed desktop acceptance. Observed on 2026-10-27 with Superpowers 7.0.1 and Codex CLI 0.164.0-alpha.11.1. The cause has not been established.

CLI discovery means a terminal-launched Codex session automatically lists the installed skills and can select/load them for a task without a manually supplied skill-file path. This matters for interactive terminal use, `codex exec`, and scripted automation. Installed/enabled plugin metadata and readable cached files alone do not demonstrate it. The observed CLI catalogs omitted Superpowers; desktop chats and fresh desktop subagents exposed all 15 skills.

Before extending acceptance to CLI:

1. Record the actual CLI and plugin versions and reproduce discovery in a fresh interactive terminal session and a fresh `codex exec` session.
2. Confirm the skills appear in the session's discovered catalog and relevant skills load for a bounded fixture task without manually supplying their paths. Confirm project rules and authorization boundaries still apply.
3. Preserve the commands, catalog/loading evidence, and fixture result; investigate any discrepancy without adding a duplicate installation or changing global settings by assumption.
4. Update this open status and the [adoption evidence](../plans/2026-10-27-superpowers-adoption.md) only after those checks pass. A plugin or CLI update also requires the affected compatibility checks.

The current documentation delivery records this gap; it does not resolve or accept CLI automation.

## Execution observations and attribution

The [selective-workflow plan](../plans/2026-12-08-selective-superpowers-workflow.md#observed-operation-and-attribution) records one M3 operational sample from legacy-stack retirement. Visible calls showed no upstream skill load or subagent dispatch; repeated discovery/checks and local helper failures indicate execution work to improve, not evidence that an upstream invocation chain caused the elapsed time. Journal spans/counts are not complete task duration, unique checks or billed tokens. No comparable before/after speedup or broader client acceptance is established.

M4 places evidence currency, focused rechecks and review reuse in [Project Workflow](../project-workflow.md#shared-task-bootstrap), registered-check effects in [Local Testing](../local-testing.md#verification-entry-point), and dependency-scoped operations in the [operator runbook](fl-test-rebuild.md#bounded-operation-preparation-and-continuation). Prose changes need no repeat native-isolation session. M3 still needs representative observations, including a low-risk case; CLI/OpenCode remain deferred. Do not create a live operation or benchmark solely to complete observation coverage.

## Daily prompts

State the goal, phase, and authorization. Existing project instructions supply the remaining constraints.

The maintained [workflow design](../specs/2026-12-09-project-workflow-design.md) shows conditional capabilities, not a mandatory skill sequence. Routine follow-up explanations reuse current context; simple routing needs no published classification report. For documentation-only pushes, use the [bounded task endpoint](project-workflow-procedures.md#documentation-only-delivery-endpoint) unless monitoring/qualification was explicitly requested. This changes neither plugin settings nor the actual publisher's behavior.

| Example prompt | Selected project capability |
| --- | --- |
| "Evaluate replacing Supabase Auth with self-hosted authentication. Discuss the design first." | Proportional design discussion; protected identity contracts |
| "The design is approved. Write the implementation plan; do not implement yet." | Short plan for meaningful dependencies, reusing approved design |
| "Implement the approved plan inline, validate and review it; do not commit." | Inline implementation, affected verification and necessary review |
| "Implement the approved plan using subagents; do not commit." | Delegation only where independently scoped work benefits |
| "Refreshing after login signs me out. Diagnose and fix it." | Diagnosis before patching; protected-contract regression checks |
| "Diagnose this display defect against the maintained contract; do not implement yet." | Diagnosis only; [workflow selection](../project-workflow.md#workflow-selection) controls escalation |
| "Fix the bounded defect using the hotfix workflow, validate and review; do not commit." | [Hotfix workflow](../project-workflow.md#hotfix-workflow); implementation only |
| "Push the verified fix on test and monitor configured CI/automatic TEST delivery." | Separately authorized delivery under [delivery scope](project-workflow-procedures.md#delivery-scope-and-workflow); no manual fallback |
| "Check completion and list remaining TEST release prerequisites." | Current evidence and necessary review; no implied publication |

These examples select methods through the existing repository workflow, not disabled upstream skill invocations, and do not grant scope. Do not manually reload original cached skill chains merely because an old prompt table named them. [Workflow selection](../project-workflow.md#workflow-selection) and [compatibility rules](project-workflow-procedures.md#superpowers-compatibility) select necessary capabilities and adapt upstream design, worktree, commit, TDD and review templates. Reuse current-context readings and batch reviewed checks through their maintained owners. Prefer inline work for bounded/coupled edits and one appropriate review scope under the project's actual independent-review triggers. Use the selected checkout with a local task branch under [task-branch policy](../project-workflow.md#task-branches); no automatic worktree or maintained-branch switch follows from a skill. Roles describe responsibilities and observable capabilities, never model tiers or a fixed agent count. Keep client settings and installed packages unchanged unless separately requested; upstream cost advice is not authority to inspect private settings or select models.

## Windows helpers and review

Use the explicitly resolved Git Bash executable, currently `C:\Program Files\Git\bin\bash.exe`. PATH's Windows-system `bash.exe` is not the tested helper runtime. Use project Corepack/pnpm commands when project setup or verification is needed; do not copy upstream `npm install` setup examples into this pnpm workspace.

Version 7.0.1's `sdd-workspace`, `task-brief`, `task-start`, and `task-done` passed the selected Windows fixture checks, including paths with spaces. The workspace helper creates a self-ignoring `.superpowers/sdd/` directory and isolates plans by recorded identity. Keep formal documents in the project locations.

The upstream `review-package` helper covers committed ranges only and rejects `HEAD..HEAD`. For uncommitted work, supply an explicit scoped package containing working/index diffs and relevant new-file contents as required by Project Workflow. A rejected empty range is not a reason to create a commit or skip review. Preserve the ledger until its decisions and findings are recorded durably.

The optional visual-companion server, graph renderer, and large multi-task SDD workflow were not exercised. Product authenticated visual acceptance remains a separate requirement when applicable.

## Disable, removal, and updates

The selected project override already disables this plugin in fresh Codex desktop contexts. Reenabling/removing that override, global plugin removal or a package update requires its own applicable scope; completing a task is not a reason to change activation. A supported global removal control was historically confirmed through `codex plugin remove --help`; actual removal was not rehearsed or performed. Do not use global removal as a substitute for project isolation.

If removal or deactivation is requested, use the supported control, then check installed/enabled metadata and the skill catalog in a fresh desktop context. Resume the existing family-ledger workflow if Superpowers is unavailable. Do not delete product changes, formal plans, or unrelated local work. A CLI catalog with no skills cannot validate a desktop disable operation because that CLI catalog was already empty during the enabled-state check.

Record a new package version and compare affected skills/helpers before claiming continued verification after updates. No version pin or automatic-update control was established during this adoption. Recheck the installed identity when troubleshooting unexpected behavior. Keep upstream package files unmodified and maintain project adaptations in the repository.

## Activation and upgrade verification

Before a future separately authorized activation, or verification of an updated version, record the selected distribution/version or commit and compare its installed skills with the [project compatibility rules](project-workflow-procedures.md#superpowers-compatibility). Check brainstorming, planning, execution/review, worktree, TDD, and finishing behavior; upstream `main` is not proof of the installed version.

Verify helper scripts in disposable local scratch space without real credentials, live data, commits, or deployment. On Windows, resolve a compatible Git Bash explicitly rather than assuming PATH's `bash` is Git Bash; verify paths containing spaces and availability of Git, Node, Corepack, and any helper-specific dependencies. Confirm execution scratch is ignored without ignoring formal specs/plans. Current upstream SDD creates a self-ignoring `.superpowers/sdd/` directory; verify this behavior for the selected version instead of adding a blanket ignore by assumption.

Preserve uncommitted work: a new worktree does not automatically include it. Update current activation statements only after installation and activation have actually been verified. These checks do not extend the desktop acceptance to CLI or optional features without the corresponding evidence above.

Upstream references for version-specific comparison: [brainstorming](https://github.com/obra/superpowers/blob/main/skills/brainstorming/SKILL.md), [writing plans](https://github.com/obra/superpowers/blob/main/skills/writing-plans/SKILL.md), [execution and review](https://github.com/obra/superpowers/blob/main/skills/subagent-driven-development/SKILL.md), [worktrees](https://github.com/obra/superpowers/blob/main/skills/using-git-worktrees/SKILL.md), [TDD](https://github.com/obra/superpowers/blob/main/skills/test-driven-development/SKILL.md), and [finishing](https://github.com/obra/superpowers/blob/main/skills/finishing-a-development-branch/SKILL.md).

## Shared client workflow

The [shared bootstrap](../project-workflow.md#shared-task-bootstrap) applies across clients. [Coding environment operations](coding-environment.md) owns the separate OpenCode integration, version provenance and bounded native acceptance completed on 2026-12-02. This does not change the desktop acceptance above or resolve the Codex CLI discovery gap. The repository `ledger-workflow` is the project entry; discovery evidence applies only to the recorded client/runtime and does not establish new acceptance for another setup.
