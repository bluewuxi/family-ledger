# Agent Tooling and CI Performance Implementation Plan

**Status:** Implemented and delivered to TEST at source commit 9ff2c3d4c639b9c0889a17c478ca12ef66c55ad0. Full hosted CI and automatic publication/live verification passed; see the [delivery record](../releases/2026-12-03-agent-tooling-and-ci-performance-test.md).
**Created:** 2026-12-03 (Pacific/Auckland).
**Goal:** Reduce redundant verification and CI work while preserving conservative evidence, authorization and agent/client/model independence.
**Architecture:** Extend the existing audited runner and portable handoff utility; separate full workspace review from bounded per-check input currency, batch local checks and select reduced CI only for an explicit narrative allowlist.
**Governing sources:** [Project rules](../../AGENTS.md), [Project Workflow](../project-workflow.md), [verification and effects](../local-testing.md#verification-entry-point), [coding environment operations](../operations/coding-environment.md), [model-agnostic design](../specs/2026-12-01-model-agnostic-coding-environment-design.md) and [TEST contract](../test-auto-deployment.md).

## Scope and authorization

The implementation request authorized local changes, validation, measurement, documentation and review. The subsequent push/deploy request authorizes issue/Refs commits, test pushes and configured automatic TEST delivery verification under [issue #146](https://github.com/bluewuxi/family-ledger/issues/146). Workflow dispatch, repository settings, migrations, shared-data writes and manual deployment remain excluded. Work stayed in the existing `test` checkout at `6c1970cb220f5afb3088d750f799ff1f7e47380d`, with an empty index. The initial uncommitted plan and documentation-map link belonged to this task and were retained and consolidated.

Application/UI behavior, financial calculations, schemas, ledger data, AWS resources, deployment classification, user-profile settings, client configuration and provider/model settings are unchanged. All Git/task/process fixtures and benchmark outputs are synthetic or local; no shared TEST writes occurred. No branch/worktree was created; authorized delivery uses the existing test branch.

## Final design

The bounded approach was chosen over a general dependency graph, persistent result cache or parallel scheduler. It removes known duplicate work while keeping conservative fallbacks and independent effect review. No new service, framework, model integration or parallel execution is introduced.

### Runner and compilation

`verify:tooling` retains compilation plus fixtures. `verify:tooling-fixtures` runs the same body after root typecheck. Ordinary CLI `run` relies on one fresh authoritative whole-registry validation in `runChecks`; `list` and `plan` retain validation. Selection is deduplicated, exact executable metadata is checked before children, and separate processes retain the filtered environment, fixed argument arrays, timeout/cancellation and fail-fast/not-run outcomes.

Full CI runs lint/typecheck/build and docs fixtures, then one runner selection containing CI-policy, tooling-fixtures, input-evidence, docs, coding-environment and the unchanged 15-check core. Deployment's own compiler/fixtures remain intact. Source review establishes the ordinary preflight validation count; focused fixtures cover exact/forged selections, deduplication, stale guards, missing tools and process lifecycle. No test-only validation override was added to production execution.

### Bounded input currency

Registry v2 adds version-1 explicit `files`/`trees` definitions; v1 registries retain whole-workspace behavior and unknown versions fail. Only tooling-fixtures and coding-environment initially opt in. Their deliberately broad inventories include source/import/discovery trees, runtime-opened workflow/configuration files, all registry effect guards/contracts, applicable instructions and package/lock/compiler configuration. The CI policy's TEST contract is included in its governing metadata. Business checks do not receive scoped definitions.

[captureCheckInputs](../../scripts/verification/inputs.ts) returns version-1 discriminated `scoped` or `workspace` snapshots. Scoped evidence includes definition identity, canonical path/actual-byte hashes, relevant index identity, HEAD/branch and Node/platform/architecture. Directory membership includes additions/deletions. Unknown/private/unsafe/missing inputs force conservative fallback or rejection; stale global effect guards independently block capture/execution. Client/provider/model labels never enter hashing or selection.

The full WorkspaceState fingerprint, ownership and immutable v1 baseline remain separate. A known unrelated narrative edit may leave an eligible check current while the task stays `review-required`. Required source reading, whole-scope/independent review, final checks and operator authority remain separate obligations.

### Actual-run evidence and compatible handoffs

Optional `verify:checks -- run ... --task <existing-id>` records actual outcomes under ignored `.local/coding-environment/tasks/<id>/checks/<uuid>.json`. It never starts/expands a task or skips an explicitly requested check. Bounded atomic records contain command/definition identity, original workspace identity, before/after inputs when started, runtime and timestamp. Failed, blocked, not-run or input-drift runs cannot establish current successful proof. Records contain no child output, source bodies, environment values or credentials.

Explicit v2 briefs add `inputEvidenceRef`; v2 handoffs retain the unchanged v1 baseline. Inspection adds per-check `current | stale | unsupported` currency/reasons while preserving full task drift and original run fingerprints. Missing/malformed/cross-task/cross-check/mismatched/linked/oversized evidence is rejected. Old/unregistered checks and missing scoped coverage retain whole-workspace fallback. Unknown fields cannot narrow dependencies. [Shared local-record primitives](../../scripts/coding-environment/records.ts) avoid circular imports and sanitize JSON parse failures, whose native diagnostics could otherwise quote private fragments. Existing v1 CLI/artifacts remain usable without conversion; local records remain untrusted metadata.

### Conservative CI selection

The existing always-triggered `build` job and deployment dependencies remain stable. The validation action defaults to `full`; CI explicitly selects `auto` after locked dependency setup and complete-history checkout. Classification uses Git argument arrays and NUL records: push before/after, or PR merge-base/head plus the actual checked-out merge result against its first parent. No event data is interpolated into shell text.

Only a complete nonempty set of `README.md`, `docs/README.md`, or Markdown beneath `docs/plans/` and `docs/releases/` can select documentation mode. Private/unsafe paths, every AGENTS.md spelling/case alias, maintained contracts, skills/commands, configuration/code, mixed/unknown/empty sets, uncertain history/events and manual validation use full or fail. Both lanes run CI-policy and docs fixtures plus reviewed docs/registry checks. Missing/invalid classification cannot omit full stages; failures/cancellation do not fabricate successful dependent checks. Omitted code stages are explicitly summarized as not run.

Deployment's independent `docsOnly` classifier and all automatic TEST gates are unchanged. Manual validation stays full. Reduced CI is not evidence that code suites ran or that publication should be skipped.

## Completed execution

| Task | Result and evidence |
| --- | --- |
| 1. Baseline and pure policy | Five baseline repetitions; allowlist/unsafe/mixed/rename/deletion and disposable Git/event fixtures; policy passed before CI skips were enabled |
| 2. Duplicate work | Standalone compile retained, fixture alias added, redundant CLI audit removed and full runner batching verified; tooling/policy/coding-environment/deployment passed |
| 3. Input snapshots | Registry v1/v2 compatibility, broad inventories, actual-byte/index/instruction/config/private/link/fallback cases passed |
| 4. Run evidence/handoff | Actual pass/fail/blocked/not-run evidence, before/after drift, mismatch/tamper/size/link/unknown-version rejection and retained v1 fixtures passed |
| 5. CI lane | Parsed YAML checks verify full/default/auto selection, exact mandatory selection, stable job/dependencies, full/documentation/missing/invalid outputs and failure/cancellation gates; event history/merge/forced/shallow cases passed |
| 6. Validation and review | Root checks, 21 combined reviewed checks, final five-run measurements, documentation/diff review and one independent whole-scope review completed locally |

The focused `verify:input-evidence` check was added separately for readable snapshot/evidence coverage and included in full CI, without changing core membership. Independent review identified acceptance-coverage gaps, not a confirmed implementation defect. Added regressions cover a narrative file promoted to an input/contract, attempted v2 narrowing/cross-check substitution, saved currency after index/HEAD/runtime drift, and zero children for stale/forged/forbidden `--task` selections. The author also reproduced and fixed case-insensitive instruction aliases and private JSON diagnostic fragments. Each correction was observed RED to GREEN; the final full suite passed. No material finding remains unresolved.

## Measurements

Windows NT 10.0.26300.0, Node v24.14.0, Corepack/pnpm 9.15.4, same checkout and existing locked dependencies. Each final row uses five repetitions, serially in the same command order as the baseline. Dependency installation/cold setup was not timed; runs used existing dependencies and warm/incremental artifacts. Additional pre-final measurements were retained separately and are not substituted for the final series. Raw sanitized durations and logs remain in ignored `.local/agent-tooling-performance/` (`baseline.json`, `after.json`, `final.json`).

| Command group | Baseline median (min–max), seconds | Final median (min–max), seconds |
| --- | --- | --- |
| Registry planning | 0.852 (0.832–1.015) | 0.770 (0.756–0.854) |
| Combined coding-environment/docs | 11.671 (10.957–12.010) | 10.278 (10.239–10.500) |
| Coding-environment alone | 11.015 (10.711–12.199) | 9.895 (9.863–10.012) |
| Docs alone | 1.447 (1.430–1.687) | 1.160 (1.151–1.174) |
| Root typecheck | 7.029 (6.324–7.905) | 6.463 (6.249–6.533) |
| Standalone tooling | 11.780 (11.118–12.490) | 11.030 (10.934–11.217) |
| Fixture-only tooling | Not present | 4.982 (4.954–5.005) |
| Coding-environment with scoped evidence | Not present | 14.006 (13.682–14.069) |
| Separate coding-environment/docs pair (sum per repetition) | 12.541 (12.147–13.886) | 11.058 (11.022–11.172) |

All five final opt-in runs captured stable scoped before/after snapshots (554 inputs each). Median evidence-capture overhead versus the same no-flag check was 4.111 seconds, measured separately. Pre-final workspace-fallback captures are retained only as historical measurements. Warm filesystem/incremental effects and added fixture coverage limit wall-time attribution; no material no-flag regression was observed in this final series.

Structural counts are source/fixture evidence, not hosted timing: verification-project compiles in full CI are 2 to 1; authoritative ordinary runner preflight audit passes are 2 to 1 per CLI run (excluding fixture-internal tests and opt-in before/after effect checks). Combining the coding-environment/docs pair uses one runner invocation rather than two while preserving its two isolated child stages. Standalone tooling retains its two stages; the fixture alias has one. The fixed core retains 15 IDs; full CI adds policy/evidence coverage. New regression coverage also costs time, so no net hosted full-CI speedup, billed-token/model-cost reduction or application-latency improvement is claimed.

## Final validation and review

Passed on the final executable state:

- `corepack pnpm lint`
- `corepack pnpm typecheck`
- `corepack pnpm build`
- `corepack pnpm verify:checks -- run --check verify:input-evidence --check verify:ci-policy --check verify:tooling --check verify:coding-environment --check verify:docs --check verify:docs-tests --profile core` (21 check IDs, including deployment and all 15 core checks)
- Five final repetitions of registry planning, combined/separate coding-environment/docs, root typecheck, standalone tooling, fixture-only tooling and opt-in actual-run evidence
- Maintained documentation/links/anchors, full starting-HEAD/working/index/new-file review and `git diff --check`

Review explicitly covered new applicable dependencies/contracts, narrowing/mismatched evidence, scoped currency with task drift, current-input/stale-effect guards and uncertain CI discovery. Root AGENTS.md and scripts/AGENTS.md plus all owning contracts were included. Source-inspected validation counts supplement the focused process/selection tests; no production validation bypass or new test framework was introduced. Hosted Ubuntu/Node 22 full-mode execution passed separately in the linked delivery record. Native/client behavior and any hosted speedup are not inferred from local timings.

## Completion and remaining external acceptance

Implementation: complete locally, including the independent review fix pass and measurements. Validated changes were committed and delivered from `test` under issue #146.

Deployment: passed through configured automation for source commit 9ff2c3d4c639b9c0889a17c478ca12ef66c55ad0 in CI run 47031919164; see exact source/run/artifact evidence in the [delivery record](../releases/2026-12-03-agent-tooling-and-ci-performance-test.md). Read-only preflight verified existing build/deployment job identity and repository gate configuration without modification. No probe push, manual deployment, branch-protection change or gate bypass occurred.

Native runtime acceptance: not performed; historical Codex/OpenCode acceptance is not extended to v2. No client/provider/model configuration or runtime was inspected or changed.

Product visual acceptance: not applicable; no product UI changed. Current TEST data retains production-level protection.

Recovery remains conservative: the action's full default can be retained/reselected without converting task artifacts; v1 records remain supported. Any future source revert/push or operator action follows its own authorization.
