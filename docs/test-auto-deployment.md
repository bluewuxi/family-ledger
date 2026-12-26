# TEST automatic deployment

## Isolated TEST maintenance publication

Under the shared lock an operator can include an exact `heldCommit` in the independently verified TEST infrastructure and delivery approval. Capture the five original concurrency settings before containment. Only that commit requires all five reserved concurrency values to be zero through backend publication and static verification. Keep normal runtime metadata, schedule checks, manifest checks and IAM boundaries intact. CI never changes concurrency.

Wait for the matching locked run's `awaiting-test-api` status, verify the commit, backend update, static evidence and owner, then restore only the original API concurrency. CI polls for up to ten minutes and requires the four jobs to stay held through health, private denial and final acceptance. On failure reconcile the exact run and contain any exposed incompatible writer. Never substitute a manual release. After accepted evidence and lock release, retire the marker under the operator lock and restore only safe jobs. Keep the shared price writer and snapshot retries isolated while historical publication is unauthorized.

The [isolated TEST runbook](operations/fl-test-rebuild.md) owns the rebuilt lineage. Ordinary publication uses only `test`, GitHub Environment `fl-test`, `FL_TEST_AUTO_DEPLOY_ENABLED` and the accepted custom-domain target. Disconnected resource preparation retains its feature/generated-domain rules. The old publisher workflow and switch are disabled. R6 denied new OIDC assumptions and existing-session actions by the old AWS publishing role; subsequent retirement deleted the old delivery roles with their stack. Old application/delivery stacks are deleted; data, certificates, shared OIDC and the operator stack remain retained. The temporary IAM policy was revoked. See [retirement evidence](releases/2026-12-08-legacy-stack-retirement.md). See [R6/R10 evidence](releases/2026-12-08-test-publisher-handover.md).

R9 TEST-domain transfer is [accepted](releases/2026-12-08-test-domain-cutover.md), using the already operating new TEST. No GitHub settings, publisher/ref takeover or automation enablement was included. Full release baseline registration and R6 publisher/ref qualification remain requirements before ordinary code publication. Retire the old publishing route and account for actual runs/issued sessions before reusing the test ref; preserve shared OIDC and history. The user's no-data-entry confirmation does not establish deployment-session expiry.

## Isolated TEST publication

