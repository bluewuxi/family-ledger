# Environment Isolation Deployment and Scheduled Execution Acceptance

**Date:** 2026-12-09 (Pacific/Auckland).
**Tracking:** [Issue #148](https://github.com/bluewuxi/family-ledger/issues/148), [environment isolation plan](../plans/2026-12-04-aws-project-environment-isolation.md).
**Status:** TEST automatic deployment and actual PROD five-schedule execution are verified. Thirteen user-confirmed historical holiday/closure dates remain preserved. PROD real-user acceptance is complete by user report on December 9; subsequent [normal automatic release qualification is accepted](2026-12-09-prod-automatic-deployment.md).
**Documentation branch:** `codex/issue-148-environment-isolation`, created from verified local/remote `test` at `d36f59308b2b34038d1b65a013dfe55ba5830096`. The documentation was subsequently delivered with R11; see the [automatic-publication receipt](2026-12-09-prod-automatic-deployment.md).

## TEST automatic deployment

The initial [CI #85](https://github.com/bluewuxi/family-ledger/actions/runs/48151142423) attempt passed build, validation, release-artifact construction and AWS authentication, but failed the complete delivery-manifest gate before acquiring the release lock or publishing the application. Infrastructure/delivery approval version 3 still described `ec44c6f`; the triggering commit changed `.github/workflows/ci.yml`, `.github/workflows/deploy-fl-test.yml` and `tsconfig.verification.json`.

The user confirmed the pipeline change had been reviewed in its separate issue and waived repeat review for the baseline update/retry. Registration used the maintained `collectDeliveryManifest` implementation on the clean exact TEST commit, fresh bound-target/runtime checks and the shared owner-checked deployment lock. The complete infrastructure/delivery approval advanced to version 4 for `d36f593`; infrastructure/target hashes and the complete migration manifest matched their prior approvals. Migration approval was preserved. Registration applied no SQL and wrote no release-success state; accepted readback preceded owner unlock.

[Attempt 2](https://github.com/bluewuxi/family-ledger/actions/runs/48151142423/attempts/2) completed successfully for `d36f59308b2b34038d1b65a013dfe55ba5830096`: `build`, `deploy-fl-test / validate` and `deploy-fl-test / deploy` all succeeded. Publication used the existing automatic workflow, with no manual application deployment fallback.

Post-publication readback at 2026-12-09 09:40 Pacific/Auckland confirmed:

- Approval version 4 contains the complete current delivery manifest.
- `status` and `last-success` both record the exact commit as `accepted`, with artifact digest `8082edfb069b29bb7179c19e2bc3a273f6353a1d36fdad67b117d9b306cae061`.
- The TEST application stack is `UPDATE_COMPLETE`; the deployment lock is absent.
- API health returned 200, unauthenticated dashboard access returned 401, and public configuration contains only the correct TEST `apiBaseUrl`.
- Custom domains, enabled runtime and enabled schedules remain configured. No PROD deployment, SQL/data repair or new authenticated browser acceptance was performed.

Private registration/readback receipts are under ignored `.local/fl-rebuild/baseline-retry-20261209/`. Credentials and service secrets are excluded from this record.

## PROD scheduled execution

Read-only Scheduler configuration, CloudWatch handler events, `job_runs` and `data_provider_runs` were correlated. All five schedules are enabled with their existing timezone, cadence, target payload and retry configuration. The following are actual executions, not acceptance inferred from enabled configuration. Times below are Pacific/Auckland on **2026-12-08**.

| Schedule | Observed execution | Result |
| --- | --- | --- |
| FX | 11:05:26-11:05:30 | Succeeded; Frankfurter inserted three records |
| General prices | 11:10:38-11:10:47 | Succeeded; 12 records: Yahoo Finance seven, Eastmoney three and Kernel estimates two; all provider runs succeeded |
| FundRock NAV | 20:00:49-20:00:54 | Succeeded; two records, with a successful FundRock provider run |
| Ledger backup | Scheduled at 12:00; completed 12:00:18 | Succeeded; job recorded 10,536 exported records. This observation did not download or restore the backup |
| Portfolio snapshot maintenance | 11:30:28 failed; 11:31:50 retry failed; 11:33:46 retry succeeded | Same scheduled event throughout. Final retry processed zero dates after earlier attempts deferred historical pending dates; success does not mean those dates became available |

PROD's 15 failed snapshot job rows in this observation consist of two maintenance-batch failures and thirteen per-date failures. They are not fifteen separate Scheduler executions. Successful per-date rows can also be generated within the price job, so database row counts alone do not establish Scheduler success; the handler event correlation supplies that evidence.

## TEST snapshot diagnosis and preserved historical dates

TEST's 2026-12-08 11:30:02 maintenance attempt failed with `Snapshot remains pending required historical inputs.` The same scheduled event retried at 11:31:16 and succeeded at 11:31:19, processing three dates. The fourteen failed job rows consist of one maintenance-batch failure plus thirteen historical per-date failures.

Both environments retain the same thirteen pending dates in 2026: May 25; June 19; July 3; August 31; September 7 and 25; October 1, 2, 5, 6, 7 and 26; and November 26. These are the user-confirmed holiday/closure exceptions already preserved by the [November 28 audit and acceptance](2026-11-28-post-backfill-snapshot-audit.md). The user reconfirmed that disposition on December 9, including October 26 and November 26. There are no missing required FX inputs in these pending rows.

The current weekday eligibility rule requires correctly dated prices; it has no automatic holiday-calendar exception. Persisting an unavailable date schedules its next attempt one day later. A batch reports failure when dates remain pending, while a later retry can succeed because those dates are cooling down. This explains recent failure timestamps for old valuation dates and the subsequent successful retries without historical repair.

Operational acquisition labels are less specific than the accepted holiday disposition: 38 instrument/date requests already carry `USER_CONFIRMED_MARKET_CLOSURE`; the October 26 Kernel request and November 26 FundRock request retain `HISTORY_UNSUPPORTED`. Four November 26 Yahoo requests retain failed-acquisition history (TEST retry after nine attempts; PROD needs-attention after ten). These labels were read, not rewritten. The November 26 FundRock instrument's selected prior price is Adminis, which does not qualify for the FundRock-only weekday carry rule; the earlier audit documents that boundary.

At the read-only checkpoint, both environments' December 7 snapshot was invalidated by the December 8 evening FundRock input update, with repair starting December 7. That is pending work for the next normal maintenance window, distinct from the thirteen accepted historical exceptions. This record makes no claim about a later scheduled execution that was not observed.

No manual job invocation, price backfill, snapshot recalculation, pending-state cleanup, acquisition-label rewrite, schedule change or database mutation was performed by this audit. Private read-only receipts are under ignored `.local/fl-rebuild/scheduled-audit-20261209/`; full secrets, financial values and source bodies are excluded here. Original failure and historical acceptance evidence remain intact.

## PROD real-user acceptance

On December 9 the user confirmed completion of the previously listed work item 1: real-user PROD login, affected pages, retained files, authorized trading-password reveal and visual acceptance. This is user-reported acceptance; no additional agent browser session or per-viewport evidence matrix was collected. It does not enable PROD automatic deployment.

## Remaining acceptance and scope

- Real-user PROD acceptance is complete by the user confirmation above; retain its evidence boundary.
- The user subsequently selected PROD automatic publication using the TEST method. Follow R11 in the plan and the [PROD contract](../prod-auto-deployment.md) for local validation, authorized source delivery, initial original-data readiness/complete approval registration, live activation and first hosted acceptance. TEST approval version 4 does not qualify PROD.
- As a non-blocking operational follow-up, observe the next normal snapshot maintenance execution for the December 7 invalidation after the evening FundRock update. Do not manually invoke a job or infer that later result from this checkpoint.
- Preserve the thirteen historical holiday dates without repair or deletion. Any future holiday-policy change is a separate product/data decision, not a remaining isolation repair.
- Retained legacy data, storage, logs, certificates and the operator stack remain protected. Further disposition is optional, separately authorized work; the reused TEST web certificate remains a serving dependency. Old application/delivery stack deletion is already complete.
- Subsequent authorized TEST-first delivery and successful PROD automatic publication are recorded in the [R11 release receipt](2026-12-09-prod-automatic-deployment.md). This earlier checkpoint retains its original scheduled-observation limits.

Documentation evidence/meaning/link review, reviewed `verify:docs` and `git diff --check` passed for the local documentation set. Application build checks and new visual acceptance do not apply to these prose-only changes; the already accepted TEST deployment is separate from publication of these edits.
