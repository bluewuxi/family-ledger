# Adminis Nasdaq NAV Backfill Plan

**Status:** Implemented; nine authorized TEST NAV inserts and provenance revisions applied and verified. No snapshots recalculated. See [execution evidence](../releases/2026-11-28-adminis-nasdaq-nav-backfill.md).

## Approved scope

The user approved filling `FS_NASDAQ_100` for 2026-11-06, 2026-11-16 through 2026-11-20, and 2026-11-23 through 2026-11-25. Use the supplied Adminis security 195714 growth-series excerpt, divide each NZD amount by 10,000, and round half-up once to four decimal places. Keep each source-local date. The nine overlapping existing FundRock prices already match this conversion.

Preserve source decimal lexemes, security identity, endpoint, user-supplied-excerpt origin, conversion rule, checksums, and import time. Do not claim that the excerpt is a directly downloaded complete HTTP response or that normalized JSON has its original response bytes. Label imported prices `Adminis (growth series)` rather than `FundRock` or `manual`.

## Procedure

- [x] Save the supplied 18-record excerpt with exact decimal tokens in an ignored private directory. Retain all source fields and distinguish normalized structure from original transport bytes.
- [x] Read a fresh repeatable-read, read-only TEST export. Recheck instrument identity/currency, all nine overlapping prices, and absence of all nine target dates across providers. Abort on conflicts or active jobs.
- [x] Validate an exact current-format backup and restore preflight before any financial write. Discover existing source-archive storage without provisioning infrastructure; durable database price-revision provenance must preserve the source inputs even if that bucket is not deployed.
- [x] Acquire the maintained operator lock, then the database ledger coordination lock. Recheck revision, complete export fingerprint, source checksums, and target absence. Insert exactly nine prices and nine corresponding provenance revisions in one transaction. Let maintained invalidation and acquisition-resolution triggers run normally.
- [x] Verify every inserted price and provenance record, protect all original prices/transactions/FX/accounts and failure history, and verify that snapshot account rows and stored valuation fields remain unchanged. Expected snapshot availability invalidation and pending-work wakeups are retained.
- [x] Save exact before/after evidence and sanitized release evidence. Demonstrate that a repeat attempt produces no duplicate price/revision writes.

## Boundaries and verification

No snapshot calculation/publication RPC, catch-up request, repair-watermark clearing, migration, scheduled-job invocation, deployment, commit, push, or FS_US_500 write is authorized. Existing scheduled maintenance remains configured; this operation does not pause or reconfigure it. Financial writers are excluded during the guarded transaction; the operator deployment lock alone is not a ledger lock.

This is an operator data repair, not application behavior development. Verification consists of exact decimal comparison, backup validation, a rollback rehearsal of the actual SQL, transactional assertions, post-commit readback, and documentation/diff review. Product builds and visual acceptance are not applicable to this data-only increment. Existing uncommitted application implementation remains separate.

The source-archive stack output was absent, so no S3 archive/configuration was created. Each durable database revision retains all 18 source records and the conversion metadata. A static independent review found no blocking issue. The first rollback rehearsal exposed a JSONB operator-precedence error in an audit assertion; this was corrected before the successful rehearsal and apply. A repeated apply then returned zero price/revision writes.

Follow-up before snapshot recovery or eligibility claims: the prepared FundRock weekday as-of exemption accepts a selected `FundRock` NAV only. The correctly labeled Adminis rows can become the latest valuation winner but do not receive that exemption. This repair does not change the eligibility rule or authorize recalculation. Eleven previously available subsequent snapshots were invalidated by existing database triggers; stored valuation fields and all account snapshot rows were verified unchanged.

Subsequent user decision: [manual API backfill scope](../operations/market-data-source-archive.md#manual-api-backfill-scope) retains these date-specific repairs without special Adminis weekday carry eligibility. The compatibility proposal was withdrawn; current/weekend selection and snapshot authorization remain unchanged.

Contracts: [workflow](../project-workflow.md), [market data and snapshots](../data-model.md#market-data-foundation), [time policy](../time-policy.md), [source evidence](../operations/market-data-source-archive.md), and [backup procedure](../operations/backup-restore.md).
