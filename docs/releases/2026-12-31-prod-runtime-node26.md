# PROD Lambda upgrade to Node.js 26

On 2026-12-31 (Pacific/Auckland), [issue #173](https://github.com/bluewuxi/family-ledger/issues/173) reached [Stage 3](../plans/2026-12-30-upgrade-nodejs.md) under separate production authorization. The merge from `test` at `a412b6a` to `main` at `f7f2dfb7eafceaeb650e7b15ce7094bd2376cab4` preserved the exact [TEST-qualified tree and receipt](2026-12-31-test-runtime-node26.md).

## Independent infrastructure update

- [Attempt 1](https://github.com/bluewuxi/family-ledger/actions/runs/52907665375/attempts/1) passed build and validation. Publication stopped before taking the lock. The prior baseline did not cover the new runtime and deployment controls. The publisher reported a generic error. Observed CloudTrail events for its session were reads.
- Independent L3 review covered the promotion and operator procedure. With CI idle and no recent scheduled job invocations observed, the operator verified the original database binding and all three deployment roles against the accepted [custom-domain configuration](2026-12-08-prod-schedules-and-domains.md). No IAM changes or TEST automation roles were applied to PROD.
- Under the exclusive PROD lock, the operator preserved the live template's parameters and code references, uploaded the runtime-only template privately and verified its checksum. Change set `node26-f7f2dfb7eafc` contained six in-place Lambda runtime changes from `nodejs22.x` to `nodejs26.x`, five dynamic schedule target references and one conditional log-retention service token reference. The operator verified the resolved targets and executed the inspected change set once.
- CloudFormation reached `UPDATE_COMPLETE`. The full change-set ID matched the preview and reported `EXECUTE_COMPLETE`. Physical IDs, function code hashes, non-runtime configuration and schedules were unchanged at this checkpoint. After readiness and endpoint checks, the operator registered the independently computed PROD infrastructure and delivery manifests, verified version 5 (previously 4) and released the lock. Migration approval remained unchanged at version 5.

## Hosted release and independent checks

[Attempt 2](https://github.com/bluewuxi/family-ledger/actions/runs/52907665375/attempts/2) retried the failed PROD job on the same commit. The workflow passed. The TEST publisher was skipped as expected.

- Both release records agreed on the accepted commit and artifact digest. Last-success advanced from version 17 to 18. The normal code execution role was restored and the deployment lock was absent.
- All six functions were active on Node.js 26 with successful updates. All five schedules remained enabled with their expected configurations.
- The public homepage and both JavaScript entries returned HTTP 200. The public configuration pointed to the PROD API. Health returned HTTP 200 with status `ok` and the anonymous dashboard request returned HTTP 401.
- No migrations, data copies, manual business job invocations or authenticated UI tests were performed.
