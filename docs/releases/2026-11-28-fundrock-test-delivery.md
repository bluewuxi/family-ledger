# FundRock TEST Delivery

Status: delivery authorized and being prepared under [issue #142](https://github.com/bluewuxi/family-ledger/issues/142). No new price backfill, historical snapshot recalculation, acquisition retry, or other ledger mutation is authorized or invoked by this delivery. The thirteen confirmed holiday/closure dates remain excluded.

## Application scope

The delivery contains the previously reviewed FundRock two-digit-year parser, shared document acquisition, raw-response evidence archive, source-specific daily scheduling support, actual-date NAV notices, and date-independent eligible FundRock as-of valuation. It includes regression fixtures and sanitized records of the separately authorized earlier data repairs. Private source data, exact database exports, backups, credentials and ignored operator scripts remain untracked.

The source implementations and subsequent [date-limit correction](2026-11-28-fundrock-nav-date-limit-fix.md) were independently reviewed in their recorded scopes. No migrations are added or changed. The declined Adminis carry extension is not part of delivery. Authenticated acceptance for the original notice UI remains pending and must not be inferred from builds or automated publication checks.

## Validation

Fresh local lint/typecheck/build, fifteen reviewed core checks, eleven reviewed provider/archive/snapshot/acquisition/report checks, verification tooling fixtures, documentation-checker fixtures, documentation consistency and basic SAM validation passed. Final staged-diff review is completed before commit. The initial focused selection used a nonexistent archive check alias and executed no fixtures; it was corrected to the registered `verify:source-archive` and the complete selection passed.

## Independent infrastructure prerequisite

Read-only deployment preflight confirmed:

- Automatic TEST deployment is enabled; the previous `test` workflow succeeded.
- The live application stack is stable.
- The complete migration manifest matches existing approval; no SQL application/registration is required.
- `infra/aws/template.yaml` differs from the independently approved infrastructure manifest, and the archive bucket stack output is absent.

The concrete non-code changes are a private encrypted TLS-only S3 source-evidence bucket with rolling 90-day lifecycle, prefix-limited jobs read/write permissions, archive/environment variables on the existing price Lambda, a daily 20:00 Pacific/Auckland FundRock source-only schedule, and exclusion of FundRock from the main price schedule. No fixed bucket/account identifier is introduced.

Under the [TEST independent-change contract](../test-auto-deployment.md#independent-changes), the automatic code-only pipeline cannot create/register these changes. A push remains authorized, but that authorization does not include independent infrastructure application, enabling new automation, operator registration, or manual recovery/rerun. Do not bypass the gate or treat a failed automatic run as permission. Separate explicit operator authorization is needed before applying/verifying/registering this exact infrastructure and resuming the same committed automatic release.

## Delivery evidence

The commit uses `Refs #142`; exact commit/run/gate status is attached to the issue and reported to the user. Leave the issue open until automatic TEST deployment and its publication checks pass. Do not claim the new S3 retention or schedule is active while the infrastructure prerequisite is unmet. Historical data repairs are not repeated as smoke tests.
