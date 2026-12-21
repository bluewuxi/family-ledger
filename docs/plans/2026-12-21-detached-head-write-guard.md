# Phase 6.5B · Guard native file edits on detached HEAD

**Status:** Approved · 21 December 2026 · Implementation complete · Guard inactive · Native enforcement acceptance pending

[Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Approved design](../specs/2026-12-21-detached-head-write-guard-design.md) · [Workflow roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions) · [Client integration](../operations/coding-environment.md#project-configuration-and-permissions)

## Phase closeout

The implementation is complete for both clients. Neither client protects this checkout from detached writes. Continue the [branch and ownership checks](../project-workflow.md#task-branches) before editing. The remaining acceptance work can resume independently for each client.

| Milestone | Decision | Evidence boundary |
| --- | --- | --- |
| 6.5B-1 · Implementation and offline verification | Complete | [Results](#results-and-exit-criteria) cover the shared decision, both adapters, simulated permissions and a recording writer. |
| 6.5B-2 · Isolated client loading | Complete within tested scope | The bundled Codex app-server discovered the project hook. OpenCode loaded the revised local plugin. |
| 6.5B-2A · Codex trust | Complete within tested scope | The isolated runtime recognized the approved definition and detected a configuration change. The Desktop approval UI remains untested. |
| 6.5B-3 · Native enforcement | Experiments deferred · Acceptance pending | No supported model-free equivalent of ordinary interactive dispatch was established for any of the four tools. [Evidence limits](#evidence-and-outstanding-acceptance) remain in force. |
| Project activation and delivery | Inactive · Deployment not requested | No registration is installed in the development checkout. This closeout grants no activation or delivery authority. |

## Scope and authority

Reuse `codex/workflow-optimization-baseline` at planning HEAD `84c9dba`. Preserve both roadmaps, the Phase 6.5A records and the approved design. Recheck [task ownership](../project-workflow.md#task-branches) before edits. The implementation, offline checks and isolated loading and trust experiments below had separate authority. The registration fix and its offline verification were followed by a separately authorized isolated OpenCode loading check. No activation in the development checkout, native edits, automation, worktree creation, delivery, model or provider calls, personal settings changes or live data.

Prevent a recurrence of the [detached writes observed with Grok 4.7 high](2026-12-19-agent-decision-quality.md#matched-observations) on the covered tool paths. Keep reads, existing prompts, denials and attached workflows intact. No Shell or MCP interception, branch switching, new branch policy, ownership inference or automatic retry. Existing `main` and `test` restrictions still apply. One checkout per operation. A switch after the probe remains a race.

## 1. Implement the shared decision in isolation

Extend [the offline fixture](../../scripts/verify-coding-environment.ts) with a regression case first. A task ref and a detached HEAD at the same commit must produce different results. Keep the Git fixture isolated from the development checkout and exercise both adapters against the same cases. Review test effects and registry inputs as each slice changes.

- Add `scripts/coding-environment/git-write-guard.mts` with one typed function taking an absolute local directory and returning `attached`, `detached` or `unverified`. Centralize the two short rejection messages. Advise resolving the checkout or checking Git respectively. Neither response grants authority to change branches.
- Use only built-in modules and erasable TypeScript with explicit file extensions. Check [native TypeScript support](https://nodejs.org/api/typescript.html) in the actual Node runtime and loading in OpenCode. No build, package install or global plugin on the edit path. If either runtime cannot load the shared file, report the compatibility gap before adding dependencies.
- For each covered call, run [`git symbolic-ref --quiet HEAD`](https://git-scm.com/docs/git-symbolic-ref) once in that directory. Use fixed arguments, no shell, a hidden Windows process, a short timeout and bounded output. Reuse the [environment allowlist](../../scripts/coding-environment/tools.ts) without inheriting Git overrides. Never use the script directory, primary worktree, cached branch or process-wide working directory as a fallback.
- Accept exit 0 with a single nonempty local branch ref under `refs/heads/`. Treat exit 1 with empty output and no diagnostic as detached. Map other exits, signals, malformed results, missing location, launch failure or timeout to unverified. Both negative outcomes stop the whole edit. Do not log input, paths, raw errors or patch contents.

**Done when** the fixture distinguishes all three outcomes, including synthetic process failures, and a change in attachment is visible on the next call without scanning files or persisting state.

## 2. Translate client events

The registration paths below apply only to authorized scratch copies. Placing either file in the development checkout would activate discovery and requires [separate approval](../operations/coding-environment.md#activation-and-recovery).

### Codex Desktop

1. Target bundled `0.179.0-alpha.5.1`. In `.codex/hooks.json` register one synchronous [PreToolUse command](https://developers.openai.com/codex/hooks/) matching `^apply_patch$`. Use [`onFailure: block`](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/protocol/src/hooks.rs#L164-L167) and a host timeout longer than the Git timeout. Verify the setting on this build. Skip legacy CLI `0.111.0`.
2. Launch `scripts/coding-environment/codex-pre-tool-use.mts` with Node. Resolve the entry from the trusted checkout root even when started below it. Use a fixed launcher with sanitized root lookup, quoted paths and a Windows command override if needed. Never interpolate the patch into a command. A missing entry or failed launcher must surface as a failure.
3. Read one bounded JSON event from stdin. Validate the event, tool and absolute `cwd`. Probe the event checkout. For attached HEAD exit successfully with no override. Otherwise exit 0 with one JSON object on stdout. Inside `hookSpecificOutput`, set `hookEventName` to `PreToolUse`, `permissionDecision` to `deny` and `permissionDecisionReason` to the short reason. Treat invalid input as a verification failure. Never emit an affirmative permission decision.
4. Feed synthetic events through the actual command from root and nested paths with spaces. Assert exit status, parsed result and absence of payload leakage. Test missing script and timeout independently from explicit denial. Only the host can establish trust, matching and failure handling.

### OpenCode

1. Target `2.4.3`. Add one [auto-discovered server plugin](https://opencode.ai/docs/plugins/#discover) at `.opencode/plugins/git-write-guard.ts`. Export the local plugin definition with a stable ID and `setup(ctx)`. Keep `plugins: []` in [project configuration](../../.opencode/opencode.jsonc) to avoid duplicate registration. Verify discovery without an SDK installation.
2. Register [`ctx.tool.hook("execute.before", ...)`](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/tool.ts#L51-L62) once. Match exactly `edit`, `write` and `patch`. Use [`ctx.location.directory`](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/schema/src/location.ts#L19-L27) for each decision. Leave other tools and inputs untouched. Do not intercept the broader edit permission or resolve message IDs.
3. Await the decision before returning. For either rejection, use the [before-execution error channel](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/plugin/hooks.ts#L23-L32) and verify that the host propagates the failure. For attached HEAD return unchanged. Preserve permission evaluation and existing approvals.
4. Capture the registered callback with a minimal typed fake context. Assert one registration, exact names, no Git calls on unrelated tools and no mutation of input. Simulate ordinary allow, ask and deny downstream. A rejected call must never reach the simulated writer even when the original decision was allow.

**Done when** both adapters agree on the shared cases or a client-specific gap is recorded. Keep missing, disabled, untrusted and incompatible integrations separate from an active guard refusing an edit.

## 3. Integrate and verify the repository

The [configuration validator](../../scripts/coding-environment/config.ts) checks the inactive checkout. Scratch fixtures verify the local plugin, hook event, matcher, launcher and failure policy and reject missing, linked or duplicate entries. The ordered OpenCode edit prompts already cover the executable guard sources. Keep these protections and unrelated grants intact during any later [activation and recovery](../operations/coding-environment.md#activation-and-recovery).

Include the new TypeScript files in [strict verification](../../tsconfig.verification.json). Cover `.codex/hooks.json` in [check selection](../../scripts/verification/selection.ts) and the affected [registry inputs](../../scripts/verification/registry-data.json). Test selection and invalidation on hook-only changes. Review actual subprocess, import and file effects under [script rules](../../scripts/AGENTS.md) before reconciling affected audit hashes. Never refresh them blindly or bypass a blocked check.

Run from the repository root after implementation under the [verification procedure](../local-testing.md#verification-entry-point). The first command reports additional affected checks. Resolve blocked or unmapped inputs and include applicable local checks in the final batch.

```powershell
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- run --check verify:coding-environment --check verify:tooling --check verify:input-evidence --check verify:ci-policy --check verify:docs
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
git diff --check
```

Review new files separately. Obtain [whole-scope independent review](../project-workflow.md#review) of enforcement, failure behavior, permission preservation and evidence. Record results below. No automatic commit or rollout.

## 4. Acceptance without model calls

### Offline sequence

Run these cases inside `verify:coding-environment`. Use a disposable repository with no remote, hooks or personal Git configuration. Seed one commit, matching task and retained `codex/*` refs, staged and unstaged changes and an unrelated untracked file. Snapshot index entries and scratch file contents before each invocation. Use equivalent valid inputs on fresh targets so an invalid patch cannot mimic a denial.

1. From a subdirectory, exercise each adapter attached, detached at the same revision, then reattached without resetting the adapter. Expect one downstream invocation, zero, then one. Repeat with misleading inherited Git variables and, only when authorized, a linked worktree opposite the primary checkout.
2. Cover create under a missing directory, modification and supported delete, move and multi-file patch cases. Use a recording writer in the fixture. Assert zero calls on rejection, unchanged contents and index, and no directory creation. On attached controls check only the intended effect and no extra prompt.
3. Check reads and synthetic Shell and worktree removal events without executing them. Check both rejection messages, malformed events, missing Git and adapter failures. Record any fail-open result separately. No change to unrelated permissions is acceptable.

### Native evidence by client

Only under separate acceptance authority, use isolated disposable copies, the exact runtime and existing local trust controls. Do not submit prompts, start model turns, call providers, install plugins globally or bypass trust. Stop the affected check if isolation or zero model calls cannot be established.

| Client | Readiness only | Required native evidence |
| --- | --- | --- |
| Codex Desktop | Use the bundled executable and [app-server `hooks/list`](https://developers.openai.com/codex/app-server/) for the scratch working directory. Check a single matching enabled and trusted definition. Record the actual host separately from CLI discovery. | A supported local invocation must dispatch `apply_patch` through the active client hook. Check explicit denial and a failing handler separately. Direct filesystem RPC, standalone patch execution and stdin replay do not qualify. |
| OpenCode | On an isolated authenticated loopback instance, query [`GET /api/plugin`](https://opencode.ai/docs/build/api/) with `location[directory]` set to the scratch location. Wait for discovery and check one active plugin ID. | Exercise each of `edit`, `write` and `patch` through actual native dispatch where available. Verify rejection reaches the caller before file mutation even for an ordinarily allowed edit. Direct callback execution does not qualify. |

No supported model-free native edit dispatcher was established during planning. If unavailable, leave that client or tool **pending** after readiness. Do not substitute another write API or a model experiment. When supported, repeat the offline sequence with real scratch targets in the same running client. Require ordered evidence of hook rejection before mutation and matching on-disk checks. A clean final diff alone cannot exclude transient writes.

## Phase 6.5B-2 · Isolated client loading · 21 December 2026

Each launch used a new local Git repository with no remote, a fresh client home and a restricted process environment. The initial runs used a synthetic commit. The project-trust check used an empty repository. Only reviewed guard files and the relevant project configuration were copied. No session, prompt, model turn, provider request, dependency installation or native edit was requested. These observations cover discovery only.

**OpenCode 2.4.3 — original adapter.** The executable reported ten paths under the temporary root, including configuration, data, cache, state and database. Each server listened on IPv4 loopback and rejected unauthenticated access with HTTP 401. Authenticated `GET /api/plugin` polls used the scratch `location[directory]`. With the project configuration and no local guard, the target ID was absent. Two independent launches with the discovery file and unchanged `plugins: []` each progressed from zero to one `family-ledger-git-write-guard`. The final response matched the scratch directory and identified the local guard file, `features.server: true` and `state.status: active`. No dependency artifacts were found. This establishes server plugin loading. Callback dispatch and error propagation remain untested.

**OpenCode 2.4.3 — revised adapter passed isolated loading.** Four fresh loopback servers used separate homes and temporary Git repositories without commits or remotes. Each reported ten isolated paths and rejected unauthenticated access with HTTP 401. The revised adapter (audit fingerprint prefix `86e2da0a6c7c`), its imports and registration helper matched the reviewed fingerprints. The project plugin list remained empty.

| Launch | Authenticated `GET /api/plugin` observations |
| --- | --- |
| Control without discovery file | Target absent in all 12 responses |
| Revised adapter, first run | Three initial absences, then nine consecutive active responses |
| Revised adapter, interrupted run | First authenticated request returned HTTP 503. The server was stopped and cleaned up. Cause undetermined. Excluded from successful observations. |
| Revised adapter, fresh retry | Three initial absences, then nine consecutive active responses |

All 36 HTTP 200 responses matched their requested scratch locations. Each active response contained exactly one `family-ledger-git-write-guard` with the expected local source path and `features.server: true`. The catalog reports plugin state only. It does not independently enumerate callbacks or exercise rejection. All four processes exited, ports were released and scratch directories were removed. No dependency artifacts were found. No Automation, model calls or native edits were used.

**Codex Desktop bundled 0.179.0-alpha.5.1 — discovery passed with project trust.** Before project trust, the control and registered runs returned an empty `hooks/list`. The registered run also emitted a separate `configWarning` requiring project trust.

With separate authorization, a fresh `CODEX_HOME/config.toml` trusted only the temporary Git repository. The bundled stdio app-server confirmed that home during initialization. The only subsequent query was `hooks/list` for the verified repository root. It returned one project command from the scratch `.codex/hooks.json`, with the exact launcher, `eventName: preToolUse`, `matcher: ^apply_patch$`, `async: false`, `timeoutSec: 6` and no warnings or errors.

The server reported both `enabled: true` and `trustStatus: untrusted`. No separate hook trust was granted. The response omitted `onFailure`, so host support for the configured `block` policy and its behavior on failure remain unverified. The process exited with code 0. The project-only trust file and hook registration were unchanged at shutdown and removed with the temporary environment.

**Recovery.** All launched servers exited. Each OpenCode port refused connections after shutdown. The temporary repositories, registrations and client homes were removed. The development checkout retained its original branch and HEAD with neither discovery file installed. No persistent client settings were changed.

**Remaining native acceptance.** Keep each tool pending for attached, detached and reattached dispatch, unavailable Git, handler failure, permission precedence and absence of partial or transient writes. The running Desktop session and ordinary OpenCode profile were outside this check.

## Phase 6.5B-2A · Isolated Codex Hook trust

Separate authorization covered one temporary Git repository and one reviewed project command in a new `CODEX_HOME`. The template, entry point and two imported files matched their reviewed audit fingerprints. After checking the source, event, matcher, exact launcher, synchronous mode and timeout, the fixture recorded the original hook key and `currentHash` once in the temporary user configuration under `hooks.state`. No trust bypass was used. The record stayed unchanged for all subsequent checks.

Seven fresh bundled `0.179.0-alpha.5.1` stdio app-server processes shared that scratch home and repository. Each confirmed the isolated home, listed exactly one enabled project hook with the same key and returned no list warnings or errors. Only initialization and `hooks/list` were used.

| Launch | Change since previous launch | Hash relative to original | Trust status |
| --- | --- | --- | --- |
| 1 | Project trust only | Original | `untrusted` |
| 2 | Approve only the reviewed definition | Same | `trusted` |
| 3 | Restart without changes | Same | `trusted` |
| 4 | Change timeout from 6 to 7 seconds | Different | `modified` |
| 5 | Restore 6 seconds | Same | `trusted` |
| 6 | Append a harmless comment to the external `codex-pre-tool-use.mts` only | Same | `trusted` |
| 7 | Restore the entry file byte for byte | Same | `trusted` |

**Maintenance.** Restart and exact restoration reused the original approval. Review a changed definition before approving it. The comment edit did not change the reported fingerprint. Continue reviewing the entry point and its imports through source review and effect audits. Hook trust alone provides no evidence of script integrity. This exercise did not test relocation or changes to executable logic.

**Recovery and limits.** All seven processes exited with code 0. The original registration and entry file were restored and checked before removing the temporary repository, home and trust record. No model calls, provider requests, native edits or dependency installs were made. Trust recognition through configuration passed. Desktop approval UI, live project activation, actual dispatch, write prevention and failure handling remain unverified.

## Phase 6.5B-3 · Native execution deferred

### OpenCode 2.4.3 source review

Reviewed [release 4e517ca](https://github.com/anomalyco/opencode/commit/4e517ca4987fd57daffef1b47dd16c31c165b114). No client was started for this review.

**Registration completion.** [Hook registration](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/registration.ts#L10-L13) returns a Promise. The [bridge](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/adapter.ts#L246-L250) resolves it after registration. The host [waits for the return value of setup](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/adapter.ts#L724-L729). The [local adapter](../../scripts/coding-environment/opencode-write-guard.ts) now awaits registration inside async setup. Setup resolves without a value on success and propagates the original registration error on failure. This adds one wait at initialization with no new dependency or work per edit.

The [offline fixture](../../scripts/coding-environment/write-guard-fixture.ts) delays registration until the next event loop turn. Before the fix, setup completed with zero callbacks instead of one. The success case requires exactly one registered callback when setup resolves and exercises it in the existing guard cases. A separate delayed rejection must reach the caller as the same error object. The Phase 6.5B-2 recheck confirmed isolated loading of this revision. Host handling of registration failure remains Pending.

**Dispatch order.** The [ordinary request path](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/tool.ts#L417-L457) passes the incoming tool name to `execute.before` before final alias resolution and execution. [Nested calls](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/tool.ts#L233-L265) also await the before event. The [callback bridge](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/adapter.ts#L265-L284) converts a rejection to a tool error, and the [hook loop](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/plugin/hooks.ts#L88-L95) awaits each callback. This supports stopping a matched call before the executor. Actual incoming names, error delivery and file effects remain unobserved. Coverage stays limited to `edit`, `write` and `patch`.

### Model-free interface limits

- **OpenCode.** The [tool list](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/adapter.ts#L566-L571) wraps the [individual executor](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/plugin/src/promise/adapter.ts#L254-L263). Calling it directly skips the request dispatcher. A separate [experimental automation endpoint](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/protocol/src/groups/automation.ts#L33-L43) supports a [model-free code action](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/schema/src/automation.ts#L102-L112). For eligible tools it [uses unattended permissions](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/automation/code.ts#L187-L246) and [routes calls through the before event](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/tool.ts#L464-L501). It requires a creating session and separate automation authority. Tool availability is unverified. This path cannot establish ordinary interactive approval behavior. No automation was enabled or scheduled.
- **Codex Desktop.** No supported model-free request for built-in `apply_patch` was identified in the [app-server protocol](https://learn.chatgpt.com/docs/app-server). Hook listing, filesystem RPC, MCP dispatch, approval replies and standalone patch execution cannot establish [native pre-tool dispatch](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/core/src/tools/registry.rs#L1201-L1220).

### Evidence and outstanding acceptance

| Evidence | What it establishes | Limit |
| --- | --- | --- |
| Source review | Expected registration and dispatch contracts | No runtime behavior observed |
| Offline fixtures | Decisions, simulated permissions and recording-writer effects | No native dispatch |
| Isolated client observations | Revised OpenCode adapter active and Codex definition trusted in scratch environments | No callback invocation or enforcement evidence |
| Native acceptance | **Pending** separately for Codex `apply_patch` and OpenCode `edit`, `write`, `patch` | No supported model-free equivalent of ordinary interactive dispatch established |

For each tool, retain Pending for attached, detached and reattached controls, rejection before any transient or partial mutation, preservation of allow, ask and deny, unavailable Git and host failure handling. Distinguish an explicit guard rejection from a skipped hook or unrelated denial. Codex Desktop approval UI and actual `onFailure: block` behavior, OpenCode registration failure handling and caller-visible errors, and real project activation remain unverified. Do not substitute a model trial or a broader interception mechanism.

### Remaining risks and resumption

| Risk | Consequence and response |
| --- | --- |
| Dispatch, trust or registration fails | A missing, skipped or untrusted hook can leave edits unprotected. Verify the actual tool name, callback invocation and caller-visible rejection before relying on a client. Retain the unexplained OpenCode HTTP 503 alongside the two successful loads. |
| Handler or Git failure | A client may continue after handler failure. Test explicit denial, unavailable Git and handler failure separately. An unrelated permission denial cannot establish a guard block. |
| Executable source changes | The Codex comment-only edit left trust unchanged. Review the launcher, entry file and imports and recheck effect fingerprints even if trust persists. |
| Checkout or writer changes | A branch switch after the probe remains possible. Shell, MCP, external editors and cross-checkout operations are outside coverage. Continue existing workflow safeguards. |

Use the [roadmap triggers](../roadmaps/ai-native-workflow-optimization.md#when-to-revisit-phase-65b) to reconsider feasibility. Resume experiments only with a suitable path and separate authorization. Keep the affected client inactive until its [native evidence](#native-evidence-by-client) and [activation conditions](../operations/coding-environment.md#activation-and-recovery) are satisfied.

## Results and exit criteria

The checkout remains inactive by request. The [registration helper](../../scripts/coding-environment/guard-registration.ts) binds a reviewed entry URL at registration instead of searching untrusted working directories for executable code. This avoids another subprocess and requires rebinding after a move. Only scratch fixtures materialize the discovery files. The [runbook](../operations/coding-environment.md#detached-head-edit-guard) owns adoption and recovery.

One synchronous Git process per covered edit, plus Node startup for Codex, buys a fresh decision without dependencies, persistent state, model calls or recurring approval for ordinary edits. The Git timeout is two seconds. The proposed host timeout is six seconds. Codex rejects events over 4 MiB. Maintain the two narrow client contracts and retest after runtime changes. Tool dispatch, trust, hook failure handling and a checkout switch after the probe remain risks.

Independent L2 review covered the shared probe, adapters, permissions, registration and offline evidence. Review found the Codex fixture used the wrong field and accepted an empty tool input. Aligned validation and fixtures with [the target command field](https://github.com/openai/codex/blob/rust-v0.179.0-alpha.5.1/codex-rs/core/src/tools/handlers/apply_patch.rs#L351-L355). Added missing Git and inherited override cases. The offline phase used no linked worktree or native client.

| Evidence | Status |
| --- | --- |
| Shared decision and adapters on Windows, Node 24.14.0 | Passed offline. Codex command replay and OpenCode captured callback only. |
| Independent L2 review | Independent re-review confirmed registration ordering, propagation of the original error, unchanged tool scope and both audit fingerprints. No blocking findings remained. |
| Original implementation | All 75 audited local checks, lint, typecheck, build and diff checks passed before the registration fix. |
| Registration fix recheck | The changed-path plan reported no blocked checks or unmapped paths. All 75 local checks passed again, including delayed registration success and rejection in `verify:coding-environment`. Lint, typecheck, build and diff checks passed. |
| Codex Desktop bundled 0.179.0-alpha.5.1 | Isolated discovery and configuration-based trust checks passed. Desktop approval UI, failure handling and native `apply_patch` Pending. |
| OpenCode 2.4.3 | Revised adapter loaded in two isolated runs. Host failure handling and native `edit`, `write` and `patch` individually Pending. |

The scratch sequence used task and retained Codex branches at the same revision with staged, unstaged and untracked work. Each patch adapter exercised create, update, delete, move and multi-file operations. OpenCode write exercised create and edit exercised update. All 12 detached cases rejected before the recording writer, with unchanged files, directories and index entries. All 24 attached controls reached the allowed writer exactly once with only the intended effects. Simulated ask and deny remained unchanged. No native writer was exercised.

Negative controls covered invalid events, malformed Git results, signals, missing Git, misleading Git overrides, missing entry and timeout. A failed launcher is distinct from a JSON denial. The host response to launcher failure remains unverified. The initial sandbox denied a temporary hard link. The complete local batch passed outside that sandbox with the existing offline Corepack cache. No client trust or personal settings changed.

Accept only observed paths with zero detached mutations, zero unnecessary attached blocks and unchanged permission behavior. Stop adoption of an affected path on a false pass, permission regression or unverified native enforcement. Revisit the design before adding a permanent harness, dependency or recurring prompt.