Latest operational acceptance is [3ba0c59, CI #88](releases/2026-12-09-prod-automatic-deployment.md#test-first-source-delivery): complete infrastructure/delivery approval version 6, actual automatic publication, real accepted state and lock absence passed. Migration approval was preserved. The [earlier December 9 receipt](releases/2026-12-09-isolation-runtime-acceptance.md#test-automatic-deployment) retains d36f593 / CI #85 attempt 2 and its failure history. [Issue #148](https://github.com/bluewuxi/family-ledger/issues/148) owns the related isolation acceptance and PROD automatic release.

A `test` push runs lightweight CI and deployment classification in the required `build` job. Proven narrative documentation changes skip validation, builds and TEST publication. Instructions and coding-client configuration retain full CI but skip deployment. Application, runtime and infrastructure inputs proceed through CI and the reusable isolated TEST workflow when `FL_TEST_AUTO_DEPLOY_ENABLED=true`. The `fl-test` Environment restricts deployment to `test`; the role trusts its exact repository/Environment OIDC subject. `main` uses the separate [PROD publisher](prod-auto-deployment.md) only after its own qualification/activation; until then it remains validation-only. Protected variables supply the new role/region, target and expectations; no server secret is a GitHub variable.

Create new [task branches](project-workflow.md#task-branches) under `task/` and keep existing names. Integrate only the authorized scope into `test` under [delivery scope](operations/project-workflow-procedures.md#delivery-scope-and-workflow). Pushing a task branch grants no integration or TEST publication. Check configured CI triggers for the exact ref regardless of prefix.

Before enabling publication, register the verified migration revision and complete infrastructure/delivery manifests for the accepted source and independently verified live TEST. Registration reuses completed restore/schema/dependency/runtime evidence; it does not replay migrations or fabricate `last-success`. Code release verifies exact caller/stack ownership, independent database, current branch head, live runtime/environment/schedule/endpoint equivalence and an exact code-only change set. It does not repeat account-wide resource-creation collision discovery. The source profile's generated `DomainMode` is an initial-create default; runtime verification compares the live mode against the independently approved custom-domain target.

A successful hosted publication must update only existing Lambda code and public web artifacts, pass HTTPS/private-denial/static verification and record the real triggering commit/artifact digest. No manual deployment substitutes for blocked/failed automation. The legacy bootstrap/registration procedure below is historical guidance for the old lineage and must not be used for rebuilt TEST.

The [documentation-only task endpoint](operations/project-workflow-procedures.md#documentation-only-delivery-endpoint) controls agent work, separately from pipeline classification. Unless tracking/qualification was requested, confirm the authorized push's remote ref and stop without polling CI/CD. Report outcomes as not tracked/unverified; preserve all later release, issue-closure and main-promotion gates. `ci.yml` gates the reusable publisher on the separate deployment output; `deploy-fl-test.yml` independently repeats classification before validation and gates its deployment job. Narrative-only pushes cannot reach dependency installation or builds. All eligible deployment skips prevent AWS credentials and publication. Manual dispatch always selects full validation and retains all release gates.

## Release contract

The shared validation action defaults to full validation: ESLint, root typecheck/build, documentation fixtures and one audited runner invocation combining CI-policy, tooling-fixtures, input-evidence, docs, coding-environment and the fixed core described in [local testing](local-testing.md#verification-entry-point). Root typecheck compiles verification types once; standalone tooling still compiles independently. The core includes synthetic authentication/access, transaction integrity, snapshots and backup checks; it does not use cloud credentials or live databases. A stale effect audit or failed check blocks validation. Hosted Ubuntu execution is established only by an actual workflow run, separately from local results.

CI uses conservative `auto` selection before dependency installation, using Node 22 native TypeScript stripping and a complete-history checkout without third-party runtime dependencies. A complete nonempty diff containing only root `README.md` or Markdown beneath `docs/` skips CI/CD work. Case-insensitive `AGENTS.md`/`SKILL.md`, hidden/private/unsafe paths and everything outside that allowlist require full validation. Documentation contracts under `docs/` are eligible; instruction and skill changes are not. Push discovery compares before/after; PR discovery covers merge-base/head and the actual merge result against its first parent, including both rename endpoints. Missing history, uncertain events, new-branch zero bases, empty diffs and manual validation use full or fail. The always-triggered required `build` job reports success and an explicit documentation-only skip summary; no path filters leave required checks pending. Invalid or absent classification cannot skip validation or publication. Full validation retains locked dependency installation and every required check. Local documentation validation and review remain required even when hosted checks skip.

The shared validation action still defaults to full selection; its opt-in documentation lane remains available to other callers. Ordinary CI and the isolated publisher skip that action entirely for proven documentation-only pushes/PRs. The legacy `deploy-test-ci.ts` classifier is retired and does not control this policy. A successful lightweight `build` check proves classification and intentional omission, not code-suite execution, deployed state or authenticated runtime acceptance.

Deployment uses a broader, independent allowlist: Markdown anywhere (including root/nested `AGENTS.md`, skill files, client commands and component/infrastructure README files), plus `.opencode/opencode.jsonc`, root `opencode.json` and `opencode.jsonc`. The historical `.codex/config.toml` path remains a compatibility allowlist entry so deletion of that former client-only configuration does not trigger application publication. The classifier evaluates changed paths, including deleted files; allowlist membership neither requires a file to exist nor assumes a global plugin installation. These inputs do not change application runtime or infrastructure and must not trigger publication. Unsafe/private paths, incomplete/empty diffs and all other paths require normal release handling. Code, executable skill helpers, dependency/build/runtime configuration, migrations, workflow files and CloudFormation templates are never skipped merely because they are outside application source directories; mixed changes also retain release handling. Manual dispatch overrides automatic skips. A deployment-only skip still requires successful full CI when its inputs do not qualify for the narrower CI skip.

Historically, CI ran on `main`, `test`, and pull requests, and `TEST_AUTO_DEPLOY_ENABLED` selected the old **Deploy TEST** workflow. That switch and route are now retired; use the isolated TEST contract above. Deterministic build/check jobs have no AWS credentials. A manual dispatch repeats those checks and accepts only `test`. GitHub requires a dispatchable workflow to exist on the default branch; until this workflow is promoted to `main`, use **Re-run all jobs** on the `test` CI run for controlled manual releases. Keep `main` as the default branch.

The deployment job uses the branch-restricted `test` Environment and OIDC temporary credentials. GitHub concurrency prevents overlapping running releases; an SSM lock also excludes operator registration. New pushes never interrupt an active release. Queued releases check the branch head before mutation and exit if superseded. Runner loss or cancellation can leave a stale lock requiring operator recovery.

The isolated publisher skips documentation-only push events through its workflow gates; other changes publish backend and frontend after full validation. Identical-commit reruns are supported. No SQL, data repair, production deployment, issue closure, or authenticated visual acceptance is performed automatically.

## Bootstrap

Run `corepack pnpm deploy:bootstrap:test` with operator AWS/GitHub credentials. It creates the separate `family-ledger-test-delivery` stack: a private encrypted versioned artifact bucket, a restricted CloudFormation execution role and a GitHub OIDC deployment role. Existing OIDC providers are reused only with the STS audience. The repository's actual OIDC subject prefix is discovered, including immutable identifiers when enabled.

The bootstrap sets Environment variables `AWS_REGION`, `DEPLOY_ROLE_ARN`, `DEPLOY_EXECUTION_ROLE_ARN` and `DEPLOY_ARTIFACT_BUCKET`. No AWS identifiers are committed. Public web configuration contains only `apiBaseUrl`, derived from the configured API domain; use identical values during infrastructure registration. No private environment files or financial data are uploaded as workflow artifacts. Actions and SAM CLI are pinned; AWS CLI v2 comes from the fixed Ubuntu runner image.

The execution role can also read the exact S3 objects used by currently deployed Lambda packages, discovered during bootstrap. This preserves CloudFormation's ability to restore the previous code during a failed first update, without granting access to unrelated buckets or ledger backups. This is stack-update recovery, not automatic rollback after a failed application smoke check.

Read-only permissions include the existing hosted-zone parameter validation, existing IAM role metadata/policy reads for ARN resolution, and CloudFormation's Lambda stabilization reads, restricted to the configured zone/roles/functions. DNS records, runtime settings, API configuration and IAM policies remain unwritable. A fully completed update rollback is a stable retry state; in-progress or failed rollback states remain blocked.

Independently confirm current migration effects, live infrastructure and the existing release. At a clean `test` checkout initialize the baseline:

```text
corepack pnpm deploy:register:test bootstrap <full-HEAD-SHA> <verification-evidence-reference>
```

Historical migrations are never replayed by registration. Set repository variable `TEST_AUTO_DEPLOY_ENABLED=true`, manually rerun CI for the first controlled release, then leave it enabled for later pushes. Setting it to `false` pauses push deployment, but does not interrupt an active release or disable explicit dispatch.

## Authentication migration

The opaque-session migration introduces an authentication DynamoDB table, separate API IAM role, API route throttles and Lambda environment settings. These are independent infrastructure changes: apply and verify them only under separate operator authorization, then register the final infrastructure manifest. Apply and verify the complete additive and final cutover SQL migrations before registering the complete migration manifest. Never register an intermediate schema and then change policies/grants/functions without renewed verification/registration. Do not broaden the automatic deployment role to perform this cutover.

## Independent changes

The isolated TEST gate uses `/fl/test/delivery/approvals/migrations`. The [F3.1 change](specs/2026-12-22-investment-market-calendars-design.md#migration-approval-for-issue-160) stores a bare lowercase 40-character Git commit SHA for new registrations. Existing Brotli and gzip records still require full migration manifest equality. No automatic conversion occurs. The old `deploy:register:test` command is retired.

1. After separate authority, verify TEST identity, migration application and database results against an exact clean commit. Record the operator, time, environment, commit, verification evidence and previous parameter version in the release evidence. A Git comparison alone cannot establish database state.
2. Prepare the value offline from the repository root. Supply the independently verified SHA and evidence reference, never an inferred branch tip. The following command prints the value only and has no AWS access.

```powershell
node --require tsx/cjs -e "const {prepareMigrationApproval} = require('./scripts/fl-rebuild/migration-approval.ts'); console.log(prepareMigrationApproval(process.argv[1], process.argv[2]))" $verifiedSha $evidenceRef
```

3. Under the authorized operator lock, verify the prior record has not drifted. Write only the exact returned SHA to the existing TEST String parameter, without a newline or JSON wrapper. Read it back and record its version. Preserve the old record for reconciliation. Approve the complete delivery program separately under existing procedures. CI cannot register approvals or run SQL.
4. Release requires a clean triggering commit, local approved ancestor or identical commit, and no change across the complete migration directory. Compare the approved Git blobs against checked-out bytes too. Re-read the migration record under lock. Missing history, invalid approval, changed paths, changed content, read errors or Git failures block publication. Preserve existing target and infrastructure checks.
5. Keep full history available. If registration or deployment fails, reconcile the actual schema, parameter versions and release state under operator authority. Older publishers cannot read bare SHA values. Never restore a stale approval to permit a rollback. Reverting code does not revert SQL.

Source templates, parameters and public runtime configuration must match `infrastructure-approval`. The pipeline also compares live configuration, generated package and actual change-set details. Only existing Lambda code updates pass. A schedule dependency reevaluation is allowed only for its unchanged existing function ARN; additions, deletions, replacements, IAM, runtime/schedule changes and unknown changes stop publication. The inspected change set itself is executed, never regenerated.

Classification uses CloudFormation's standard executable change listing. The optional property-value preview can expand unchanged intrinsic references into `KNOWN_AFTER_APPLY` placeholders, including unrelated DNS and role fields; it is not used as the executable change list. Full source/package equivalence and live schedule checks remain mandatory.

The invocation policies and explicit API integration URIs use ARNs derived from the existing Lambda function names rather than `GetAtt` dependencies. This preserves exactly the same allowed resources, routes and integration settings while preventing code-only changes from inducing IAM or API Gateway updates. Introducing or changing a function name still requires independent infrastructure review; do not restore dynamic references or grant IAM/API configuration writes to the automated execution role to bypass this gate.

The following infrastructure registration example belongs to the retired publisher. For isolated TEST, follow the [rebuilt environment procedure](operations/fl-test-rebuild.md). Never use the retired CLI to register the SHA.

For independent infrastructure changes, pause push deployment and ensure no run is active. The existing local TEST deployment commands acquire the shared SSM lock automatically; other operator scripts must use `acquireLock` from the deployment runtime. The restricted execution role remains attached to the application stack after automatic deployment: independent infrastructure commands must set `DEPLOY_OPERATOR_ROLE_ARN` to an independently reviewed operator CloudFormation role. The next automatic update restores the restricted role. After successful independent verification register:

```text
corepack pnpm deploy:register:test infrastructure <full-HEAD-SHA> <verification-evidence-reference>
```

Registration acquires the shared lock automatically and never bypasses the other approval gate. Independent releases/registrations must not overlap automatic runs.

## Publication and recovery

Lambda artifacts and templates are retained in the private artifact bucket. Lambda bundling uses the locked workspace esbuild and the existing SAM build metadata; SAM validates and packages the generated template. This avoids SAM's source-copy step traversing pnpm workspace links and avoids installing a second, unlocked npm dependency tree. Schedule dependency reevaluation also checks actual Scheduler configuration against resolved existing resource ARNs before execution, so out-of-band schedule drift blocks release. One checked change set uses previous stack parameters, then waits for CloudFormation and Lambda success; empty changes proceed normally. Web publication uploads hashed assets first, other public files second, and `index.html` last. Old hashed assets remain available to open pages. CloudFront invalidation must complete before live checks.

Live checks verify API health, unauthenticated rejection, public runtime configuration, exact HTML and referenced JS/CSS entry assets. The summary records commit, artifact digest and run link. `last-success` advances only after verification; `status` records current/failed phase. Failure after backend mutation can leave a partial release. There is no automatic rollback: inspect AWS state, fix and rerun, or push a corrective commit. Reverting code never undoes migrations. Login-dependent browser/mobile acceptance remains separate.

For a stale lock, pause automatic pushes, confirm the owning run ended and CloudFormation is stable, inspect/cancel pending runs, then delete only `/family-ledger/test-deployment/lock` using operator credentials. Never remove a lock whose owner might still mutate TEST. Independent application recovery must be registered only after verification.

`verify:deployment` typechecks tooling and tests complete manifests, conservative risk classification, SAM normalization, pinned workflows, smoke-check failures/timeouts and identical-release retries. Live destructive migration/infrastructure rejection is verified with fixtures rather than modifying real financial data for tests.

## Procedure authorization

Bootstrap, registration, lock removal, manual dispatch/recovery, and independent migration/infrastructure work require the applicable explicit scope in [Project Workflow](operations/project-workflow-procedures.md#delivery-scope-and-workflow). Command examples are operational references, not authorization. Push authorization covers configured automatic delivery; monitoring follows the workflow's task endpoint and explicit requests. Failed or disabled automation must not be bypassed.
