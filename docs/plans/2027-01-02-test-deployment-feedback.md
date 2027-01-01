# TEST deployment feedback implementation plan

**Status:** Implemented locally for phases 1 and 2 (2027-01-02, Pacific/Auckland). Phases 3 and 4 remain deferred pending hosted measurements. Track phase 5 qualification on [#174](https://github.com/bluewuxi/family-ledger/issues/174). PROD remains untouched.

**Tracking:** [#174](https://github.com/bluewuxi/family-ledger/issues/174) · [Design](../specs/2027-01-02-test-deployment-feedback-design.md) · [TEST contract](../test-auto-deployment.md#release-contract) · [Verification contract](../local-testing.md#verification-entry-point)

**Starting point:** Local `task/test-deployment-feedback` from `main` at `e0a3b08b75b2fc02f631cb2bd0fd45c0f985b3d8`. Refresh the integration delta against TEST before delivery. TEST delivery includes only the two TEST runtime digest updates as independent configuration changes. The operator authorized a clean Windows checkout for #174 with exact Git blob and LF verification, independent digest checks and admission testing before configuration changes.

## Goal and boundaries

Reduce time to the first actionable AWS deployment error and to an accepted TEST release. Remove repeated validation and measure the remaining critical path before considering test pruning or artifact transfer. Keep the existing GitHub Actions and reviewed verification runner. No product changes, database operations, manual publication, automated recovery, PROD rollout or changes to local code completion requirements. Retain [PROD's current route](../prod-auto-deployment.md#release-route) as a regression constraint.

## Baseline and measurement

The following durations are minutes and seconds from GitHub Actions job and step timestamps on 2026-12-31 UTC. All three [#173 attempts](../releases/2026-12-31-test-runtime-node26.md) used different commits.

| Run and SHA | Queue and gaps | CI build job | Second validation job | Preparation job | Publisher job | First visible error | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [52899317829](https://github.com/bluewuxi/family-ledger/actions/runs/52899317829) bed01f6 | 0:08 | 2:13 | 2:35 | 2:01 | Skipped | 6:53 | 6:57 |
| [52902475459](https://github.com/bluewuxi/family-ledger/actions/runs/52902475459) 53ec97b | 0:09 | 1:49 | 1:49 | 1:59 | Skipped | 5:41 | 5:46 |
| [52904620127](https://github.com/bluewuxi/family-ledger/actions/runs/52904620127) be1eb6c | 0:14 | 2:25 | 2:05 | 3:58 | 6:30 | None | 15:12 |

Within the successful run the two root builds took 12s and 10s. The publisher spent 54s on setup and build including a 30s root build, 5m32s in the publish command and 4s finishing. Its preparation command took 3m36s. Historical logs cannot separate preview, mutation and verification inside those commands. Preserve those unknowns. The first two errors were generic stage stops, with causes established during diagnosis. The three runs consumed 27m55s of elapsed workflow time over a 58m30s incident window. Removing only the second jobs projects 6m29s saved across the runs and 13m07s for the successful run, before any new overhead.

Measure from workflow creation to the first safe diagnostic identifying the failed prerequisite and corrective action, and separately to accepted release and workflow completion. For reruns use attempt start and report any earlier waiting separately. Report initial queue, inter-job gaps and teardown separately where timestamps permit. Compare like events, dependency versions, runner image, cache state, change scope and AWS operations. Record setup, individual checks, artifact bytes and transfer time, preview, publication, verification, critical path and total runner time. Distinguish estimates, synthetic timings and live observations. Do not attribute skipped runtime changes to pipeline speedups.

Report live-only failure latency separately. Targets are under 60s for deterministic preflight errors and 10–12 minutes or faster for a comparable runtime release. Explain missed or unmeasurable targets. Require measured feedback improvement and successful TEST qualification even if no comparable runtime transition is available.

## Decision gates

The thresholds below are proposals. No net savings have been demonstrated yet. Assess phases 3 and 4 using existing evidence first. If timings are unavailable, qualify phases 1 and 2 through phase 5 and revisit the decisions when enough data exists. For each decision collect at least three comparable hosted observations per candidate change class using authorized runs. Separate ordinary pushes with unchanged runtime, runtime transitions and retries. Compare serial and optimized paths with matching inputs on the same runner class. Use median critical-path savings, include added startup and verification costs and retain individual timings. Use representative offline or credential-free paired trials for candidate optimizations before enabling them. Do not create extra live releases to collect samples.

| Decision | Screen before prototyping | Enable only with evidence |
| --- | --- | --- |
| Phase 3, per change class | At least 30s median remaining avoidable regression work on the critical path after batching and safe concurrency | At least 20s median net saving including selection and evidence lookup, reviewed coverage, reliable full-run proof and no unexplained misses |
| Phase 4, independent of phase 3 | More than 60s median avoidable publisher build and bundling time after trimming unused work | At least 30s median net saving including producer work, transfer, validation and reconstruction, with equivalence and provenance proven |

If measurements are missing, inconclusive or below threshold, record **deferred**, the observed values or gap, and the condition for reconsideration. Retain full validation and a fresh publisher build for the respective deferred options. Proceed to phase 5 in either case. The historical 30s publisher root build alone does not justify transfer. A 13m07s projection still needs another 67s to reach 12 minutes. The 9m08s combined preparation and publish commands include AWS waits and verification, so measure their components before attributing savings.

## Work sequence

### Phase 1 — Instrument and eliminate repeated validation

- [x] Capture the current job graph and failing wiring fixtures in `scripts/verify-ci-policy.ts`. Cover allowed TEST push, disabled automation, eligible skips, manual dispatch, PR, main, missing outputs, wrong caller or SHA, failed checks and cancellation.
- [x] In `.github/workflows/ci.yml`, `.github/actions/validate/action.yml` and `.github/workflows/deploy-fl-test.yml`, retain the required build job and full suite initially. Implement the [caller and callee checks](../specs/2027-01-02-test-deployment-feedback-design.md#1-measure-and-validate-once) using explicit build success in CI and declared workflow inputs. Reject wrong workflow ref even on a TEST push. Remove the second default-full CLI startup for this path while retaining the callee's independent deployment check. Verify the caller and independent classification in TEST. Make dispatch run full validation locally to the workflow. Preserve preparation prerequisites, concurrency, cancellation behavior and the pinned reusable workflow.
- [x] Time unpinned CI and publisher stages first. In `scripts/fl-rebuild/delivery.ts` capture the failing operation before the generic catch replaces the error. Pass an allowlisted typed phase and reason to the TEST wrapper, mapping unknowns to a safe fallback. Preserve first cause during status-write or cleanup failure, report uncertain lock state separately, and test redaction with synthetic provider errors. Keep PROD behavior unchanged.
- [x] Report the pinned preparation job's outer duration and outcome only until finer timings are available. The caller pins `prepare-test-runtime.yml@942d099a648237e9b551cfd6f32161c6a7054b27`. Changes to that workflow or `scripts/fl-rebuild/test-runtime-ci.ts` require a separate authorized rotation of `TestRuntimeToolSha`, `FL_TEST_RUNTIME_TOOL_SHA` and caller pin. At the next justified rotation evaluate pnpm store caching against install time and trusted cache isolation. Keep frozen install and ignored lifecycle scripts. No rotation solely for timings or cache.
- [x] Use existing per-check `durationMs` in `scripts/verification/runner.ts`. Keep serial execution by default; local serial measurements recorded below show `verify:deployment` (37.2s) and `verify:auth` (16.7s) dominate the 15-check core suite. Defer 2-worker runner concurrency until hosted Phase 1 timings show remaining avoidable serial overhead warrants it.
- [x] Compare `verify:deployment` in the core profile with root typecheck. Inspect effective file lists and flags in `tsconfig.deployment.json` and `tsconfig.verification.json`, including legacy scripts, path aliases and extension handling. Keep standalone compilation (6 legacy scripts absent from `tsconfig.verification.json` and distinct `allowImportingTsExtensions` flag).
- [x] Check current head before SAM setup and build. Keep protected approval comparisons inside the trusted publisher before packaging. Compare a clean shared plus web publisher build against root build (17.0s vs 28.8s locally; 45/45 `apps/web/dist` files SHA-256 identical; `esbuild` consumes `.ts` source entries directly). Keep the CI root build.
- [x] Measure `scripts/fl-rebuild/publish-web.ts` uploads and `verifyStatic` in `scripts/deploy-fl-ci.ts` via TEST-only `PhaseTimer` instrumentation (`web-upload`, `web-invalidation`, `web-verify-static`, `web-verify-runtime`). Retain serial ordering until hosted measurements show material savings.
- [x] **Exit** — proved in `verify:ci-policy` wiring fixtures that an automatic TEST code push runs exactly one full suite, standalone dispatch runs full validation locally, and skips/failed validation issue zero credentials. Main and PR behavior unchanged.

### Phase 2 — Surface deployment failures early

Depends on phase 1 evidence and event boundaries.

- [x] Extend `scripts/fl-rebuild/release-verification.ts` and existing `verify:fl-targets`, `verify:fl-resources` and `verify:fl-delivery` coverage. Reuse `scripts/fl-rebuild/release-manifest.ts` and `scripts/fl-rebuild/test-infrastructure.ts`. Split cheap, source-only checks (`verify:ci-policy`, `verify:fl-targets`, `verify:fl-resources`, `verify:fl-delivery`) ahead of `lint`/`typecheck`/`build` in `.github/actions/validate/action.yml`, executing each obligation once under the audited runner.
- [x] Reproduce the missing runtime-template read grant with synthetic roles and the exact scoped operations from the #173 repair (`TestRuntimeDeliveryRole` `s3:GetObject`/`s3:PutObject`, `TestRuntimeExecutionRole` `iam:GetRole` on 4 TEST roles and `iam:PassRole` on 3 Lambda roles). Exercise the complete twelve-change preview (6 Lambda `Runtime` updates, 5 `AWS::Scheduler::Schedule` dynamic `Target` reevaluations, and 1 `Custom::ProjectLogRetention` conditional `ServiceToken` reevaluation) and reject altered tokens, foreign identities, added resources and unrelated replacements.
- [x] Check source controls and expected manifest shape before building. Keep AWS reads in the existing trusted jobs. No new reader role.
- [x] **Exit** — known invalid source and #173 IAM/preview regressions fail in preflight before `lint`/`typecheck`/`build`, the hosted summary identifies the failing check and phase, and real previews still require validated inputs and the lock. Hosted ordinary-preparation overhead and live-only failure latency will be recorded during Phase 5 qualification.

### Phase 3 — Select applicable checks

**Conditional.** Apply the [phase 3 gate](#decision-gates) first. If deferred, skip this section's implementation tasks and record the decision. No anchor storage or shadow selection is needed for deferral.

- [ ] Extend `scripts/verification/ci-changes.ts`, `ci-policy.ts` and `ci-cli.ts` in that directory. Preserve lightweight discovery before install. First establish an independently verifiable [full-suite receipt](../specs/2027-01-02-test-deployment-feedback-design.md#3-select-deterministic-validation) and review any permission change. Ordinary run metadata cannot distinguish full, pruned and documentation successes. Test forged, missing, expired and mismatched receipts. Use bounded lookup with full fallback. Do not store a mutable approval in a cache. Keep deployment eligibility independent.
- [ ] Map each full-suite obligation to reviewed inputs and consumers using `scripts/verification/registry-data.json`, `registry.ts` and `inputs.ts`. Include generated inputs, global configuration and changed test helpers. Audit new imports and fingerprints. Compute a stable union of check IDs and reasons per the [selection rules](../specs/2027-01-02-test-deployment-feedback-design.md#3-select-deterministic-validation). Keep baseline checks separate from optional regressions. Verify the selected IDs actually completed.
- [ ] Test instructions, IAM, templates, workflow controls, web, API, jobs, mixed changes, renames, deletions, failed predecessor, invalid evidence, unknown inputs and stale audits. Demonstrate IAM-only selection excludes unrelated spending and investment fixtures when coverage is proven. Adding a runtime or shared dependency change must restore full validation.
- [ ] Run selection in reporting mode against the full suite for each proposed category. Inject representative synthetic failures into affected consumers and verify selection catches them. Compare selected IDs with reviewed expected sets and observed failures. Require zero unexplained omissions before enabling a category. Leave uncovered categories full. Keep runner audit failures blocking.
- [ ] Compare compiler inputs, emitted outputs and diagnostics. Preserve the existing `verify:tooling-fixtures` reuse after root typecheck. Remove additional compilation only with equivalence evidence.
- [ ] **Exit** — demonstrate a smaller executed suite on a covered narrow change, full fallback on uncertain changes and unchanged deployment eligibility. Record the coverage matrix, invocation counts, timings and remaining full categories here.

### Phase 4 — Build once and retry safely

**Conditional.** Apply the [phase 4 gate](#decision-gates) independently after phases 1–2. If deferred, keep failed-job retries with reconciliation, fresh publisher builds and repeated live checks. Skip the transfer tasks. Phase 3 is optional.

- [ ] Use `scripts/deployment-build.ts` to produce Lambda bundles in the unprivileged build alongside `apps/web/dist`. The generated template contains runner-local absolute `CodeUri` values. Transfer only allowlisted payloads and relative manifest entries. Reconstruct paths under a fresh verified directory from the checked-out template and validate handlers, build metadata and file hashes. Compare web bytes and Lambda contents with clean builds. Vary synthetic `VITE_*` values and scan for target-specific values. Require environment-neutral output and inject `config.json` only at publication.
- [ ] Pin reviewed artifact actions and define the producer outputs and retention window in CI. Pass producer ID and attempt, immutable artifact ID and expected digest from successful CI job outputs via guarded `workflow_call` inputs. Bind the per-file manifest to that digest. No new GitHub API lookup is assumed. Validate before extraction or consumption as applicable. Benchmark upload and download against rebuilding. Keep the existing build path until the transfer is safe and beneficial.
- [ ] Update the TEST consumer in `scripts/deploy-fl-test-ci.ts` and `scripts/deploy-fl-ci.ts`. Preserve dispatch's fresh build, protected configuration generation, SAM validation and packaging, final digest, live change-set checks and end-to-end verification. No artifact-supplied scripts, configuration or workflow instructions may execute on the runner.
- [ ] Test same-run failed-job retries, changed SHA, wrong producer, expired artifact, altered bytes, duplicate paths, traversal, symlinks, stale lock, drift and uncertain prior mutation. Missing evidence requires a fresh producer. A mismatch or unknown live outcome stops for investigation.
- [ ] **Exit** — show a successful producer reused without rebuilding on an eligible retry, with live checks repeated and no new trust in candidate code. Record artifact size, retention, provenance tests and net time here.

### Phase 5 — Qualify the TEST route

Depends on phases 1–2, recorded decisions and results for any enabled optional work, applicable independent review, explicit TEST delivery authority and any separately authorized operator steps.

- [ ] Update the [contract owners](../specs/2027-01-02-test-deployment-feedback-design.md#contract-impact) with their corresponding implementation changes. Review manifest differences, the installed tool pin, approvals, current TEST head and active automation against [runtime bootstrap](../operations/fl-test-rebuild.md#test-runtime-bootstrap) and the #173 receipt. Resolve stale staged wording. Prepare exact registration, rotation, recovery and rollback scope if needed. Never replay historical bootstrap or relax manifest checks.
- [ ] Under [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), qualify the integrated SHA through the configured TEST route. Use isolated historical fault fixtures for failure comparisons. Demonstrate retry behavior with a controlled non-mutating fixture or an authorized eligible retry. Distinguish simulated from hosted evidence. No deliberate production-like outage.
- [ ] Verify exact head, target, migration and infrastructure approvals, inspected change set, functions and schedules, restored code role, static assets and content types, runtime configuration, health, private denial, accepted SHA and digest, quiescence and absent lock. A skip cannot establish publication. On failure preserve diagnostics, stop and reconcile under the owner procedure. No manual substitute.
- [ ] **Exit** — compare measured results with the baseline by phase, report any gaps and link authoritative Actions attempts from #174. Keep required operational receipts under [release evidence](../operations/project-workflow-procedures.md#finding-release-evidence). Stop at TEST. Isolate TEST-specific behavior and inventory changes to both manifest digests. Even TEST workflow files are hashed for PROD. Before future main integration, separately authorize, verify and register the exact changed PROD delivery approval. An old approval will block publication. No PROD registration, integration or rollout in this plan.

## Verification and review

For these two draft documents run the offline documentation check and inspect both new files for meaning, links and whitespace. For future executable changes run the following from the root after reviewing [command effects](../local-testing.md#command-effects). Use focused subsets while iterating and the full final batch for implementation.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:docs-tests
corepack pnpm verify:checks -- run --check verify:ci-policy --check verify:tooling-fixtures --check verify:input-evidence --check verify:docs --check verify:coding-environment --check verify:fl-targets --check verify:fl-resources --check verify:fl-delivery --profile core
git diff --check
```

Review all changes since the recorded base including untracked files. Require independent whole-scope review of L2 enforcement changes and L3 identity, trust or live infrastructure effects under [project review](../project-workflow.md#review). Resolve material findings and recheck affected inputs before delivery. Keep implementation, local validation, review, deployment and UI acceptance separate. No UI changes are planned. Retain real-login and five-viewport requirements if that scope changes.

## Evidence record

The supplied independent draft review identified repeat validation, compiler overlap, publisher setup order, caller trust, manifest impact and potential concurrency gains. The revised sequence prioritizes measured simplification. It retains independent live checks and treats parallelism as an experiment because fixture isolation and publication ordering are material.

**Local Phase 1–2 implementation evidence (2027-01-02, `task/test-deployment-feedback`):**
- **Trimmed publisher build parity:** `corepack pnpm --filter @family-ledger/shared build && corepack pnpm --filter @family-ledger/web build` completed in `17,018 ms` vs `28,791 ms` for full `corepack pnpm build` (`~41%` faster locally), with `45/45` `apps/web/dist` files SHA-256 identical.
- **Compiler overlap audit (`verify:deployment` vs root `typecheck`):** `tsconfig.deployment.json` includes 6 legacy scripts absent from `tsconfig.verification.json` (`scripts/deployment-*.ts`, `scripts/deploy-test-ci.ts`, `scripts/deploy-aws.ts`, `scripts/bootstrap-test-deployment.ts`, `scripts/register-test-deployment.ts`, `scripts/verify-deployment.ts`) and omits `allowImportingTsExtensions`. Standalone `verify:deployment` compilation is retained.
- **Local serial `verify:checks` timings:** 15 core checks + `verify:ci-policy` passed (`verify:deployment` `37,247 ms`, `verify:auth` `16,676 ms`, `verify:ci-policy` `9,185 ms`, `verify:api-health` `4,599 ms`, remaining 12 core checks `~13.8 s` combined).
- **Conditional gates:** Phase 3 (selective regression pruning) and Phase 4 (cross-job artifact transfer) are **deferred** pending at least three comparable hosted Phase 1–2 TEST runs meeting the decision-gate thresholds.
- **Independent review disposition (2027-01-02, Codex review):** Approved after focused follow-up on all six findings and the remaining timing and setup failure paths.
  - **H1:** `emit-test-evidence` now derives `completed_checks` strictly from observed passing step outcomes and runner JSON reports (`deriveCompletedTestChecks`), rejecting skipped, missing, failed, or duplicate checks, with negative fixtures in `scripts/verify-ci-policy.ts`.
  - **H2:** `releaseCode` sets `lockState: "retained-uncertain"` before lock acquisition begins and instruments `unlock()` as an explicit `lock-release` phase (`lock-release-failed`), with regression fixtures for both lock-acquisition readback failure and post-publication unlock failure.
  - **M1:** Added `test_fast_feedback` (default `'false'`) to `.github/actions/validate/action.yml` so PRs, `main`, `deploy-fl-prod.yml`, and `workflow_dispatch` retain the original single combined runner and zero TEST-only evidence/timing overhead.
  - **M2:** Tightened both `iam:PassRole` checks in `scripts/verify-fl-resources.ts` to assert exact canonical resource scope (`TestRuntimeExecutionRole` and `fl-test-scheduler-role`) with wildcard and wrong-role negative fixtures.
  - **M3:** Added per-stage elapsed ms capture (`phases.jsonl` + `summarize-ci-timing`) for the TEST fast-feedback CI lane and wrapped early publisher config/approval setup in `timer.run("setup", ...)`. Hosted measurements remain pending Phase 5 qualification.
  - **M4:** Reconciled `docs/test-auto-deployment.md`, `docs/deployment.md`, and `docs/local-testing.md` with the implemented TEST-only fast-feedback lane and accepted #173 runtime preparation receipt.
  - **Follow-up review fixes (2027-01-02):** Added an allowlisted per-check timing Markdown table (`id`, `status`, `durationMs`) to `summarize-ci-timing` and removed raw runner JSON dumps on failure; moved initial approval decoding inside `timer.run("setup", ...)` with a catch-all `recordUnhandledFailure` fallback and malformed-approval fixture; hardened `verify-fl-resources.ts` to assert exact inline policy count and `iam:PassRole` statement count against additional broader grants.
- **Final local validation:** After the last code corrections the [verification batch](#verification-and-review) passed on the task branch, including all 23 registered checks. Track hosted qualification on #174. No UI changes.
