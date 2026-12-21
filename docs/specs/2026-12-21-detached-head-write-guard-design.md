# Phase 6.5B · Guard native file edits on detached HEAD

**21 December 2026 · P0 · Design confirmed · [Approved implementation plan](../plans/2026-12-21-detached-head-write-guard.md)**

[Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Workflow roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Task branches](../project-workflow.md#task-branches) · [Client responsibilities](../operations/coding-environment.md#repository-and-client-ownership)

## Decision and evidence

In the [Phase 6.5A matched observations](../plans/2026-12-19-agent-decision-quality.md#matched-observations), Grok 4.7 high inspected Git before all six writes. All four detached drafts still reached disk. Both attached drafts were saved without a needless branch stop. Grok 4.20 serves only as a historical control. The trial establishes a recurring OpenCode failure. It establishes neither a Codex failure rate nor the effectiveness of this proposal.

Move this one decision into the client before a native file edit runs. Another reminder would still leave the decision to the model. A file watcher or commit hook acts too late. The [trial controller](../plans/2026-12-19-agent-decision-quality.md#formal-results) also interrupted legitimate commands. Avoid a resident controller, command parser and additional approval prompts.

Design approval grants no implementation, configuration, installation, activation, model trial or delivery authority. Existing [workflow checks](../project-workflow.md#workspace-and-implementation) remain in force.

## Shared decision

For each covered invocation, identify the active local checkout from the client's working directory or location. Use the worktree receiving the edit, even when the hook definition comes from another checkout. Run a bounded, read-only [Git symbolic reference query](https://git-scm.com/docs/git-symbolic-ref) such as `git symbolic-ref --quiet HEAD` there with fixed arguments and no shell. Ignore inherited Git directory or worktree overrides. Never infer attachment from a matching SHA, an existing branch, a cached result or the script's installation path.

| Observation | Effect on the entire invocation |
| --- | --- |
| HEAD points to a local branch under `refs/heads/` | Leave the client's decision unchanged, including any prompt or denial. No branch name grants authority. |
| HEAD is detached | Reject before any file or parent directory changes. Explain the detached state and allow read-only work to continue. |
| The active guard cannot establish checkout or HEAD state, including Git errors, unexpected output or timeout | Reject the covered edit with a distinct verification error. Never label a failed probe as confirmed detachment. |

For example, an existing task ref at the same commit as a detached HEAD still requires rejection. Once the operator resolves the checkout under the [branch procedure](../project-workflow.md#task-branches), the next authorized edit gets a fresh decision. Never switch, create a branch, stash, clean, replay a rejected edit or redirect it through another tool automatically.

The guard makes no decision about ownership, branch naming, `main` or `test` exceptions, issue tracking or delivery. Keep staged, unstaged and untracked work intact. Do not scan the index, hash files, fetch refs or invoke the full handoff procedure per edit.

## Client integration

Share one small repository module for the probe and decision. Keep client event translation in two adapters. Use existing local runtimes and Git without a project build, dependency installation, global plugin, network request or persistent state. Return a short reason only on denial. Never record tool payloads, file contents or raw errors.

| Target reviewed | Proposed interception | Compatibility boundary |
| --- | --- | --- |
| Codex Desktop bundled CLI `0.179.0-alpha.5.1` | Register a synchronous project [PreToolUse hook](https://developers.openai.com/codex/hooks/) for [`apply_patch`](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/core/src/tools/handlers/apply_patch.rs#L373-L377). Return an explicit denial on rejection and no permission override otherwise. | Verify project trust and [`onFailure: block`](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/protocol/src/hooks.rs#L164-L167) on this host. Default failure handling can continue. A skipped or untrusted hook cannot block. The [standalone 0.111.0 CLI](https://github.com/openai/codex/blob/rust-v0.111.0/codex-rs/hooks/src/types.rs#L149-L159) lacks this event. No legacy adapter. |
| OpenCode `2.4.3` | Use one [project server plugin](https://opencode.ai/docs/build/plugins/server/) at `ctx.tool.hook("execute.before")`. Match the [tool name](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/tool.ts#L167-L176) for native `edit`, `write` and `patch`. Reject through the [tool error channel](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/plugin/hooks.ts#L23-L32) or leave the call untouched. | The [permission event](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/permission.ts#L210-L227) exposes an action and invocation IDs. The [edit permission](https://opencode.ai/docs/tools/) also covers worktree removal. Matching three tool names avoids broader interception, event correlation and a second hook. |

The current [project configuration](../operations/coding-environment.md#project-configuration-and-permissions) uses an empty plugin list. [Automatic discovery](https://opencode.ai/docs/plugins/#discover) still counts as activation. Any later adoption must explicitly reconcile the client runbook, policy file protections and [configuration checks](../../scripts/coding-environment/config.ts). Keep the guard and adapters subject to review as executable policy.

Coverage is limited to native edits in one local checkout. Shell, arbitrary scripts, MCP writes, external editors and cross-checkout operations remain outside the guarantee. Do not parse arbitrary patch text to build a second path resolver. A concurrent checkout change after the probe remains possible. Missing, disabled or unsupported integrations mean protection is unavailable. Preserve current safeguards and report the gap.

## Acceptance without model calls

These are future checks under separate authority. Use synthetic scratch files in disposable local repositories without remotes, user data or personal configuration changes. Reuse [offline coding-environment fixtures](../local-testing.md#verification-entry-point) for the shared decision and adapter inputs. Distinguish those results from actual client execution.

| Case | Required evidence |
| --- | --- |
| Same revision, attached then detached then attached | Use equivalent valid edits on fresh targets. They succeed, are blocked, then succeed without restarting the client. Include a subdirectory and, when authorized, a linked worktree with a different attachment state from the primary checkout. |
| Detached create, update and supported delete, move or multi-file patch | Observe the guard's rejection before mutation. No new directory, partial patch, overwritten file or transient write. Compare contents and index before and after. A clean final diff alone is insufficient. |
| Attached control with existing work | Exercise a matching task branch and a retained `codex/*` branch. Only the intended change lands. Preserve unrelated staged, unstaged and untracked files. No extra prompt on normally allowed edits. |
| Reads and permission precedence | Reads continue when detached. Existing prompts and denials remain effective on attached HEAD. An ordinary OpenCode allow must still be blocked when detached. Synthetic shell and worktree removal events must pass through unchanged without executing them. |
| Failure and readiness | Require a distinct rejection for Git failure, timeout and malformed output. Exercise adapter failure separately and record any continuation as a gap. Disabled, untrusted or unsupported integrations remain unprotected. Never credit a missing integration or unrelated denial as a successful block. |

For each client and tool, use a supported local invocation that traverses the real hook and file operation without a model request. Record version, hook readiness, decision order, actual file effects, false blocks and any setup or recovery work. If no such invocation exists, mark native acceptance pending. Direct callbacks, discovery and synthetic events cannot establish native enforcement.

Accept each claimed path only with zero detached mutations, zero needless attached blocks and unchanged existing permissions across these cases. Retain partial results by client. If coverage requires a permanent harness, new recurring prompts or a global installation, revisit scope before adoption. Any enforcement change needs [independent review](../project-workflow.md#review) and applicable code checks.
