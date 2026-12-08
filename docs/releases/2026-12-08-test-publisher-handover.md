# TEST Publisher Handover (R6/R10)

**Date:** 2026-12-08 (Pacific/Auckland).
**Status:** R6 and TEST R10 accepted. Code publication is ec44c6fba22aad111657906c8d4f469d91f01ffa; [actual push/CI/publication](https://github.com/bluewuxi/family-ledger/actions/runs/47989850385) passed. Complete success-state, lock, runtime/schedule/data and protected PROD comparisons passed. Old stacks/certificates and independently owned draft documents remain preserved.
**Scope:** The user explicitly requested legacy publishing retirement, test-branch takeover and new TEST automatic publication verification, preserving PROD and old stacks/certificates. This includes the necessary test-only source/configuration/baseline and push validation. No database migration, manual deployment fallback, PROD release or old-resource deletion is included. See the [remaining plan](../plans/2026-12-04-aws-project-environment-isolation.md#remaining-work-test-domains-first).

## Retirement and source

No GitHub run was active/queued/waiting at preflight. The old publishing role was last used on December 3, beyond its two-hour maximum session. The legacy workflow and TEST_AUTO_DEPLOY_ENABLED were disabled. An exact old delivery-stack update modified only its publishing role: explicit OIDC trust denial and a permanent Deny-all policy contain new assumptions and any issued sessions. Role identity, runtime roles, shared OIDC, stacks and data were preserved. Installed-policy simulation returned explicit deny for publishing actions.

The existing test checkout was fast-forwarded from the old application lineage to accepted main without rewriting history. Independently owned backup-recovery documentation was saved in an identified Git stash and was restored in its original worktree with its exact plan blob and README link; it is excluded from this release. The R9/plan documentation belongs to this handover change set.

Ordinary publication now requires test/custom domains at workflow, event, current-head and target gates. Disconnected creation keeps feature/generated-domain guards. Existing-resource code publication checks the owned stacks/runtime directly rather than redoing account-wide creation-collision discovery. Complete manifest, code-only, lock, runtime/auth/database/financial and schedule checks remain in force. PROD is still operator-run.

## Validation and registration

Focused fixture verification first failed on the old feature-only admission, then passed after the scoped correction. fl-targets, fl-delivery, fl-resources and CI-policy fixtures passed; root lint/typecheck/build passed. Effect review confirmed unchanged synthetic fixture effects and no new live transport/mutation in verification. Independent source review found no material issue; its remote-auth qualification was resolved by confirming the repository is public.

Complete migration (60 SQL files plus .gitkeep), infrastructure and delivery manifests were initially registered for 703fce9 without SQL execution or fabricated success. After the scoped correction, the unchanged migration confirmation was retained and the complete infrastructure/delivery confirmation was updated for ec44c6f. GitHub Environment fl-test permits only test, uses the exact new role/target and has new automatic publishing enabled. The legacy route remains disabled. Private receipts remain under ignored .local/fl-rebuild/r6-r10-20261208/ in the original workspace.

## First hosted failure and scoped correction

[Run 47917640572](https://github.com/bluewuxi/family-ledger/actions/runs/47917640572) reached CloudFormation execution. Four job functions could not resolve their existing IAM role ARN because fl-test-code-execution-role lacked iam:GetRole. CloudFormation completed rollback; template, code hashes, runtime, schedules and PROD were independently compared with the accepted before-state. The failed run was terminal and its exact owner lock was retained.

The first correction granted only iam:GetRole on the existing TEST api/jobs execution roles, without role mutation, PassRole or business-data permission. Completed rollback is accepted only for code-release metadata verification; active rollback remains blocked and automatic lock-release correlation is unchanged. Exact IAM scope and completed/active rollback regressions failed before correction and passed afterward; incremental independent review found no material issue.

The user separately authorized that repair, terminal failed-owner lock recovery, baseline update and automatic retry. The applied change modified CodeExecutionRole policy plus configuration-identical DeliveryRole CodeExecutionRole.Arn propagation; installed DeliveryRole permissions remained unchanged. The matching failed-owner lock was recovered only after terminal-run/rollback reconciliation, and the repair acquired/released its own lock. The b80de9e automatic retry then exposed the Scheduler dependency below.

## Scheduler handler recovery

[Run 47922592523](https://github.com/bluewuxi/family-ledger/actions/runs/47922592523) passed build/validation and progressed past the Lambda role reads, then failed when CloudFormation resolved the existing Scheduler role. Rollback completed. The exact terminal run/lock owner, restored application template/code/runtime, unchanged schedule definitions and protected PROD configuration were independently reconciled before recovery.

The user explicitly authorized the Scheduler-path correction, failed-owner lock recovery, complete baseline update and automatic retry. The code execution role can read the existing Scheduler role, get/update only the five existing TEST schedules, and pass only that role to scheduler.amazonaws.com. These are the deployed AWS Scheduler resource handler's update permissions, not permission to change schedule configuration. Source/package equivalence, live schedule comparison and the executable code-only change-set gate remain required. No schedule creation/deletion, IAM mutation or cross-environment resource permission is added. Exact-resource/service-condition regressions and independent review cover this extension.

The correction was applied and installed policies matched the reviewed template; DeliveryRole permissions remained unchanged. After the exact failed-owner recovery, the operation acquired/released its own lock. Infrastructure approval version 3 contains the complete ec44c6f manifests; unchanged migration approval was retained. The subsequent push passed all three hosted jobs. No manual application deployment substituted for automation.

Remote test was fetched at 5487bfc, including the project-owned selective workflow and desktop plugin isolation rules. Execution continues in the user's selected D:/Projects/family-ledger test checkout. The previous worktree retains its original commit detached; saved independent documentation and transfer stashes remain preserved. No new issue is created: automatic approval review previously rejected issue creation as outside the explicit scope.

Scheduled executions during the authorization interval are assessed separately from release effects. TEST FX succeeded at 11:05 (three inserted records), general prices at 11:10 (12), and backup at 12:00 (10,504), all on December 8 Pacific/Auckland. Snapshot maintenance had nine succeeded and 14 failed job records at the pre-retry checkpoint; this is mixed evidence, not full snapshot acceptance, and remains an independent follow-up. No job was manually triggered or repaired. The fresh read-only checkpoints at 17:46 and 18:02 had identical TEST/PROD revisions (2381/4904) and identical recent job records (27/29). Routine scheduled changes before those checkpoints do not authorize manual data writes or schedule changes.

## Final acceptance

- The actual automatic publisher wrote accepted status and last-success for ec44c6fba22aad111657906c8d4f469d91f01ffa with artifact digest 8082edfb069b29bb7179c19e2bc3a273f6353a1d36fdad67b117d9b306cae061; both records were read back, and the operation lock was absent.
- Existing-resource backend publication and frontend/static/health/private-denial verification passed on the final TEST domains. Stack parameters and all schedule definitions were unchanged.
- PROD configuration, main branch, ledger revisions and recent scheduled-job records matched the fresh retry checkpoint. Legacy runtime stayed paused; old application/delivery/certificate stacks remain retained and the reused web certificate remains attached to new TEST.
- Root lint/typecheck/build, focused target/resource/delivery/CI-policy/deployment fixtures, documentation checks and independent source reviews passed. No business/UI code changed; R9 user-reported login/main-page acceptance remains the browser evidence. Five-viewport and broader authenticated business-workflow acceptance were not repeated.
- Independently owned backup-recovery draft and README link were restored without inclusion in the handover commits. Git stash snapshots remain retained.

Next is a separate legacy deletion/retention review when requested; no stack, certificate, bucket or table deletion is authorized by these results. PROD steady-release qualification and pending scheduled/user acceptance remain outside this TEST handover.
