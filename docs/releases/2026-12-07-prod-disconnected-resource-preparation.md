# Disconnected PROD Resource Preparation

**Date:** 2026-12-07 (Pacific/Auckland).
**Status:** R8a resource preparation accepted. Database, runtime, scheduled execution and traffic handover remain unaccepted and outside this operation.
**Source:** Clean `main` at `acff1c6839a547024e54660efbb9d67c29b8b7a8`, previously accepted by [CI #75](https://github.com/bluewuxi/family-ledger/actions/runs/47739961934). No source commit, push or merge was performed during provisioning. Documentation was updated afterwards.
**Contracts:** [R8a plan](../plans/2026-12-04-aws-project-environment-isolation.md#r8a-independent-prod-creation-entry-and-resource-preparation), [preparation design](../specs/2026-12-04-aws-project-environment-isolation-design.md#independent-prod-creation-entry-preparation), and [operator procedure](../operations/fl-test-rebuild.md#independent-prod-creation-preparation).

## Accepted resources and holds

- Reused the accepted five-member delivery bootstrap; it was not rebuilt. Created and accepted the exact 40-member application stack, then completed generated endpoint and restricted delivery bindings. Physical ownership, tags, templates, parameters and stack/change-set completion correlation were read back.
- Accepted all 45 stack resources through the maintained metadata inventory, including required resource tags and documented parent-only wrappers. A separate new standalone operator role was used; its identity, trust, tags, session settings and attachment configuration were preserved across stage-policy changes.
- Rebuilt the accepted main frontend. Uploaded and byte-verified 29 static files, including public API configuration, at the owned generated distribution. Invalidated `/`, `/index.html` and `/config.json`; verified root/index byte equality and mutable cache headers. No API or business-runtime probe was performed.
- Database remains unbound. Five business functions retain zero reserved concurrency, and all five PROD schedules remain disabled. No database/credential initialization, secret transfer, retained-file migration, accepted runtime release or DNS/custom-domain operation occurred. The deployment helper is separate from business runtime.
- Owner locks were released after acceptance. The PROD parameter namespace is empty; no runtime secret, approval or successful-release marker was created.

## Actual repairs and current authorization

The user authorized new-only creation and minimal repair, then explicitly waived additional independent review in favor of trial, inspection, repair and retry. If repair cannot succeed, cleanup/recreation of the corresponding new unbound PROD stack and its orphaned resources is authorized for this operation only. Existing services, TEST resources/data and TEST schedules are excluded. No cleanup or recreation was needed.

The initial application worker stopped before execution because AWS returned an untagged `REVIEW_IN_PROGRESS` skeleton while the pending change set contained all five expected tags and 40 additions. A checkpoint-specific worker executed that same change set once under the original lock, with exact request/package/remote checks. Final real stack tags and membership were required; no skeleton tags were fabricated. Missing-stack result conversion in two private wrappers was corrected and retried without new policy/template changes. The reusable maintained adapter's skeleton-tag handling remains a follow-up; this operation does not claim that source defect is fixed.

Application and same-change-set recovery reviews completed before the user's waiver. Later bindings/static preparation proceeded under the explicit user authorization, without claiming independent approval or unperformed permission simulations. The final standalone policy is narrowed to the static-preparation scope; consumed CloudFormation/IAM write grants were removed. GitHub settings and publisher eligibility were not changed.

## Protected configuration and evidence

The full protected comparison matched six existing stack/template baselines, four preexisting distributions and 54 underlying configuration hashes, with zero changed protected configurations. The only additional distribution is the accepted new PROD distribution. New TEST retains five enabled schedules with identical configuration; pending first-run observations were not marked passed.

The full live snapshot followed application/endpoint preparation and overlapped new-only delivery preparation. Final static authority permits writes only to the new web destinations, and final target verification rechecked protected stack/template hashes. These checks establish the listed configuration preservation, not business-service health or first scheduled execution acceptance.

Private inputs, physical IDs, immutable receipts and journals remain in ignored `.local/fl-rebuild/prod-provisioning-20261207/` and `.local/fl-rebuild/operations/prod/`. Key receipts are `application.accepted.json`, `endpoint-bindings.accepted.json`, `delivery-bindings.accepted.json`, `static.accepted.json`, `inventory.accepted.json`, and `protected-comparison.resources.json`. No credentials or secret values were persisted in these records. Main stayed clean throughout cloud operations.

R8b still requires its own database/dependency, containment, data, runtime and traffic authority. Product visual acceptance is not applicable to this infrastructure-only operation; no authenticated application acceptance is claimed.
