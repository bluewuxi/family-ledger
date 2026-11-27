# Adminis US 500 NAV Backfill Plan

**Status:** Implemented; nine missing TEST prices and nine provenance revisions applied and verified. Snapshot recalculation remains excluded. See [execution evidence](../releases/2026-11-28-adminis-us500-nav-backfill.md).

## Scope and source

Validate the supplied 19-record Foundation Series US 500 Fund excerpt against current `FS_US_500` prices. Follow the approved preceding Nasdaq repair: divide NZD amounts by 10,000, round half-up once to four places, and preserve the source `+13:00` date. Insert only absent dates within the supplied window; preserve existing prices. The expected nine dates are November 6, November 16-20, and November 23-25, 2026, subject to fresh verification.

The US 500 endpoint and Adminis security ID were not supplied. Preserve them as unknown rather than reuse Nasdaq security 195714. Use `Adminis (growth series)` with ledger source symbol `FS_US_500`, retaining the context of the user-supplied excerpt and the exact decimal tokens. Do not claim a fresh API download or original HTTP response bytes.

## Execution

- [x] Reuse the reviewed [Nasdaq repair safeguards](2026-11-28-adminis-nasdaq-nav-backfill.md) with independently checked US 500 identity, source values, and overlap count.
- [x] Read current TEST state, verify all ten overlap dates and nine absent dates, and validate a fresh exact backup/restore preflight. Abort on mismatch, conflicting prices, or active jobs.
- [x] Preserve all 19 source records, origin, unknown endpoint/ID, conversion rules and checksum in each durable price-revision record and ignored local evidence. The S3 archive bucket remains undeployed; create no infrastructure.
- [x] Rehearse the actual guarded transaction with rollback and verify the database revision/fingerprint is unchanged. Review the scoped operator SQL before committing.
- [x] Apply only nine absent US 500 prices and nine provenance revisions in one operator/ledger-locked transaction; retain normal acquisition resolution, snapshot invalidation and repair signaling.
- [x] Verify exact readback, original Nasdaq and other prices, all protected ledger tables, unchanged snapshot monetary/account rows, validated before/after backups, and zero-write replay. Record sanitized results.

No snapshot calculation/publication/catch-up, migration, schedule/configuration change, deployment, commit, or push is included. Existing maintenance remains configured. Adminis prices do not receive the prepared FundRock-only weekday as-of exemption; that remains a separate compatibility decision before later snapshot recovery or release. Product builds and visual acceptance are not applicable to this data-only increment.

Independent scoped review compared all 19 original decimal/date tokens, validated all nine rounded values, and found no blocker. The live rollback rehearsal and final pre-commit assertions passed. Existing Nasdaq prices/revisions were protected and verified unchanged. No additional previously available snapshot date was invalidated, because affected dates were already unavailable following the preceding Nasdaq repair. Replaying the US 500 operation added zero prices and zero revisions.

Subsequent user decision: [manual API backfill scope](../operations/market-data-source-archive.md#manual-api-backfill-scope) declines the special Adminis weekday carry extension identified above. The compatibility proposal was withdrawn; these historical price repairs remain accepted, with current/weekend selection and snapshot authorization unchanged.

Contracts: [workflow](../project-workflow.md), [market data and snapshots](../data-model.md#market-data-foundation), [time policy](../time-policy.md), [source evidence](../operations/market-data-source-archive.md), and [backup procedure](../operations/backup-restore.md).
