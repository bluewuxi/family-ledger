# Adminis US 500 NAV Backfill

Status: authorized data-only repair applied and verified on the existing TEST database on November 28, 2026, Pacific/Auckland. No snapshot recalculation, application behavior change, deployment, migration, commit, or push was performed. See the [plan](../plans/2026-11-28-adminis-us500-nav-backfill.md) and [preceding Nasdaq repair](2026-11-28-adminis-nasdaq-nav-backfill.md).

## Source confirmation and changes

The user supplied 19 dated NZD records for Foundation Series US 500 Fund, continuing the preceding Adminis growth-series repair. All ten existing FundRock dates in the supplied window, including October 30, matched after dividing each amount by 10,000 and rounding half-up once to four decimal places. Independent BigInt and PostgreSQL `numeric` calculations agreed; the source-local `+13:00` dates were retained. All 19 exact decimal/date tokens and common currency/flags/name fields passed independent scoped review.

The nine absent `FS_US_500` dates were inserted: November 6, November 16-20, and November 23-25. Provider is `Adminis (growth series)`, source symbol is the canonical ledger identifier `FS_US_500`, currency is NZD, and adjusted/estimated flags are false. Existing prices, including all nine preceding Nasdaq imports, were preserved.

The US 500 endpoint and external security ID were not supplied and remain null in provenance. Nasdaq security 195714 was not reused. Each of nine appended price revisions retains the full 19-record user excerpt, its applicable row, exact amount tokens encoded as text, supplied fund name, source-context/unknown-identifier explanation, conversion/date/rounding rules, checksum, operation ID, and operator ingestion time. JSON structure/whitespace are normalized; no original HTTP bytes, original API fetch time, or fresh authenticated API request is claimed.

## Verification and effects

- Fresh repeatable-read, read-only export confirmed identity/currency, ten exact overlap matches, nine absent target dates, and no active batch job.
- Fresh exact before/after gzip backups passed checksum/payload validation and restore preflight; no live restore was attempted.
- Successful rollback rehearsal verified the actual price/audit changes and all protection assertions, then confirmed the original ledger revision and complete export fingerprint were unchanged.
- Maintained operator lock, ledger coordination lock, relevant table locks, revision/export fingerprint guards, and pre-commit comparisons protected the single committed transaction.
- Exactly nine price rows and nine provenance revisions were added. All original prices/revisions, transactions, FX, accounts, unrelated acquisition state, job/provider failure history, snapshot valuation fields, and snapshot account rows were verified unchanged.
- No matching US 500 acquisition gap-state rows existed. Existing snapshot invalidation/pending-work signaling ran normally; no snapshot calculation/publication/catch-up RPC or watermark clearing was called. No additional previously available date became unavailable, because the affected dates were already unavailable following the Nasdaq repair.
- Fresh post-commit readback matched the transaction's entire expected export and confirmed all nine exact values and complete provenance records.
- A repeated apply returned `alreadyApplied=true`, with zero added prices/revisions and zero snapshot recalculations.

## Evidence and outstanding work

Private source inputs, SQL, exact exports/backups, and verified results remain in ignored `.local/adminis-us500-backfill/`. Operation ID: `7b531f15-38d2-4565-bf96-ad0ad719bef2`.

- Source excerpt SHA-256: `8b2d3cd16be5a38a9d2e45222f3724aa4093fa5c5fd923bac7f0c475ab2f4839`.
- Before-backup SHA-256: `0047a4e92f92ceaf590bbfa2579b82a43e78337e9a40910b841172849d1c00fe`.
- After-backup SHA-256: `35397018f9797d9338ed4eaf2dbf3c3739df20650ef0ca1d73fbfe9631dcfef9`.

The source-archive bucket remains undeployed. Evidence is durable in database audit records and local copies; this repair makes no S3 write or 90-day S3 retention claim. The prepared FundRock weekday as-of exemption still accepts a selected FundRock NAV only; correctly labeled Adminis rows can win price selection without qualifying for weekday carry. Resolve that separate source-eligibility decision before later snapshot recovery or release claims.

Subsequent scope decision: the user declined special Adminis carry eligibility because these API excerpts serve specified-date historical repairs. The [compatibility proposal](../plans/2026-11-28-verified-fund-nav-eligibility.md) is withdrawn; see [current scope](../operations/market-data-source-archive.md#manual-api-backfill-scope). The decision above is now resolved by retaining existing behavior, not by extending the exception. The accepted price repair and ordinary current/weekend as-of selection are unchanged; no snapshots were recalculated.

Data repair: passed. Deployment: not requested/required. Visual acceptance: not applicable to this data-only increment. Documentation consistency/link/diff review applies; product builds were not rerun for this operator data-only increment. Prior application implementation and its pending acceptance remain separate.
