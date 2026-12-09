# PROD Automatic Deployment

**Status:** Enabled and accepted under [issue #148](https://github.com/bluewuxi/family-ledger/issues/148). Main `865b863` passed [CI #89](https://github.com/bluewuxi/family-ledger/actions/runs/48218776547), including its first successful PROD automatic publication. Complete approvals, real accepted state, exact executed change set, runtime/static checks and lock absence are verified in the [release receipt](releases/2026-12-09-prod-automatic-deployment.md).

## Release route

A push to `main` must pass the required CI `build` job before calling `.github/workflows/deploy-fl-prod.yml`. The publisher reuses the TEST workflow structure and shared `scripts/deploy-fl-ci.ts` implementation. The fixed PROD wrapper is `scripts/deploy-fl-prod-ci.ts` (`deploy:fl-prod-ci`); it is a GitHub Actions entry, not a local manual publisher. Pull requests, `test`, task branches, disabled automation and proven deployment-only skips cannot enter PROD publication. Manual dispatch retains full validation and the same release gates.

Use GitHub Environment `fl-prod`, restricted to `main`, with a dedicated OIDC role and the repository-level `FL_PROD_AUTO_DEPLOY_ENABLED` switch. Environment variables `FL_AWS_REGION`, `FL_AWS_ROLE_ARN`, `FL_TARGET_JSON` and `FL_EXPECTATIONS_JSON` identify only PROD. They contain no passwords, service keys or application secrets. PROD uses its existing named resources, custom domains and original real-data database; TEST keeps its independent restored database and publisher. OIDC trust must bind the actual repository's exact `fl-prod` Environment subject and STS audience. Apply the Environment branch restriction before enabling the switch.

The GitHub concurrency group is `fl-prod-deployment`, with cancellation disabled. The SSM lock and approval/release records are independent under `/fl/prod/delivery/`. TEST state under `/fl/test/delivery/` is never reused.

## Existing TEST gates, retained for PROD

- Clean exact triggering commit and current remote `main` head; exact caller/account/role, owned stack identities/tags and stable stack status.
- A custom-domain, bound, active PROD target. The database must match the independently confirmed original project; `originalProjectAuthorization` records the initial original-data readiness confirmation and every existing handoff dependency must be `ready`. Initial preparation, database binding and runtime activation retain their separate guards.
- Complete migration, infrastructure/target/profile and delivery-source manifests must match operator-registered approvals. Both CI entry points, their static imports, workflow/action trees, dependencies and TypeScript configuration are covered. CI cannot write approvals, apply SQL or read database/service/trading secrets. Reconfirm manifests only when their covered inputs change, not for each ordinary application-code commit.
- Live parameters, full Lambda environments/roles/readiness, all five schedule definitions and resolved endpoints must match the approved target/source. Publication permits only existing Lambda code and configuration-identical reference propagation through the inspected code-only change set. No resource creation/removal/replacement, role change, domain change or schedule-setting change is a normal release.
- Use the exact inspected change set and restricted environment-specific CloudFormation code role. Complete backend update, assets-before-index web upload, invalidation, served-byte checks, API health and unauthenticated denial before recording accepted `status`/`last-success`.
- Unknown/active outcomes or failed durable checkpoints retain the matching owner lock for scoped reconciliation. Failed automation does not authorize manual fallback, stale-lock removal or data restoration.

The delivery template already derives role, artifact and schedule scopes from the selected environment. Live PROD policy/trust readback must be qualified before activation; local fixtures do not establish installed permissions or AWS handler success. Do not grant provisioning authority to ordinary CI.

## Local validation

Root lint/typecheck/build, the 15-check core and eight affected audited checks passed. The user waived independent review and requested a focused author review; that review found no remaining material issue. The implementation changed deployment tooling/workflows and their contracts only. The [R11 result](plans/2026-12-04-aws-project-environment-isolation.md#r11-prod-automatic-code-publication) retains failed-check history and the sandbox fixture retry boundary.

## First activation and acceptance

1. Complete local validation and scoped review, then obtain the applicable task commit, TEST integration/publication and separate `main` promotion authorization. Preserve the existing TEST-first delivery sequence.
2. With no competing PROD operation, verify the exact existing PROD resource/runtime/dependency state and complete source manifests. Confirm data readiness once using the already accepted original-database handover and December 9 user acceptance; do not restore, copy data or replay migrations. Keep all thirteen historical holiday dates, pending states and attempt history unchanged.
3. Under separately authorized infrastructure/configuration scope, reconcile the existing PROD delivery roles with the reviewed template, configure the branch-restricted `fl-prod` Environment and independently checked protected metadata, and register complete PROD migration/infrastructure/delivery approvals under the PROD lock. Do not copy TEST approval records or invent release success. This implementation does not add a general provisioning/recovery/registration executor.
4. Enable `FL_PROD_AUTO_DEPLOY_ENABLED` only under explicit activation scope and use the configured hosted mechanism for the identified accepted `main` commit. Do not use a probe push or bypass a failed release. On success, correlate hosted jobs, exact commit/digest, completed stack/change set, real accepted state and lock absence; report authenticated UI acceptance separately when the promoted application changes require it.

After the first accepted publication, eligible application changes follow `main` push -> successful CI -> automatic PROD publication without an extra per-release manual data-confirmation step. Migrations, infrastructure/configuration changes and data repairs retain their separate verification/registration authorization. A request to implement the route alone does not authorize commit, push, live activation or the first production release.
