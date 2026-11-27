# Adminis Nasdaq NAV Backfill

Status: authorized data-only repair applied and verified on the existing TEST database on November 28, 2026, Pacific/Auckland. No application deployment, migration, commit, push, or snapshot recalculation was performed. The earlier [FundRock implementation](2026-11-27-fundrock-nav-and-source-archive.md) remains locally prepared and undeployed.

## Source and approved rows

The user supplied 18 dated NZD records from the authenticated Adminis [security 195714 growth series](https://webapi.adminis.co.nz/api/securities/195714/growth/series?period=0), identified as Foundation Series Nasdaq-100 Fund. Original HTTP response bytes and fetch time were not supplied. The preserved excerpt normalizes JSON structure and whitespace while retaining every supplied date/amount field and every original decimal token as text.

Conversion: divide the source amount by 10,000 and round half-up once to four decimal places, using PostgreSQL `numeric` and an independent BigInt decimal calculation. Preserve the supplied `+13:00` calendar date. All nine overlapping existing FundRock NAVs matched exactly at that precision.

Exactly nine previously absent `FS_NASDAQ_100` dates were inserted: November 6, November 16-20, and November 23-25. Provider is `Adminis (growth series)`, source symbol is `195714`, currency is NZD, and both adjusted/estimated flags are false. No higher-precision published NAV claim is made. The operator ingestion instant is recorded separately from the source valuation dates; the original API fetch instant remains unknown.

Each of nine appended `instrument_price_revisions` retains the full 18-record source excerpt, its applicable source row, endpoint/security identity, user-supplied origin, conversion/version/rounding/date rules, source SHA-256, and operation correlation ID. Existing FundRock records and manual/source-transaction-owned prices were not overwritten. No FS_US_500 values were imported.

## Execution and verification

- Fresh repeatable-read, read-only export: no active batch job, correct instrument/currency, nine matching overlap dates, and nine absent target dates across providers.
- Exact current-format before/after gzip backups passed checksum/payload validation and restore preflight. This was file validation, not a live restore rehearsal.
- Independent static review: no blocking repair issue. A JSONB operator-precedence defect in a rollback-rehearsal assertion was fixed before successful rehearsal and apply; failed rehearsal attempts committed no data.
- Maintained operator lock, database ledger lock, relevant table locks, and revision/full-export fingerprint checks guarded one atomic transaction. All pre-commit assertions passed.
- Added exactly nine prices and nine audit revisions. Maintained triggers resolved only matching dated acquisition work and retained repair signaling.
- Every original price, transaction, FX rate, account, unrelated acquisition record, job/provider failure history, and other exported ledger member was protected by pre-commit comparison. Snapshot account rows and all stored valuation fields remained unchanged.
- Fresh post-commit export matched the transaction's exact expected export. All nine price values/provider identities and all nine complete source provenance records were read back successfully.
- Repeating the applied operation returned `alreadyApplied=true`, zero inserted prices, zero added revisions, and zero recalculated snapshots.

Existing invalidation triggers marked eleven previously available snapshot dates unavailable: November 7-15 and November 21-22. Their stored valuation fields and account rows were retained. Pending dates were awakened and the repair watermark retained; no calculation/publication/catch-up call or watermark clearing occurred. Existing scheduled maintenance was not invoked, paused, or reconfigured by this operation.

## Evidence and remaining boundaries

Private inputs, exact exports, generated SQL, validated backups, and verified results remain in ignored `.local/adminis-nasdaq-backfill/`. Operation ID: `adf1b021-4c85-4915-813f-af375256a078`.

- Source excerpt SHA-256: `092fec4c3e6b0ff49cd91df1ee1ed60eb0e69310c2dfbf8bd188a09e4f1f858e`.
- Before-backup SHA-256: `2ab8c915cc10175ddd7b6b3be6b679ca0408ac0205345c61a8ae93a1fb7a4863`.
- After-backup SHA-256: `5ece7f35ca25a96670ba77a1e4c7ad8f1ea559db9f0f22a3b57b20aa79f93672`.

The source-archive bucket is not deployed. This operation preserved Adminis evidence durably in database audit records and local copies; it did not create an S3 archive, claim rolling 90-day S3 retention, or provision infrastructure.

Before a separately authorized snapshot recovery or application release, account for source eligibility: the locally prepared FundRock weekday as-of exemption requires the selected valuation winner to be `FundRock`. A correctly labeled newer Adminis row can win price selection without qualifying for weekday carry. Exact-date eligibility is unchanged. No source mislabeling or eligibility behavior change was included in this repair.

Subsequent scope decision: the user declined special Adminis carry eligibility because these API excerpts serve specified-date historical repairs. The [compatibility proposal](../plans/2026-11-28-verified-fund-nav-eligibility.md) is withdrawn; see [current scope](../operations/market-data-source-archive.md#manual-api-backfill-scope). The limitation above remains factual, but implementing that proposal is not a repair-acceptance prerequisite. Current/weekend as-of selection remains unchanged; no snapshots were recalculated.

Data repair: passed. Deployment: not requested/required for the repair. Visual acceptance: not applicable to this data-only increment; the earlier implementation's pending notice acceptance is unchanged. Documentation consistency/link/diff review applies; product build checks were not rerun for this operator data-only increment.
