# FundRock TEST Delivery

Status: TEST application deployment and automatic publication checks passed for `2389a81cdcebcdb66c640d449c0fa75fb44f37f8` under [issue #142](https://github.com/bluewuxi/family-ledger/issues/142). [CI run 46074820286, attempt 3](https://github.com/bluewuxi/family-ledger/actions/runs/46074820286/attempts/3) succeeded on November 28, 2026 (Pacific/Auckland). No new price backfill, historical snapshot recalculation, acquisition retry, or other ledger mutation was invoked by this delivery. The thirteen confirmed holiday/closure dates remain excluded.

## Application scope

The delivery contains the previously reviewed FundRock two-digit-year parser, shared document acquisition, raw-response evidence archive, source-specific daily scheduling support, actual-date NAV notices, and date-independent eligible FundRock as-of valuation. It includes regression fixtures and sanitized records of the separately authorized earlier data repairs. Private source data, exact database exports, backups, credentials and ignored operator scripts remain untracked.

The source implementations and subsequent [date-limit correction](2026-11-28-fundrock-nav-date-limit-fix.md) were independently reviewed in their recorded scopes. No migrations are added or changed. The declined Adminis carry extension is not part of delivery. Authenticated acceptance for the original notice UI remains pending and must not be inferred from builds or automated publication checks.

## Validation

Fresh local lint/typecheck/build, fifteen reviewed core checks, eleven reviewed provider/archive/snapshot/acquisition/report checks, verification tooling fixtures, documentation-checker fixtures, documentation consistency and basic SAM validation passed. Final staged-diff review passed before commit. The initial focused selection used a nonexistent archive check alias and executed no fixtures; it was corrected to the registered `verify:source-archive` and the complete selection passed. Hosted CI validation also passed for the delivered application commit.

## Independent infrastructure application and verification

Initial read-only deployment preflight confirmed:

- Automatic TEST deployment is enabled; the previous `test` workflow succeeded.
- The live application stack is stable.
- The complete migration manifest matches existing approval; no SQL application/registration is required.
- `infra/aws/template.yaml` differs from the independently approved infrastructure manifest, and the archive bucket stack output is absent.

The operator subsequently explicitly authorized independent application, verification, registration and same-commit automatic recovery under the [TEST independent-change contract](../test-auto-deployment.md#independent-changes). Push publication was paused, existing workflows were allowed to finish, and operations used the shared deployment lock. The independently applied template preserved all existing Lambda code locations; application code publication remained the automatic pipeline's responsibility.

Live readback verified:

- Stable `UPDATE_COMPLETE` stack, exact reviewed candidate and matching source infrastructure shape.
- Private, unversioned S3 evidence bucket with all four public-access blocks, AES256 encryption, TLS-only policy and 90-day expiration on the FundRock evidence prefix.
- Exact prefix-limited jobs `PutObject` and body-only `GetObject` permissions; archive bucket and environment configuration on the price Lambda.
- All five schedules matching their source settings, including daily 20:00 Pacific/Auckland FundRock-only acquisition and `standard` scope on the main price schedule. Existing FX, snapshot and backup schedule settings were preserved.
- Active Lambdas with successful update status. No financial Lambda invocation was used for acceptance; real provider archive writing remains an observation for normal scheduled operation.

The independent CI policy refresh added only the new existing schedule ARN to established read/unchanged-target reevaluation statements. It introduced no new mutation actions. The complete migration manifest already matched approval; no SQL or migration registration was performed. AWS identifiers and private operator artifacts remain ignored locally.

## Gate diagnosis and recovery

Automatic attempt 1 stopped at the expected unapproved infrastructure baseline. Attempt 2 passed baseline gates but stopped at change-set review before code publication: SAM packaging added `SamResourceId` metadata to the three new resources, inducing bucket/role/function dependency reevaluation.

Under the approved recovery scope, an independent update aligned only those three metadata entries, preserving all resource properties and deployed application code. Full infrastructure readback passed again. A separate unexecuted change set using the actual CI package passed the existing code-only guard; it was deleted without execution. No gate was weakened. After renewed registration, automatic publication was restored and attempt 3 succeeded.

For an infrastructure-only operator stage, preserve existing Lambda code and align added-resource SAM package metadata before registration. Source-shape equivalence alone excludes that metadata and therefore does not prove the subsequent executable change set is code-only.

## Delivery evidence

The application commit uses `Refs #142`. Automatic publication verified API health, unauthenticated rejection, public runtime configuration, exact HTML and referenced JS/CSS assets after CloudFront invalidation. The verified artifact SHA-256 is `ab1353b748b8c63d841b6e9a550880d47741ef2fa6328fa82b1b6924b5f54349`. The deployment state and last-success record identify the same application commit.

The restricted automatic CloudFormation role was restored, and the temporary independent operator permissions were removed and verified. Automatic push deployment remains enabled. Follow-up delivery-record updates are documentation only; their commit/run and expected deployment skip are attached to issue #142 before closure.

Historical data repairs were not repeated as smoke tests. No new source repair, snapshot recomputation, global recovery request or operation on the thirteen excluded dates was performed. Authenticated five-viewport acceptance of the original notice UI remains pending; automatic publication checks do not establish it.
