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

Full migration/infrastructure/delivery manifest registration, the restricted fl-test GitHub Environment and the actual hosted push/publication are pending. Do not infer success from local fixtures or configuration. Last-success must be created only by the actual successful publication. Private operator receipts are under ignored .local/fl-rebuild/r6-r10-20261208/ in the original workspace.
