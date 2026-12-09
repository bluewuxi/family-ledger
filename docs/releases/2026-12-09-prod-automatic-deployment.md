# First PROD Automatic Deployment Acceptance

**Date:** 2026-12-09 (Pacific/Auckland).  
**Tracking:** [Issue #148](https://github.com/bluewuxi/family-ledger/issues/148), [R11](../plans/2026-12-04-aws-project-environment-isolation.md#r11-prod-automatic-code-publication).  
**Status:** Accepted. The main-only PROD publisher is enabled and its first production publication passed all release gates.

## TEST-first source delivery

| Accepted source | Hosted result | Complete infrastructure/delivery approval |
| --- | --- | --- |
| TEST `4cd32c4820656038adceeb2cb52fff098e1db9b9` | [CI #86](https://github.com/bluewuxi/family-ledger/actions/runs/48211702687), automatic deployment succeeded | TEST version 5 |
| TEST `3ba0c59c365da30676c2ad66d02373614efff72a` | [CI #88](https://github.com/bluewuxi/family-ledger/actions/runs/48216919698), corrected publisher succeeded | TEST version 6 |
| main `865b8631e16cd7ac8faa554bda8ce6bf80af9e2e` | [CI #89](https://github.com/bluewuxi/family-ledger/actions/runs/48218776547), first successful PROD automatic deployment | PROD version 2; migration version 1 unchanged |

Both TEST publications have real accepted status/last-success and absent-lock receipts. The final main merge preserves main history and has exactly the accepted TEST tree. Root lint/typecheck/build and the original 23 distinct selected offline checks passed. The backend correction additionally passed the five focused target/delivery/deployment/CI-policy/docs checks and root checks. The user waived independent review and requested focused author review of changed/new parts; no independent review is claimed.

## Activation and retained gates

The user explicitly authorized source delivery, main promotion, PROD configuration/activation and first publication. A separate payload/destination confirmation approved the non-credential `fl-prod` Environment metadata. The Environment admits only the `main` branch, uses the existing exact OIDC trust and independently verified PROD target/original-database handoff, and contains no passwords, service keys or user records. `FL_PROD_AUTO_DEPLOY_ENABLED=true` was read back before the final main push.

Installed PROD delivery-role trust/policies were verified. A reviewed role-only CloudFormation update supplied the code execution role's existing-role reads and unchanged-Scheduler handler permissions already used by TEST. Its exact two-resource, no-replacement preview completed; the delivery role's policy content remained identical, and all three installed roles matched the reviewed policies/trust with no managed attachments. No provisioning permission was added to ordinary CI.

Complete migration and infrastructure/target/delivery manifests were registered under the PROD owner lock after fresh runtime and original-data readiness verification. The full migration record includes all 61 tracked entries. Shortening only its evidence reference to `#148` resolved the SSM standard-parameter size limit without omitting any entry. The later correction updated only infrastructure/delivery approval to version 2; migration approval version 1 was read back unchanged. Registration applied no SQL and wrote no release-success record.

## Failed qualification and correction

Initial main promotion `d6ebdf7` matched accepted TEST and passed [CI #87 attempt 1](https://github.com/bluewuxi/family-ledger/actions/runs/48213346586/attempts/1) while PROD remained disabled. After activation, [attempt 2](https://github.com/bluewuxi/family-ledger/actions/runs/48213346586/attempts/2) passed CI and PROD validation but stopped at the backend adapter's remaining TEST-only stack guards, before release-lock acquisition, change-set creation or application mutation. Correlated CloudTrail events in the failure interval were read-only. The switch was paused while a regression reproduced `Invalid code-release scope` and the adapter was corrected to bind its ARN/name checks to the explicitly selected environment and reject cross-environment targets. The correction followed TEST CI #88 before main promotion and complete PROD approval update.

An earlier role-preview request incorrectly supplied an operator role as the CloudFormation service role and was rejected before change-set creation. The corrected preview omitted that override, preserving the delivery stack's existing role arrangement. Failed-preview and oversize-registration receipts remain preserved; no manual application deployment substituted for failed automation.

## Actual PROD publication acceptance

CI #89 `build`, `deploy-fl-prod / validate` and `deploy-fl-prod / deploy` succeeded; TEST publication was correctly skipped. Production publication completed at approximately 16:18 Pacific/Auckland. Independent readback at 19:17 confirmed:

- `/fl/prod/delivery/releases/status` and `last-success` both accept the exact main commit above, with digest `8c04d57e85b3d3402212ad14a6050a45ed4afb16e3ee21a1960e697433f21fe3`.
- The application stack is `UPDATE_COMPLETE` and its recorded change set is the exact `release-48218776547-1`, with `EXECUTE_COMPLETE`. Only the five existing Lambda functions and five configuration-identical schedule references were modified, all without replacement; the publisher verified code-only scope and live configuration equivalence.
- The PROD owner lock is absent. The workflow completed assets-before-index publication, CloudFront invalidation and exact served-file verification before accepting the release.
- Public API health returned 200 with the expected healthy payload; unauthenticated dashboard access returned 401. Public runtime configuration points to the correct PROD API.
- A read-only transaction against the independently verified original PROD database confirmed all thirteen historical holiday dates remain pending. No SQL mutation, TEST data promotion, manual business-job invocation, acquisition-label rewrite or historical cleanup occurred.

Private operator/readback receipts are retained under ignored `.local/fl-rebuild/prod-auto-rollout-20261209/` and `.local/fl-rebuild/r11-correction-20261209/`. Credentials, private configuration payloads and financial/user data are excluded from this record. Real-user PROD acceptance remains the earlier December 9 user report; this deployment tooling change introduced no UI behavior and required no new browser acceptance.

## Ongoing operation and remaining scope

Eligible `main` pushes now run CI and automatically publish PROD through the [retained release gates](../prod-auto-deployment.md). There is no recurring manual data-readiness confirmation for ordinary code releases. Migration/infrastructure/configuration changes and data repairs retain their independent authorization, verification and approval-registration requirements.

R11 has no remaining release blocker. The [earlier runtime receipt](2026-12-09-isolation-runtime-acceptance.md) retains its separate, non-blocking next-normal-snapshot observation; this release does not claim that unobserved result. Optional retained-resource disposition requires separate authorization and must preserve the serving TEST certificate. All thirteen historical holiday exceptions and failed-attempt history remain untouched.
