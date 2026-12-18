# Phase 6.1A · Git workspace lifecycle

**Design confirmed · 16 December 2026.** [Implementation plan](../plans/2026-12-16-git-workspace-lifecycle.md) · [Optimization roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Current policy](../project-workflow.md#task-branches)

The shared [task branch rules](../project-workflow.md#task-branches) and [commit attribution procedure](../operations/project-workflow-procedures.md#commit-attribution) implement these decisions. [Completion reporting](../operations/project-workflow-procedures.md#completion-reporting) covers retained work and cleanup boundaries.

## Naming decision

Use **`task/<topic>` for every new development branch** across clients. Choose a topic that describes the work, such as `task/currency-allocation`. A single prefix covers features, fixes, documentation and experiments. The branch identifies the task throughout its lifetime. Individual commits record AI participation.

| Situation | Decision |
| --- | --- |
| New task | Check for an existing same-task branch first. Preview one local `task/<topic>` in the selected checkout with confirmed `main` as the default or an explicitly chosen base. Supply the name explicitly when a client defaults to `codex/`. |
| Existing task | Keep all existing local and remote branch names. Continue this phase on `codex/workflow-optimization-baseline`. A client change requires no rename, duplicate branch or new worktree. |
| Ambiguous ownership or conflicting names | Reconcile the task, base, checkout and unfinished work before switching or creating a branch. Neither prefix establishes ownership. |

Keep `test`, `main`, the exact preparation ref `codex/fl-test-rebuild` and their existing gates unchanged. [Delivery authority](../operations/project-workflow-procedures.md#delivery-scope-and-workflow) remains separate from branch creation.

## Commit attribution

Add an **`AI-Agent: <agent name>`** trailer to each new AI-assisted commit, including commits on existing branches. Use the observed coding agent name, such as `Codex` or `OpenCode`. Preserve Git author and committer identities and the existing issue reference. Separate the final trailer block from the message body with a blank line.

```text
Document the task branch convention

Refs #123

AI-Agent: Codex
```

The issue number is illustrative. Use the actual task issue under the [delivery procedure](../operations/project-workflow-procedures.md#delivery-scope-and-workflow). The trailer declares participation and cannot authenticate who ran Git. Do not infer an agent from the branch name, add a model or session identifier, or rewrite earlier commits.

For a handoff, attribute each commit to the agents known to have contributed to that commit. If two agents contributed to the same commit, use one trailer per distinct agent. A later commit by OpenCode alone on an existing `codex/*` branch carries only `AI-Agent: OpenCode`. Omit the trailer for wholly human work.

## Acceptance criteria

- Verify that a new task uses `task/<topic>` from the confirmed source revision (`main` by default) even with a client-specific default. Resume an existing `codex/*` task and an existing `task/*` task in another client without changing refs, staged content, working files or unrelated work.
- Parse sample messages with `git interpret-trailers --parse`. Check single-agent, shared and human-only cases, including an agent change on the same branch. Independently confirm that the issue reference remains in the message.
- Check the [shared workflow](../project-workflow.md#task-branches), client routes, delivery instructions and summaries together. Preserve historical evidence, release triggers and special branch guards. No hooks, global Git configuration or CI changes are needed.

## What constrains a branch name?

| Source at `65f247c` | Finding |
| --- | --- |
| [Root instructions](../../AGENTS.md), [task branches](../project-workflow.md#task-branches) and [adopted decisions](../decisions/rules-cleanup-decisions.md) | At the baseline, a development request covered one local `codex/<topic>` from confirmed `test`. The rule applied across clients. The prefix alone establishes neither task ownership nor permission to switch. |
| [README](../../README.md), [workflow diagram](2026-12-09-project-workflow-design.md), [deployment](../deployment.md#branch-and-release-ownership) and [TEST guidance](../test-auto-deployment.md) | These describe the convention or illustrate push behavior. Update current references together during implementation. Preserve dated branch names in historical evidence. |
| [Ledger workflow](../../.agents/skills/ledger-workflow/SKILL.md) and [OpenCode Start](../../.opencode/commands/ledger-start.md) | Both route to shared policy. The observed Codex desktop session defaults to `codex/`. No independent prefix check was found in the repository OpenCode adapter. The `.codex/*` permission pattern concerns files. |
| [CI](../../.github/workflows/ci.yml) and [target guard](../../scripts/fl-rebuild/target.ts) | The CI push list contains `test`, `main` and exactly `codex/fl-test-rebuild`. Pull requests have a separate trigger. The guard uses that exact preparation branch for non-release TEST work and `test` or `main` for the corresponding releases. Leave all three special refs and their gates alone. |

## Handoff comparison

The [December 2 native trial](../releases/2026-12-02-opencode-native-acceptance.md#native-results) traced Codex saving a checkpoint, OpenCode reading and returning it, and Codex inspecting the result. It verified preservation of HEAD, index, tracked files and unrelated content. It did not compare prefixes.

On 16 December, a disposable repository used one synthetic `test` commit, a staged draft with further unstaged edits, an untracked sample and an unrelated edit. Each fresh task saved the same review-only decision, unresolved tie example and actual staged whitespace result through the [handoff utility](../../scripts/coding-environment/handoff.ts). Inspection and brief readback preserved the recorded scope and file state.

| Checkpoint | Checkout | Result |
| --- | --- | --- |
| Original | `codex/atlas` | `current` |
| Original after branch rename only | `task/atlas` | `review-required`, stale whitespace result, empty changed-path list |
| Fresh baseline and rerun | `task/atlas` | `current` |

[Workspace identity](../../scripts/coding-environment/workspace.ts) includes the branch. A receiving client should inspect a known checkpoint, verify actual branch, HEAD, base, ownership and instructions, and retain the original branch when resuming. Successful inspection alone grants no branch creation authority. Neither a fresh ID nor a name change resolves drift. Follow [portable handoff](../operations/coding-environment.md#portable-handoff) before reusing checks. The comparison tested the shared utility only. See the [implementation results](../plans/2026-12-16-git-workspace-lifecycle.md#results) for the scope of native trials.

## Lifecycle and closure

On 16 December, local refs showed nine task branches. Eight tips were ancestors of `test`. A read-only `git ls-remote --heads origin` found three task branches plus `test` and `main`. Local and remote names represent separate decisions.

| Observation | Decision for this review |
| --- | --- |
| Active optimization branch at `65f247c`, one commit beyond `test`, with uncommitted work | Keep the selected checkout. A matching remote tip cannot recover its local drafts or ignored checkpoints. |
| `codex/market-closures-currency-allocation` at `3fd0f6a` matched `test` and was reachable from `main` at `47ba53d`. Both trees matched the [accepted release](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence). No same-name remote head was advertised. | Local review candidate only. Release acceptance grants no removal authority. No inference about why the remote branch is absent. |
| `codex/spec-driven-spending-plan` at `aff2749` was one commit ahead of its remote at `50ce6bb`. Another local task tracked `origin/test`. | Check exact refs independently. An upstream may point to a release branch. Never derive a deletion target from upstream configuration. |
| A separate detached worktree at `5487bfc` had a commit reachable from `test`. | Preserve it. Registration and ancestry cannot establish that its local files, private records or ongoing work are disposable. Its contents were outside this review. |

Use a short [closure note](../operations/project-workflow-procedures.md#completion-reporting) only when useful. Identify the integrated scope and outstanding acceptance. Distinguish retained work, possible cleanup and specifically authorized actions. No new mandatory receipt or automatic cleanup.

- Use the selected checkout by default. A new worktree needs a concrete isolation or parallel-work reason and explicit permission. A client change alone does not require one.
- Before proposing removal, check exact tips against the intended integration target, unique work, other users or open reviews, and all worktree registrations. If history was rewritten or squashed, verify equivalent integrated content separately. Preserve uncertain work.
- Treat local branch deletion, remote branch deletion and worktree removal separately. Before any authorized action, recheck exact targets and dependencies, including locks, active sessions, staged, unstaged, untracked and ignored work. Stop on drift or unresolved ownership. Never infer cleanup authority from a merge, release, closed issue or stale name.
