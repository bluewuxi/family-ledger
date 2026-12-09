# PROD Schedules and Domains

**Date:** 2026-12-07–08 (Pacific/Auckland); final verification on December 8.
**Status:** Five PROD schedules enabled and PROD web/API custom domains accepted. First scheduled runs and real-user login/page/file acceptance remain pending.
**Subsequent observation:** The [December 9 read-only acceptance](2026-12-09-isolation-runtime-acceptance.md#prod-scheduled-execution), tracked in [issue #148](https://github.com/bluewuxi/family-ledger/issues/148), verifies actual execution of all five PROD tasks, including snapshot success after retries. Thirteen user-confirmed historical holiday dates remain untouched. Real-user PROD acceptance is complete by December 9 user report; normal release qualification remains pending. The status above preserves this operation's original checkpoint.
**Baseline:** [Controlled runtime activation](2026-12-07-prod-controlled-runtime-activation.md), executable main `acff1c6839a547024e54660efbb9d67c29b8b7a8` (accepted CI #75). The user explicitly authorized schedule activation, domain connection and minimal trial/repair/retry, waiving additional independent review. No commit, push or merge occurred.

## Execution and repairs

Changed only EnableScheduledJobs in the existing application stack first. Preview contained exactly five Scheduler State changes; complete timing, timezone, target, payload and retry configuration remained identical. Accepted live runtime/schedule readback. No business job was manually invoked.

Created the issued web certificate in us-east-1, then connected the existing application to [fund.kidrawer.com](https://fund.kidrawer.com) and [fund-api.kidrawer.com](https://fund-api.kidrawer.com). Existing bootstrap, application code/artifacts, database binding, credentials, files and storage identities were retained. Updated only public config.json to the custom API origin with an ETag condition, preserved its prior version and completed CloudFront invalidation.

Actual AWS failures were repaired on the same owned stacks: ACM request-tag availability, delivery-role metadata/rollback permissions, API Gateway domain creation authorization and its exact encoded TagResource PUT path. Failed delivery rollback was recovered without skipping resources. Scope stayed within the new PROD resources and exact PROD DNS names. API domain creation requires the regional domain collection POST permission; modifications/tagging remain restricted to the intended domain. Failed application attempts retained successful resources; no stack, bucket, table or log cleanup/rebuild was needed.

The existing provisioning base policy was retained with a separate domain-only inline policy; its final aggregate size is 9,556 bytes. Runtime API-role policies and attachment bucket policy were verified equal before/after, including configuration-identical ARN propagation. The generated-domain source-profile check initially rejected the successful custom-domain stack; the private acceptance probe was corrected for the explicitly approved DomainMode, retaining exact parameter/template/live checks.

## Acceptance and limits

- Application and delivery stacks reached UPDATE_COMPLETE; CloudFront is Deployed with the correct issued certificate, A/AAAA records and owned API mapping.
- Web and API health HTTPS returned 200; private accounts without a token returned 401. Public config, preflight origin and CSP match the PROD domains.
- All five PROD schedules are ENABLED. First executions remain pending until observed; no scheduled success is inferred from activation.
- All five new TEST schedules remain ENABLED with full configuration hashes unchanged; TEST DNS is unchanged. Old five schedules remain DISABLED and the old API remains paused; old file-route containment remains in force.
- Exact owner-lock deletion and absence were verified. Real-user login/page/file/secret acceptance was not performed or bypassed. No authenticated visual acceptance or ordinary release registration is claimed.

Private immutable intents, failure events, template/policy versions and acceptance receipts are under ignored `.local/fl-rebuild/prod-domains-20261207/`. Key receipts: `schedules-accepted.json`, `certificate-accepted.json`, `api-tag-permission-repair-accepted.json`, `application-domains-accepted.json`, `public-domains-accepted.json` and `completed.json`. Secrets, credential verifiers and tokens are excluded. Preserve current original-RDB/file state and continue with compatible forward fixes; do not restore stale data or reenable old writers.
