# New TEST User Acceptance — 2026-12-07

## Outcome and evidence

On 2026-12-07 (Pacific/Auckland), the user confirmed manual login to the new `fl-test` environment and acceptance of its login flow and main pages. This is user-reported acceptance following the completed current-password-verifier transfer, separate from the earlier operator data checks.

The user's statement in the task chat was:

> 我已经手动登录，验收了新 TEST 的登录和主要页面

| Area | Recorded result |
| --- | --- |
| Real-user login | Passed, manually performed and reported by the user |
| Main pages | Accepted by the user; individual page names and detailed scenarios were not specified |
| Account / role coverage | Not specified; do not infer that both enabled accounts or all permission cases were exercised |
| Viewports / themes / languages | Not specified; this record does not establish the five-viewport responsive acceptance procedure |
| Financial mutations, password changes, trading-password reveal and file downloads | Not specifically reported; no acceptance claim for those operations |

The agent did not perform or independently repeat the user's browser checks. No screenshot, exact test time or detailed checklist was supplied. The applicable environment is the newly prepared TEST instance on its generated HTTPS endpoint, not the still-serving legacy TEST instance or the reserved final TEST domains. Private accepted runtime metadata identifies the endpoint; this report adds no credentials or private infrastructure identifiers.

## Scope and remaining gates

The login and main-page acceptance items are complete within the scope reported by the user. Do not describe them as still user-deferred. Broader role-specific, workflow-specific or responsive acceptance is not established by this report and is not waived.

This documentation update performs no application deployment, database/authentication mutation, schedule activation, release registration, GitHub configuration, domain/ref change, commit or push. Scheduled jobs remain disabled; normal release and later cutover gates retain their own procedures. Original restore, bootstrap, file-copy and verifier-transfer evidence remains unchanged.

## Related records

- [New TEST operator record](../operations/fl-test-rebuild.md#user-reported-login-and-main-page-acceptance)
- [Current-verifier recovery procedure](../operations/auth-recovery.md#current-verifier-transfer-into-an-isolated-environment)
- [Isolation design](../specs/2026-12-04-aws-project-environment-isolation-design.md)
- [Implementation plan](../plans/2026-12-04-aws-project-environment-isolation.md#database-and-dependency-preparation)
