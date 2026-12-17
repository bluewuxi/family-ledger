# R5 Version Inventory and Merge Review Checklist

**Date:** 2026-12-07 (Pacific/Auckland).
**Status:** Local correction/validation complete: F1-F4 fixed, all 74 audited offline checks and required root checks pass, independent review has no Critical/Important finding. M1 is the precisely scoped R3-qualified catalog exception. No integration or operator action performed. R5 remains open.
**Scope:** Git/source comparison, authorized local candidate corrections, full local validation, independent review and documentation. No commit, push, merge, ref change, deployment, GitHub configuration, cloud or ledger mutation is authorized by this checkpoint.
**Owners:** [Design](../specs/2026-12-04-aws-project-environment-isolation-design.md#roadmap-and-branch-lifecycle), [plan](../plans/2026-12-04-aws-project-environment-isolation.md), [workflow](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), and [verification](../local-testing.md#verification-entry-point).
**Applicable instructions:** Root [AGENTS.md](../../AGENTS.md), [repository skill](../../.agents/skills/ledger-workflow/SKILL.md), and the [API](../../apps/api/AGENTS.md), [jobs](../../apps/jobs/AGENTS.md), [web](../../apps/web/AGENTS.md), [shared](../../packages/shared/AGENTS.md), [scripts](../../scripts/AGENTS.md) and [infrastructure](../../infra/aws/AGENTS.md) instructions were explicitly loaded for candidate review/correction. Preserve all unrelated reconstruction and legacy-worktree work.

Current priority is new TEST normal-operation and schedule readiness, using the [concrete operator handoff](../operations/fl-test-rebuild.md#normal-operation-and-schedule-readiness). Local fixes/verification precede separately authorized candidate freeze, baseline registration and schedule activation; Git renaming, PROD and final domains are not prerequisites to preparing that new-target operation.

## Version inventory

Candidate terminology: the combined codebase is current legacy `test` plus the reviewed, plan-scoped modifications awaiting commit. It is the source set being validated for new TEST and intended for the eventual PROD candidate via R7/R8. The legacy-only six-commit R5 promotion below is an intermediate integration range. These are distinct review artifacts; neither replaces the requirement for an accepted release commit and applicable PROD tooling/profile qualification.

Remote heads were read directly with `git ls-remote --heads origin test main`, without fetching or updating local refs. Local branches and remote-tracking refs match those observations.

| Identity | Exact commit / state | Interpretation |
| --- | --- | --- |
| Legacy `test`, local and remote | `8fa7bee3d7043af987f5e415c58e9c428ba7d100` | Proposed R5 source; the real-data environment is not converted by this inventory |
| `main`, local and remote | `acff11d917c627be46b3b2e56c30dc97471e9469` | Proposed R5 destination baseline |
| Feature fork and current HEAD | `8fa7bee3d7043af987f5e415c58e9c428ba7d100` | `codex/fl-test-rebuild`; reconstruction exists in the working tree, not a feature commit |
| `main` / legacy `test` merge base | `acff11d917c627be46b3b2e56c30dc97471e9469` | `main` has zero unique commits; legacy `test` has six |
| Feature index at start | Empty | No staged candidate exists |
  | Feature working tree at start | 59 modified tracked files and 37 untracked files | Includes flattened directory contents; short status groups some new files into directories |

The initial feature file/path/SHA-256 inventory is retained privately at `.local/fl-rebuild/r5-20261207/feature-input-inventory.json`. It records the pre-checkpoint inputs, not a clean release commit, deployed artifact identity or post-documentation fingerprint. It contains no file contents. This checkpoint subsequently adds this record and updates its incoming documentation links.

The legacy `test` checkout is a separate linked worktree. Its index is empty and it contains only a modified `docs/README.md` plus untracked `docs/plans/2026-12-05-logical-backup-recovery-rehearsal.md`. Both were inspected read-only and left unchanged. The draft is a separate recovery-rehearsal proposal with deferred execution, not a committed application/auth/financial/security fix. Its shared-auth/local-only rehearsal assumptions are not the isolated TEST runtime contract. Exclude these two uncommitted files from the proposed R5 commit range; preserve their ownership and explicitly resolve their retention before R6 retires/reuses the old branch. Do not mark that separate task complete or discard its files.

## Legacy promotion commit list

Proposed range: `acff11d917c627be46b3b2e56c30dc97471e9469..8fa7bee3d7043af987f5e415c58e9c428ba7d100`, six commits in order, 64 changed paths. All six commits are already ancestors of feature HEAD.

| Commit | Change to review for old `test` to `main` | Reconciliation against feature |
| --- | --- | --- |
| `1d046e45a7a6b2bee0a39c144a83a25124246232` | Shared coding-client workflow, repository skill, OpenCode configuration, portable task handoffs | Already present; coding-environment implementation/configuration remains byte-identical to legacy `test` |
| `1ff16563d3686f3bda935e9010718605f726ae48` | Native version detection accepts an optional `v` prefix; bounded Phase 4 evidence | Already present; `probeVersion` fix and its regression remain unchanged; historical native acceptance retains its original limits |
| `6c1970cb220f5afb3088d750f799ff1f7e47380d` | Workflow simplification, bounded hotfix path and authorization rules | Already present; root rules, workflow and owning operational guidance remain unchanged |
| `9ff2c3d4c639b9c0889a17c478ca12ef66c55ad0` | Scoped verification-input evidence, batching and conservative documentation CI selection | Already present; feature extends deployment coverage and changes publisher routing as detailed below |
| `fce933532766fa019ec3b1df63bbf3b784b77d86` | Verified agent-tooling TEST delivery evidence | Already present and unchanged; historical delivery is not a current feature-release attestation |
| `8fa7bee3d7043af987f5e415c58e9c428ba7d100` | Chart palette, linked highlighting, contrast, tooltip and spending presentation refinements | Already present; all changed chart components, styles, translations, product contracts and focused fixtures remain unchanged |

## Post-fork fix reconciliation

Both `8fa7bee..test` and `8fa7bee..main` are empty at the observed local/remote heads. There are **zero post-fork committed fixes to port**, zero missing commits and zero commits classified as inapplicable. The earlier version-detection correction is pre-fork and already present; it must not be counted as a newly ported fix.

Ancestry was supplemented with working-tree comparison: of the 64 paths in `main..test`, 53 are unchanged in feature and 11 overlap reconstruction edits. No chart, financial calculation, business-date or account-authorization implementation from that legacy range is overwritten. This is a scoped reconciliation, not an independent review of every reconstruction change.

| Overlapping path | Inspected disposition in the uncommitted feature candidate |
| --- | --- |
| `.github/actions/validate/action.yml` | Retains the existing CI-policy/tooling/input-evidence/docs/coding-environment checks and fixed core; adds the three isolated rebuild fixture checks |
| `.github/workflows/ci.yml` | Retains build validation and adds the feature trigger; intentionally replaces the legacy deploy job with separately gated `deploy-fl-test`. Keep this out of R5 legacy promotion; R6 publisher retirement remains a separate gate |
| `docs/README.md` | Adds the rebuild entry while preserving existing workflow/tooling/chart links; the independent old-worktree recovery entry remains separately owned |
| `docs/local-testing.md` | Preserves prior verification and chart guidance; adds isolated rebuild boundaries and fixtures |
| `docs/test-auto-deployment.md` | Preserves the legacy delivery contract; adds the feature-only route distinction |
| `package.json` | Preserves existing scripts, including chart and evidence checks; adds six isolated rebuild scripts |
| `scripts/verification/docs-policy.json` | Retains existing maintained-source policy and adds the rebuild runbook |
| `scripts/verification/registry-data.json` | All 102 existing IDs remain; only the existing log-retention definition changes, from unreviewed to a synthetic local fixture. Four new IDs are added. The same 15 checks retain the `core` profile; live inventory remains outside local execution |
| `scripts/verification/selection.ts` | Preserves previous selectors and adds deployment-domain selection for rebuild paths; no legacy selector is removed |
| `scripts/verify-ci-policy.ts` | Preserves conservative-lane/fail-closed assertions, extends expected fixture checks and asserts the feature route cannot regain the old publisher |
| `tsconfig.verification.json` | Retains previous verification inputs, including both chart fixtures; adds rebuild inputs |

## Reviewable integration checklist

- [x] Identify exact local/remote legacy, main, feature and fork commits; inspect both worktrees and the feature index/new files.
- [x] Enumerate all six legacy promotion commits and all post-fork commit ranges; account for the independently owned uncommitted legacy documentation.
- [x] Review the 11 overlapping paths and verify the remaining 53 legacy paths are unchanged in feature; confirm no existing registry ID or core-profile member was removed.
- [x] Perform an independent review of the full reconstruction working/index/new-file scope and required local candidate validation; record actual failures and coverage limits below. Review verdict: not ready to merge.
- [x] Resolve findings F1-F4 and obtain green affected/full verification; reconcile M1 against the qualified provider contract and enforce its exact scope.
- [ ] Review and approve the proposed **legacy-only** `test` to `main` range above. Do not include the feature working tree, reconstruction tooling, held env profiles or new deployment workflows in R5.
- [ ] Immediately before any separately authorized integration, re-read remote/local refs and both working trees. Any new `test`/`main` commit reopens the reconciliation gate; new edits require ownership/diff review. Do not overwrite or clean either checkout.
- [ ] Obtain explicit authorization for the actual integration and its commit/ref effects. No integration method or ref movement has been executed or approved by this record.
- [ ] Validate the exact resulting integrated source and CI behavior under the delivery contract; a current ancestor relationship permits a fast-forward topology but does not select or execute a merge policy.
- [ ] Before R6, create an authorized clean, reviewed feature commit and revalidate the actual reconciled candidate with root lint/typecheck/build, fixed core and affected rebuild/auth/deployment checks. These focused inventory checks alone do not certify that future candidate.
- [ ] Before reusing `test`, resolve preservation of the separate recovery-rehearsal work, retire/drain legacy publisher eligibility and issued sessions, preserve history, and separately approve new pipeline/ref/Environment transitions. Keep the serving old runtime/jobs and generated new TEST endpoints under their existing stage boundaries.

R5 changes code history only when separately authorized. R7 integrates reconstruction into `main`; R8 qualifies and commissions PROD tooling/application together against the original database; R9 transfers final TEST domains after verified PROD service. No stage here authorizes those operations or transfers restored TEST data into PROD.

## Candidate review findings

The independent whole-candidate review used `git diff HEAD` and relevant untracked contents. Base and HEAD are both `8fa7bee3d7043af987f5e415c58e9c428ba7d100`; the empty commit range is not the review artifact. Review covered templates/IAM and source profiles, bootstrap and binding adapters, runtime target/secret guards, shared helpers, source manifests, code-only delivery, public configuration, CI/verification registration and the maintained stage gates. Existing provisioning/binding safeguards do not establish normal-release safety. No Critical finding was identified. The following four Important findings describe the pre-correction candidate; their implemented resolutions follow the table.

| ID | Evidence and consequence | Required resolution before readiness |
| --- | --- | --- |
| F1: release lock retention | [Normal release orchestration](../../scripts/fl-rebuild/delivery.ts) always calls `unlock()` in `finally`; the [CI adapter](../../scripts/deploy-fl-test-ci.ts) executes a change set and uses a stack waiter without correlated quiescence/receipts. A lost execute response, timeout, unreadable outcome or active rollback can release the shared lock while mutation remains unresolved | Durably bind intent/receipt to the exact stack/change set; require correlated terminal/quiescent readback before owner unlock and retain the lock for unknown/active outcomes. Add normal-release lost-response, timeout, rollback and failed-readback fixtures |
| F2: incomplete delivery-source approval | The manifest in [the CI entry point](../../scripts/deploy-fl-test-ci.ts) excludes imported executable controls including `scripts/deployment-schedules.ts` and `packages/shared/src/resourceIdentity.ts`. Their behavior can change without changing any computed approval manifest | Protect the complete executable delivery import closure with an explicit maintained manifest or conservative equivalent; demonstrate that changed, added and removed control dependencies invalidate approval |
| F3: incomplete live environment equivalence | [Target runtime probing](../../scripts/fl-rebuild/aws.ts) checks selected identity/database/auth/origin values but omits target-bearing bucket names, expected account, trading paths and invoked-job names. Drift such as a wrong attachment bucket can survive the code-only update and still pass health/unauthenticated checks before success is recorded; authenticated operations subsequently fail their runtime guards | Compare complete resolved per-function environment configuration against approved parameters/owned outputs; add negative fixtures for all target-bearing settings without issuing live denial probes |
| F4: runtime-contract fixture regressions | Existing offline fixtures still seed legacy/missing runtime identity, database namespace or auth-table metadata and are rejected before their original business/authorization assertions. The complete sweep and exact failed IDs are recorded under validation below | Update only synthetic environment setup to the isolated runtime contract; preserve original scope/security/business assertions. Run every failed registered check and the required final candidate selection; do not weaken runtime guards, inject inherited credentials, bypass audits or call live services |

Source searches initially found no fixture exercising normal release orchestration; unknown-outcome tests covered provisioning/binding instead. The independent reviewer confirmed F1-F3 by source inspection and included the root-observed API-error fixture failure. The user subsequently authorized the following local corrections; they do not change financial/date/auth policy or authorize live operations.

| Finding | Implemented correction and verification |
| --- | --- |
| F1 | [Release backend](../../scripts/fl-rebuild/release-backend.ts) durably records exact create/execute intent and stack/change-set receipts, correlates completion and rechecks quiescence before success/unlock. Lost responses, active/unknown states, foreign pointers and failed checkpoints retain the owner lock. CI uses an attempt-specific journal/request directory and disables implicit AWS command retries. A focused RED run reproduced `unlock=true` on unknown release; the corrected registered fixtures pass |
| F2 | [Manifest collection](../../scripts/fl-rebuild/release-manifest.ts) inspects the local executable import graph without running it, retains delivery/workflow trees, and includes dependency locks/workspace/TypeScript configuration. Unknown dynamic imports and linked/outside source fail closed. Changed control files and added/removed dependencies invalidate exact approval membership/hashes; normal CI calls this same collector |
| F3 | [Environment resolution](../../scripts/fl-rebuild/lambda-environment.ts) merges SAM global/function variables and resolves only maintained intrinsic forms. The actual target probe compares the complete environment for all five runtime functions, preserving separate role/concurrency/database/origin/schedule checks. The old probe's acceptance of changed `api/NODE_OPTIONS` was reproduced in RED. Synthetic adapter matrices now reject changed or extra variables; bound configuration also checks missing keys |
| F4 | All four synthetic fixtures now provide valid isolated identity, binding, endpoint, database namespace and auth-table metadata. Original viewer/admin, scope, decimal/source correction and business assertions remain intact; no runtime guard was relaxed. All four formerly failing registered checks passed individually before full validation |
| M1 | Reconciled the lint catalog against the [R3 qualification record](../operations/fl-test-rebuild.md#r3-disconnected-resource-preparation): the regional stage provider actually requires literal `apigateway:TagResource`. Preserve the existing grant and assert exactly one occurrence with its exact stage-only resource scope, region and fixed tags in `verify:fl-resources`. No IAM permission was added/removed/applied and no lint rule was globally suppressed. The earlier removal recommendation is withdrawn |

Independent final correction review found no Critical or Important defect in the inspected corrected source. It accepted the corrections subject to final parent-run validation and updated evidence. **Minor coverage recommendation (deferred):** add phase-specific create-receipt/quiescence journal failures and a correlated terminal rollback safe-release fixture. Existing source inspection found those retention branches correct; current tests already cover create-intent/completion journal failure, lost acknowledgements, active rollback, timeouts and unreadable outcomes. This recommendation does not waive any actual failure or operational gate.

The reviewer explicitly set aside actual AWS/IAM/operational receipt authenticity; restored schema/data/auth/secret/file correctness; hosted Node 22 CI and real-login/five-viewport acceptance; future R6-R9 operations; and the separately owned old-worktree recovery proposal. The executor retains all of them as distinct evidence/operational/ownership gates. They are neither passed nor waived by this local review; completing those future operations is outside the current scope. No reviewer ruling changes protected financial/date/auth behavior or authorizes an operation.

## Initial candidate validation

The required `corepack pnpm lint`, `corepack pnpm typecheck` and `corepack pnpm build` all passed on Windows / Node 24.14.0 / pnpm 9.15.4. Build output remains local; hosted Ubuntu / Node 22 CI was not executed.

The registry-selected sweep attempts all 74 audited local-fixture IDs except `verify:tooling`, whose identical fixture body is covered by `verify:tooling-fixtures` after the required root verification compilation. This includes the fixed 15-check core, all three rebuild checks, log retention and the affected auth/storage/market-data/UI/client/tooling fixtures. Runner fail-fast behavior is preserved: subsequent invocations select only previously not-run checks, and every failure remains unresolved in the aggregate. No registry/audit definition or executable file was edited. Non-local and unreviewed checks are excluded by their maintained effect boundaries, not relabeled as passing.

Final aggregate: **74 attempted, 70 passed, four failed, zero not-run**. All fixed 15 core members and all three rebuild fixture checks passed. The four failing checks are additional affected coverage; they remain a readiness blocker even though the configured CI core is green.

| Failed registered check | Reproduced failure and traced cause |
| --- | --- |
| `verify:api-error-logging` | [Fixture setup](../../scripts/verify-api-error-logging.ts) uses missing isolated identity and old auth/secret names; viewer authorization expects 403 but receives dependency 503 at line 152 before the intended assertion path |
| `verify:monthly-summary` | Its [scope fixture](../../scripts/verify-monthly-summary-scope.ts) has an old fixture URL/secret path and lacks isolated runtime metadata; `resolveRuntimeDatabase` raises `Invalid deployment identity` before scoped snapshot reads |
| `verify:source-price-correction` | [Repository fixture](../../scripts/verify-source-price-correction.ts) has old fixture database metadata; jobs configuration rejects identity before duplicate-price/source-revision assertions |
| `verify:investment-group-api` | [Route fixture](../../scripts/verify-investment-group-api.ts) uses missing isolated identity and old auth/secret names; the first viewer check expects 403 but gets dependency 503 at lines 74-75 |

These initial results demonstrated fixture adaptation omissions, not a proven deployed financial-calculation defect or a reason to relax runtime guards. The correction pass retains these failure records and reruns their original assertions with valid synthetic configuration.

Static template validation uses the installed SAM distribution's `cfnlint.api.lint`/`ManualArgs`, matching the `sam validate --lint` implementation, with application/delivery region `ap-southeast-2` and certificate region `us-east-1`. No SAM command, telemetry, update check or AWS client is invoked; the child environment omits cloud credentials and socket connections are explicitly disabled. The delivery-template `W3037` warning flags literal `apigateway:TagResource`; the public [AWS V2 authorization reference](https://docs.aws.amazon.com/service-authorization/latest/reference/list_apigatewayv2.html) describes HTTP-method IAM actions, but that catalog does not invalidate the already recorded regional provider dependency. The maintained R3 runbook/plan explicitly qualified that literal action. **Executor ruling:** the earlier classification as redundant was incorrect; keep the exact qualified permission and known catalog exception, with a regression enforcing its scope. Removing it solely to make lint silent could break fresh provisioning. No blanket W3037 exception, new permission or live requalification is introduced. Final static evidence must distinguish this single expected warning from all other matches; a zero-warning removal experiment is not the accepted final policy.

Private logs and the exact selected IDs are retained under `.local/fl-rebuild/r5-validation-20261207/`. `candidate-inputs.json` inventories 757 tracked/new candidate input files; its non-Markdown fingerprint is `575501b7c767db45a781951b317683c1238f4135a7d9873c8bca2c44b0457eb0`. This identifies the uncommitted local inputs, not a release commit or operational approval. Documentation edits after capture are recorded separately; executable-input drift invalidates the corresponding results.

The conservative `plan --changed` reports unmapped source/configuration paths and non-local/unreviewed checks with exit 2. It is a recommendation, not an execution gate bypass: the entire audited offline selection and direct source review cover this reconstruction's executable scope. No schema/migration, financial calculation, provider algorithm or persistence format changed. Database fixtures, live inventory/smoke/denial probes, credentials, deployment and operator procedures were not run; they require their owning effects/target scope and are not needed to establish these local source findings. Final release registration, a clean authorized feature commit, exact integrated-source validation, R6 publisher/session containment and later commissioning remain pending independently of F1-F4.

## Inventory verification and limits

Version/ref/ancestry, both working-tree inventories, all six commit scopes, overlapping diffs and registry/core preservation were reviewed directly. No merge, cherry-pick, staging, fetch, branch switch, issue or PR creation was used.

The reviewed runner batch `corepack pnpm verify:checks -- run --check verify:ci-policy --check verify:tooling-fixtures --check verify:input-evidence --check verify:coding-environment --check verify:distribution-client --check verify:chart-presentation` passed all six checks against the reconciled executable inputs. It covers CI selection, runner/process handling, scoped evidence, native-version/handoff fixtures, distribution interaction and real chart callbacks/contrast. It does not run actual clients, cloud transports or authenticated browsers. The initial sandbox attempt failed before checks because Corepack could not resolve its package registry; the approved outside-sandbox retry passed without changing the runner or audit definitions.

The initial inventory checkpoint required documentation checks only. The subsequent full candidate validation above supersedes that narrower local check scope without extending delivery authority. Earlier R2/R4 checks and user-reported main-page acceptance retain their original source and coverage limits.

The initial documentation validation passed: reviewed `verify:docs`, offline links/anchors/commands/plan metadata, semantic comparison with the R5/R6 owning gates, and `git diff --check`. Remote/local refs and the empty index were rechecked for the full review; observed refs and separately owned old-worktree changes remain as inventoried. Independent whole-reconstruction review was performed and found the blockers above; full candidate acceptance is not established.

## Final corrected candidate validation

The accepted local candidate has non-Markdown fingerprint `28d041b2879146fff8bb6f9e88d3e1a1cfe204925e010178f867f913df9242e5` across the 761-file input inventory. Private final inputs/logs/results are under `.local/fl-rebuild/r5-corrections-20261207/`, including `final-candidate-inputs.json`, `final-lint.log`, `final-typecheck.log`, `final-build.log`, `final-offline.log`, `final-check-summary.json` and the unfiltered/static-summary template records. Existing inventory, failed-check and operational evidence is preserved; no record is relabeled against changed inputs.

| Final check | Actual result |
| --- | --- |
| `corepack pnpm lint` | Passed |
| `corepack pnpm typecheck` | Passed |
| `corepack pnpm build` | Passed |
| Complete 74-ID audited offline runner selection | 74 passed, zero failed/blocked/not-run, including the unchanged 15-check core, all three rebuild checks, four formerly failing checks and new normal-release regressions |
| Network-disabled static template validation | Application/certificates: zero matches. Delivery: exactly the known W3037 at `Resources/ProvisioningRole/Properties/Policies/0/PolicyDocument/Statement/17/Action`, zero unexpected matches. No global lint suppression |
| Independent correction review | No Critical/Important finding; the optional checkpoint/terminal-rollback coverage recommendation remains explicitly deferred above |

An initial concurrent build/fixture run failed because Vite cleanup raced deployment fixtures reading `apps/web/dist/index.html`. Source inspection established the shared artifact dependency; the local testing owner now requires builds to finish before that fixture batch. The final accepted run completed lint/typecheck/build first, then all 74 checks sequentially with unchanged executable inputs. The earlier artifact-race failure and the original four fixture failures remain in their original logs; none is counted as passing.

Effect reviews were updated only for the exact inspected fixture/configuration, release/manifest/environment adapter and new regression files. Synthetic SDK/HTTP/process inputs remain isolated; no live entry was reclassified, audit bypass used or approval auto-refreshed. Final source comparison shows no executable drift after the final input capture; documentation links/meaning/whitespace are checked after the evidence edits. Rechecked project refs and the empty index remain unchanged, and the independently owned old-worktree recovery documents are preserved.

Implementation: local corrections and required validation complete; no remaining blocking finding within the inspected correction scope. Operational readiness is **not** fully accepted: freeze an authorized clean candidate, independently register the accepted new baseline and obtain/perform the [schedule-readiness procedure](../operations/fl-test-rebuild.md#normal-operation-and-schedule-readiness). R5 Git integration and R6-R9 transitions retain their own gates. Deployment: not requested/performed. Runtime/jobs: not rerun or enabled. Product visual acceptance: not applicable to these correction-only changes; earlier user-reported main-page acceptance retains its original limits. Hosted Ubuntu/Node 22 CI, effective live IAM/database/state correctness and first scheduled executions remain separately unverified.
