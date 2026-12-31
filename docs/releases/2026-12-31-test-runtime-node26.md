# Isolated TEST Runtime Automation Bootstrap and Node.js 26 Upgrade

**Date:** 2026-12-31 (Pacific/Auckland)  
**Tracking:** [Issue #173](https://github.com/bluewuxi/family-ledger/issues/173) (kept open; PROD Stage 3 remains out of scope and separately authorized)  
**Plan:** [TEST infrastructure automation and Lambda Node.js 26](../plans/2026-12-31-test-infra-node26.md)  
**Status:** Complete and accepted on isolated TEST (`test` at `be1eb6c808b8349d7c60671b0e9166612da816a2`, pinned preparation tool `942d099a648237e9b551cfd6f32161c6a7054b27`). PROD was untouched (`deploy-fl-prod` skipped).

## Authorized Bootstrap, Recovery, and Pin Rotation Sequence

All AWS control-plane operations were explicitly authorized, executed under `/fl/test/delivery/lock` with private sanitized journals under ignored `.local/fl-rebuild/test-runtime-bootstrap-20261231/`, and verified with five-role `verifyDeliveryPolicies` and `assertInstalledDelivery` readbacks plus IAM `simulate-principal-policy` isolation checks before lock release.

1. **Initial delivery bootstrap (`fl-test-delivery`):**
   - An initial fail-closed preview caught a fourth change (`Modify ProvisioningRole.Properties.Policies`) caused by a leftover R9 temporary inline policy (`TestCustomDomainsOnly`) from the [2026-12-08 TEST domain cutover](2026-12-08-test-domain-cutover.md), stopped before execution, and released the lock with zero mutations.
   - After explicit authorization to revoke the leftover R9 policy alongside adding `TestRuntimeDeliveryRole`, `TestRuntimeExecutionRole`, and `TestRuntimeSeparation` (pinned initially to `3aea83589895b78b2bd771a61974b56b59a322bc`), the inspected four-change update reached `UPDATE_COMPLETE`, passed five-role `verifyDeliveryPolicies`, `assertInstalledDelivery`, and 12 IAM effective-policy isolation simulations, and released the lock.
2. **Hosted run `52899317829` (`bed01f6`) diagnosis, stale lock recovery, and two-role IAM repair:**
   - [Run 52899317829](https://github.com/bluewuxi/family-ledger/actions/runs/52899317829) proved hosted nested reusable workflow identity checks, AWS OIDC assumption with `job_workflow_ref` + `ref` + `sub` + `aud`, target verification, migration check, control-digest matching, lock acquisition, six-function readback, and private S3 runtime template upload, then stopped fail-closed at `runtime-preview` (`CreateChangeSet`: `S3 error: Access Denied`) with zero application mutations and retained lock `test-runtime-52899317829-1`.
   - Independent L3 review also identified two missing least-privilege permissions on `TestRuntimeExecutionRole` (`iam:GetRole` on the four existing TEST roles and `iam:PassRole` on the three existing TEST Lambda roles conditioned on `iam:PassedToService: lambda.amazonaws.com`).
   - Under explicit recovery and IAM authorization, the reconciled stale lock (`test-runtime-52899317829-1`) was released, commit `53ec97b717e81f27e238bea7aa55f56bc31f275b` added those two `TestRuntimeExecutionRole` statements plus `s3:GetObject` on the runtime artifact prefix for `TestRuntimeDeliveryRole`, and the exact two-role `fl-test-delivery` update reached `UPDATE_COMPLETE` and passed five-role readback and seven isolation simulations.
3. **Hosted run `52902475459` (`53ec97b`) preview finding and pinned tool rotation:**
   - [Run 52902475459](https://github.com/bluewuxi/family-ledger/actions/runs/52902475459) created the 12-change CloudFormation preview (`release-runtime-52902475459-1`, `CREATE_COMPLETE` / `AVAILABLE`: six `AWS::Lambda::Function` `Runtime` modifications, five `AWS::Scheduler::Schedule` dynamic `Target` reevaluations, and `ProjectLogRetention` dynamic `ServiceToken` reevaluation), then stopped before execution and automatically verified quiescence and released the lock because `assertRuntimePreview` rejected CloudFormation's `Replacement: Conditional` / `RequiresRecreation: Conditionally` on `Custom::ProjectLogRetention` `ServiceToken`.
   - Commit `942d099a648237e9b551cfd6f32161c6a7054b27` narrowed conditional acceptance strictly to `ProjectLogRetention` (`Custom::ProjectLogRetention`) `Properties.ServiceToken` (`Fn::GetAtt: [LogRetentionFunction, Arn]`) while keeping `LogRetentionFunction` and all other resources strictly non-replacing; local validation and independent L3 review passed.
   - Under explicit rotation authorization, `fl-test-delivery` rotated `TestRuntimeToolSha` to `942d099a648237e9b551cfd6f32161c6a7054b27` (single `Modify TestRuntimeDeliveryRole.Properties.AssumeRolePolicyDocument` change, `Replacement: False`), passed five-role `verifyDeliveryPolicies` and `assertInstalledDelivery`, released the lock, and updated `FL_TEST_RUNTIME_TOOL_SHA` and `FL_TEST_RUNTIME_CONTROL_DIGEST` on `fl-test` for caller pin commit `be1eb6c808b8349d7c60671b0e9166612da816a2`.

## Hosted Qualification Evidence

- **Branch / Commit:** `test` at `be1eb6c808b8349d7c60671b0e9166612da816a2` (fast-forwarded from `task/test-infra-node26`, preserving tool commit `942d099a648237e9b551cfd6f32161c6a7054b27`).
- **Workflow Run:** [CI #169 (Run 52904620127)](https://github.com/bluewuxi/family-ledger/actions/runs/52904620127)
  - `build`: **Passed** (2m25s, Ubuntu 24.04, Node.js 26).
  - `deploy-fl-test / validate`: **Passed** (2m5s).
  - `deploy-fl-test / prepare / prepare`: **Passed** (3m58s) — verified pinned workflow `@942d099`, OIDC `job_workflow_ref` + `ref`, updated all six TEST Lambda runtimes from `nodejs22.x` to `nodejs26.x`, verified serving health and private denial, registered infrastructure baseline version 14 (`3348` bytes, `evidence: CI 52904620127-1`), and released the lock.
  - `deploy-fl-test / deploy`: **Passed** (6m30s) — built and packaged with SAM `1.176.0` on Node.js 26, updated backend code and restored `fl-test-code-execution-role`, published web assets and completed CloudFront invalidation, verified static assets, runtime health, private denial, and six `nodejs26.x` functions, and recorded `last-success` (`status: accepted`, digest `eae2240327ee93d516888ae3bcd248e437224ed6810312637282519cd38bf8d9`).
  - `deploy-fl-prod`: **Skipped** (expected for `test` branch).

## Independent Post-Rollout Live Verification

- **Six TEST Lambda functions:** `fl-test-api`, `fl-test-update-fx-rates`, `fl-test-update-prices`, `fl-test-portfolio-snapshots`, `fl-test-backup-ledger-data`, and `fl-test-log-retention` all verified `Active`, `Successful`, and `nodejs26.x`; inline `fl-test-log-retention` `CodeSha256` remained unchanged (`u3E9Scy+5b9cv6F4rGS7Owb0YOxi4v2F6fMuAVf0ivQ=`).
- **Schedules:** All five `fl-test-jobs` schedules (`update-fx-rates`, `update-prices`, `fundrock-nav`, `portfolio-snapshots`, `backup-ledger-data`) verified `ENABLED` without manual business job invocation.
- **Stack service role & locks:** `fl-test` verified `UPDATE_COMPLETE` with `fl-test-code-execution-role` restored; `/fl/test/delivery/lock` verified absent.
- **SSM baselines:** `/fl/test/delivery/approvals/infrastructure` verified at version `14` (`3348` bytes, commit `be1eb6c808b8349d7c60671b0e9166612da816a2`); `/fl/test/delivery/approvals/migrations` verified untouched at version `9`; zero SQL or database changes occurred.
- **Public endpoints:** `https://test-fund-api.kidrawer.com/health` returned `200` (`{"success":true,"data":{"status":"ok"}}`), `https://test-fund-api.kidrawer.com/dashboard` returned `401`, and `https://test-fund.kidrawer.com/config.json` returned `200` (`{"apiBaseUrl":"https://test-fund-api.kidrawer.com"}`).
- **Visual acceptance:** Not applicable (no frontend UI, layout, copy, or interaction changes).
