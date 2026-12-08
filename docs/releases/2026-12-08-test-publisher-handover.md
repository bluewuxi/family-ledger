# TEST Publisher Handover (R6/R10)

**Date:** 2026-12-08 (Pacific/Auckland).
**Status:** R6 legacy publishing retirement and local test fast-forward accepted; R10 baseline registration and hosted publication verification pending.
**Scope:** The user explicitly requested legacy publishing retirement, test-branch takeover and new TEST automatic publication verification, preserving PROD and old stacks/certificates. This includes the necessary test-only source/configuration/baseline and push validation. No database migration, manual deployment fallback, PROD release or old-resource deletion is included. See the [remaining plan](../plans/2026-12-04-aws-project-environment-isolation.md#remaining-work-test-domains-first).

## Retirement and source

No GitHub run was active/queued/waiting at preflight. The old publishing role was last used on December 3, beyond its two-hour maximum session. The legacy workflow and TEST_AUTO_DEPLOY_ENABLED were disabled. An exact old delivery-stack update modified only its publishing role: explicit OIDC trust denial and a permanent Deny-all policy contain new assumptions and any issued sessions. Role identity, runtime roles, shared OIDC, stacks and data were preserved. Installed-policy simulation returned explicit deny for publishing actions.

The existing test checkout was fast-forwarded from the old application lineage to accepted main without rewriting history. Independently owned backup-recovery documentation was saved in an identified Git stash and is to be restored after the clean-source operator checks; it is excluded from this release. The R9/plan documentation belongs to this handover change set.

Ordinary publication now requires test/custom domains at workflow, event, current-head and target gates. Disconnected creation keeps feature/generated-domain guards. Existing-resource code publication checks the owned stacks/runtime directly rather than redoing account-wide creation-collision discovery. Complete manifest, code-only, lock, runtime/auth/database/financial and schedule checks remain in force. PROD is still operator-run.

## Validation and pending delivery

Focused fixture verification first failed on the old feature-only admission, then passed after the scoped correction. fl-targets, fl-delivery, fl-resources and CI-policy fixtures passed; root lint/typecheck/build passed. Effect review confirmed unchanged synthetic fixture effects and no new live transport/mutation in verification. Independent source review found no material issue; its remote-auth qualification was resolved by confirming the repository is public.

Complete migration (60 SQL files plus .gitkeep), infrastructure and delivery manifests were registered for 703fce9 without SQL execution or fabricated success state. GitHub Environment fl-test was restricted to test and configured with the new role/target. The first actual test push passed CI/validation but publication failed and rolled back; acceptance remains incomplete. Private operator receipts are under ignored .local/fl-rebuild/r6-r10-20261208/ in the original workspace.

## First hosted failure and scoped correction

[Run 47917640572](https://github.com/bluewuxi/family-ledger/actions/runs/47917640572) reached CloudFormation execution. Four job functions could not resolve their existing IAM role ARN because fl-test-code-execution-role lacked iam:GetRole. CloudFormation completed rollback; template, code hashes, runtime, schedules and PROD were independently compared with the accepted before-state. The failed run was terminal and its exact owner lock was retained.

The prepared source fix grants only iam:GetRole on the existing TEST api/jobs execution roles. It adds no role mutation, PassRole or business-data permission. Completed rollback is accepted only for code-release metadata verification; active rollback remains blocked and automatic lock-release correlation is unchanged. Exact IAM scope and completed/active rollback regressions failed before correction and passed afterward; incremental independent review found no material issue.

The user separately authorized this minimum IAM repair, terminal failed-owner lock recovery, baseline update and automatic retry. The repair preview changes CodeExecutionRole policy plus configuration-identical DeliveryRole CodeExecutionRole.Arn propagation; installed DeliveryRole permissions must remain unchanged. Recovery/application acceptance and the successful automatic retry are recorded after actual completion; no manual business deployment substitutes for the pipeline.

## Scheduler handler recovery

[Run 47922592523](https://github.com/bluewuxi/family-ledger/actions/runs/47922592523) passed build/validation and progressed past the Lambda role reads, then failed when CloudFormation resolved the existing Scheduler role. Rollback completed. The exact terminal run/lock owner, restored application template/code/runtime, unchanged schedule definitions and protected PROD configuration were independently reconciled before recovery.

The user explicitly authorized the Scheduler-path correction, failed-owner lock recovery, complete baseline update and automatic retry. The code execution role can read the existing Scheduler role, get/update only the five existing TEST schedules, and pass only that role to scheduler.amazonaws.com. These are the deployed AWS Scheduler resource handler's update permissions, not permission to change schedule configuration. Source/package equivalence, live schedule comparison and the executable code-only change-set gate remain required. No schedule creation/deletion, IAM mutation or cross-environment resource permission is added. Exact-resource/service-condition regressions and independent review cover this extension.

Remote test was fetched at 5487bfc, including the project-owned selective workflow and desktop plugin isolation rules. Execution continues in the user's selected D:/Projects/family-ledger test checkout. The previous worktree retains its original commit detached; saved independent documentation and transfer stashes remain preserved. No new issue is created: automatic approval review previously rejected issue creation as outside the explicit scope.

Scheduled executions during the authorization interval are assessed separately from release effects. The retry uses a fresh read-only revision/job checkpoint; routine scheduled data changes do not authorize manual data writes or schedule changes.
