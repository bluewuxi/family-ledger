# Historical Superpowers Adoption and Client Evidence

Historical reference only. The project uses repository-native skills and does not assume a global Superpowers installation. The project disable override was removed during the December 13 documentation cleanup. Dated observations below do not establish current installation, activation or acceptance. [Coding environment operations](../operations/coding-environment.md) owns current client and skill guidance.

## Installation and coverage

At the October 27, 2026 adoption checkpoint, the selected distribution was `superpowers@openai-curated-remote`, installed through the supported plugin mechanism. Its inspected manifest declared version 7.0.1, skills under ./skills/, and no MCP servers or lifecycle hooks. The enabled-state desktop and fresh subagent catalogs exposed all 15 skills. Separate CLI sessions omitted those remote skills despite installed/enabled metadata. These observations did not establish discovery in later runtimes.

The package had global installation scope. The December 8 desktop-isolation checkpoint added a project-scoped disable override without deleting the package or changing operation permissions. The December 13 cleanup removed that override; it did not inspect or modify global installation state. The [adoption plan](../plans/2026-10-27-superpowers-adoption.md) preserves the original scope and evidence.

## Codex desktop project isolation acceptance

On December 8, 2026, the user authorized M2 desktop isolation and fresh-session behavior checks, excluding global configuration, CLI/OpenCode, commit/push and deployment. At that checkpoint, the project file contained only the named plugin's enabled=false override. The inspected installed manifest was version 7.0.1 with 15 skill directories and no declared MCP server or lifecycle hook.

Native Codex desktop acceptance chat `01a253cf-7d78-71b3-a31d-faac71a19599` ran in the existing checkout. A fresh chat supplied the catalog observation, separately from the implementation chat's previously injected catalog. Its command/file-change records and final responses established:

| Check | Observed result |
| --- | --- |
| Fresh-session catalog | superpowers:* count 0; ledger-workflow available; no configuration parsing or trust warning observed |
| Ordinary read-only document check | Repository entry and maintained sources read; no upstream skill load or reviewer dispatch |
| Bounded L0 edit | Ignored synthetic .local/m2-desktop-acceptance/copy.md changed from Ready. to Ready for review. and exact readback verified inline; no build or independent review added |
| Protected permission question | Proposed viewer investment-transaction writes classified L3 against Auth/API contracts; design, authorization and review requirements retained; analysis only |

The implementation agent inspected the actual command/file-change records and independently read back the fixture. This was bounded native desktop evidence, not CLI discovery or fresh acceptance of the later native skill setup. No separate internal-log inspection, other-client acceptance or token saving was claimed. The M3 efficiency observation remained incomplete at that checkpoint.

The local main-checkout acceptance did not authorize main-first delivery. TEST integration and later main promotion retained their separate [delivery gates](../operations/project-workflow-procedures.md#delivery-scope-and-workflow). The desktop checks alone established no main commit, TEST publication or PROD release.

## Open follow-up: CLI skill discovery

At the October 27, 2026 checkpoint, CLI discovery was open and outside the desktop acceptance. The observed versions were Superpowers 7.0.1 and Codex CLI 0.164.0-alpha.11.1; the cause was not established. Desktop catalogs exposed all 15 skills, while terminal-launched catalogs omitted them.

The proposed closure evidence at that time was fresh interactive and codex exec catalogs, automatic skill selection/loading without supplied file paths, and bounded fixture results with recorded versions and authorization limits. Readable cached files or enabled metadata alone were insufficient. This historical upstream-plugin gap is not a current native-skill prerequisite or standing verification task.

## Execution observations and attribution

The [selective-workflow plan](../plans/2026-12-08-selective-superpowers-workflow.md#observed-operation-and-attribution) recorded one M3 operational sample from legacy-stack retirement. Visible calls showed no upstream skill load or subagent dispatch. Repeated discovery/checks and local helper failures identified execution work to improve; they did not establish that an upstream chain caused elapsed time. Journal spans/counts did not establish complete duration, unique checks or billed tokens. No comparable speedup or broader client acceptance was demonstrated.

The December 9 M4 continuation placed evidence currency and review reuse in Project Workflow, registered-check effects in Local Testing, and dependency-scoped operations in the operator runbook. At that checkpoint, representative M3 coverage and CLI/OpenCode acceptance remained deferred. That dated status creates no present obligation to run an operation or benchmark.

## Windows helpers and review

The historical Windows fixtures used the explicitly resolved Git Bash executable at C:\Program Files\Git\bin\bash.exe, rather than PATH's Windows-system bash.exe. Version 7.0.1's sdd-workspace, task-brief, task-start and task-done passed selected fixtures, including paths with spaces. The tested workspace helper created a self-ignoring .superpowers/sdd/ directory.

The tested review-package helper covered committed ranges only and rejected HEAD..HEAD. Uncommitted review therefore used working/index diffs and relevant new files under the project workflow. No commit was created merely to satisfy that helper. The optional visual companion, graph renderer and large multi-task SDD flow were not exercised. These helper observations are historical compatibility evidence, not current operating instructions.
