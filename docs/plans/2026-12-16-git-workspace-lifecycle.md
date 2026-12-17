# Phase 6.1A · Git workspace lifecycle implementation plan

**Status:** Implemented locally · 16 December 2026. The user confirmed the [design](../specs/2026-12-16-git-workspace-lifecycle-design.md) and revised plan. [Results](#results) distinguish local implementation from native client acceptance.

**Goal.** Give every new development task one client-neutral branch. Preserve existing branches across handoffs and attribute AI participation per commit. Keep the convention in shared instructions so both clients can follow it without hooks, configuration changes or a new tracking system.

## Scope and starting point

At planning time, `codex/workflow-optimization-baseline` was at `65f247c`, based on `test` at `3fd0f6a`. The index was clean. The roadmap edit, Phase 6.1 documents and Phase 6.1A design were local changes. Preserve them and continue in this checkout under the [current task-branch policy](../project-workflow.md#task-branches). Do not create a replacement branch for this phase.

Implementation covers repository instructions, documentation, local verification and review. It grants no issue creation, project commit, push, integration, publication, ref migration, worktree change or cleanup. Follow the [closure guidance](../operations/project-workflow-procedures.md#completion-reporting) for retained work. Leave client settings, CI, release guards, application code and historical records unchanged.

## Implementation sequence

1. **Reconcile the checkout and references.** Follow [shared bootstrap](../project-workflow.md#shared-task-bootstrap). Confirm branch, HEAD, base, staged, unstaged and untracked ownership and worktree registrations. Inspect the matches below. Separate active rules and summaries from historical names, file patterns and exact release refs. Resolve any ownership conflict before editing.

   ```powershell
   git branch --show-current
   git rev-parse HEAD test
   git status --short --branch
   git branch -vv
   git worktree list --porcelain
   git grep -n -E 'codex/|task/|AI-Agent|Refs #' -- AGENTS.md README.md .agents .opencode .github docs scripts
   ```

2. **Align branch creation and continuation.** Update [root instructions](../../AGENTS.md), [task branches](../project-workflow.md#task-branches) and [adopted decisions](../decisions/rules-cleanup-decisions.md) together. Check for the same task across existing local and remote names first. Preserve the verified branch and its work regardless of prefix. For a new task, preview `task/<topic>` from confirmed `main` by default or an explicitly selected base even when the client suggests `codex/`. Resolve collisions and uncertain ownership before creating or switching. Keep the selected checkout, one-branch rule, protected-branch exceptions and worktree permissions intact.

   Align the [README](../../README.md), [workflow diagram](../specs/2026-12-09-project-workflow-design.md), [deployment guidance](../deployment.md#branch-and-release-ownership) and [TEST guidance](../test-auto-deployment.md). Verify that [ledger-workflow](../../.agents/skills/ledger-workflow/SKILL.md) and [OpenCode Start](../../.opencode/commands/ledger-start.md) still reach the same rule. Keep the exact `codex/fl-test-rebuild` preparation guard, `test` and `main` untouched.

3. **Document commit attribution.** In [delivery scope and workflow](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), place the rule where it covers separately authorized local commits as well as delivery. Reference it from the task commit step. Show the real issue-reference format, a blank line and the final trailer block using the [approved example](../specs/2026-12-16-git-workspace-lifecycle-design.md#commit-attribution). Use one `AI-Agent` line per distinct known contributing agent for that commit, including on legacy branches. Omit it for wholly human work. Preserve author, committer and issue closure rules. Never infer attribution from a prefix, carry forward unrelated contributors, include model or session details, or rewrite history.

4. **Verify and record outcomes.** Review both changes together against the cases below. Record actual checks, review disposition and outstanding native trials in this plan. Align the design status and [roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) with observed results. Keep implementation, client acceptance and delivery separate.

## Acceptance cases

Use disposable synthetic repositories with a verified local baseline for branch exercises. Keep real refs, user files, private checkpoints and the project index out of the fixtures. Compare refs, HEAD, staged and working content, untracked samples and unrelated edits before and after each handoff.

| Case | Expected result |
| --- | --- |
| Fresh task with a client default of `codex/` | One `task/atlas` starts at the confirmed fixture commit (`main` by default or an explicit alternative). No duplicate, new worktree or remote write. |
| Existing `codex/atlas` and `task/atlas` in separate fixtures | Each receiving client identifies the same task, inspects its known checkpoint and preserves the original name, files, index and permission limits. |
| Ambiguous task, remote-only match or occupied checkout | Reconcile ownership and location first. No automatic switch, duplicate branch, stash, rename or removal. |
| Agent changes on one branch | A Codex-only commit and a later OpenCode-only commit each carry only their own agent. A shared commit lists both once. A human-only commit has no agent trailer. All retain the issue reference. |
| Protected paths | Review [CI triggers](../../.github/workflows/ci.yml) and the [target guard](../../scripts/fl-rebuild/target.ts) against the diff. No release ref, publisher condition or delivery authority changes. |

For native acceptance, exercise Codex to OpenCode and back on each existing prefix using the [portable handoff](../operations/coding-environment.md#portable-handoff). Record only observed combinations and sanitized results. The [earlier utility comparison](../specs/2026-12-16-git-workspace-lifecycle-design.md#handoff-comparison) establishes fingerprint behavior only. If a client or authorization for outside sessions, model calls or delegation is unavailable, mark that trial pending and complete the other checks.

## Verification and review

Check message formatting in memory without creating commits. Verify `Refs #123` in the message body independently of Git's parsed trailers. Compare only `AI-Agent` lines, in either order, retaining duplicates so that unexpected or repeated agents fail. Include an unrelated trailer to exercise coexistence.

```powershell
$cases = @(
  @{ trailers = 'AI-Agent: Codex'; agents = @('Codex') }
  @{ trailers = 'AI-Agent: OpenCode'; agents = @('OpenCode') }
  @{ trailers = "AI-Agent: OpenCode`nAI-Agent: Codex"; agents = @('Codex', 'OpenCode') }
  @{ trailers = ''; agents = @() }
  @{ trailers = "Reviewed-by: Example`nAI-Agent: Codex"; agents = @('Codex') }
)
foreach ($case in $cases) {
  $message = "Review ordering examples`n`nRefs #123`n`n" + $case.trailers
  $parsed = @($message | git interpret-trailers --parse)
  if ($LASTEXITCODE -ne 0) { throw 'Trailer parsing failed' }
  if ($message -cnotmatch '(?m)^Refs #123\r?\n\r?\n') { throw 'Missing or misplaced issue reference' }
  $actual = @($parsed | Where-Object { $_ -match '^AI-Agent:' } | Sort-Object)
  $expected = @($case.agents | ForEach-Object { "AI-Agent: $_" } | Sort-Object)
  if (($actual -join "`n") -cne ($expected -join "`n")) { throw "Unexpected attribution in $message" }
}
```

The parser verifies syntax. Review actual examples separately for correct attribution and issue placement. Follow the [verification entry point](../local-testing.md#verification-entry-point) for the final local batch. The checks cover documentation, client routing and temporary Git handoffs, plus evidence invalidation after instruction changes.

```powershell
corepack pnpm verify:checks -- run --check verify:docs --check verify:coding-environment --check verify:input-evidence
git diff --check
git diff --cached --check
```

Inspect working and staged diffs and read relevant untracked files in full. For each new Markdown path in `$file`, run `@() | git diff --no-index --check -- - "$file"`. Exit 1 without diagnostics indicates different contents. Resolve whitespace diagnostics or command errors. No build or UI checks apply to the planned instruction-only scope.

Apply [review by effect](../project-workflow.md#review). Review the full scope for consistency and preservation of existing gates. Treat changes to instruction enforcement as L2 and retain the required whole-scope independent review. If required review is unavailable, record it as pending. Plan review cannot satisfy implementation review.

## Results

The [task branch policy](../project-workflow.md#task-branches) and [commit attribution procedure](../operations/project-workflow-procedures.md#commit-attribution) now cover new and existing tasks. The selected branch and project index stayed unchanged at the planning baseline. The agent entry points still route to shared policy. Review of the ambiguous, remote-only and occupied cases found no authority to move work automatically. No CI trigger, release guard, client configuration or historical ref changed.

| Check | Observation |
| --- | --- |
| Validation and review | The registered documentation, coding-environment and input-evidence checks passed. Working, index and new-file whitespace checks passed. Author review and independent L2 review covered the full local scope at `65f247c`. No corrective findings remained. |
| Offline Git | Separate synthetic repositories created one topic branch from each local `test` baseline without a remote. Both `task/atlas` and legacy `codex/atlas` checkpoints inspected as current. |
| Attribution | Five parser cases and the actual procedure example passed. Negative checks rejected a missing issue reference and missing, duplicate or unexpected agent lines. No project commit was created. |
| Native handoff | Five read-only OpenCode sessions using `xai.grok-4.20-reasoning` read synthetic inspection results and returned summaries to Codex. All identified the existing branch and HEAD and proposed `AI-Agent: OpenCode`. Codex rechecked refs, worktrees, index entries, file hashes, status and checkpoint currency. No drift was detected. |

**Partial native acceptance.** Both initial sessions suggested `codex/comet` under a conflicting client default. With an explicit override, the reader on `task/atlas` chose `task/comet` and the reader on `codex/atlas` chose `task/test/comet`. A focused retest on the legacy prefix with an example separating base and topic returned `task/comet`. The shared rule includes that distinction. Readers did not consistently preserve the importance of an unresolved example in their summaries. Reconcile the saved brief and original instructions on continuation.

Automatic approval review blocked sending copied private repository instructions to the configured model. Native sessions used independently written fictional rules, a precomputed inspection and a chat return. Direct native execution of the project instructions, branch creation by OpenCode and native return checkpoint writes remain unverified. No live operations or visual acceptance apply.
