# Bounded Snapshot Recalculation

Status: the user-authorized twenty-two-date TEST snapshot repair is applied and verified. No application code, price, source audit, schedule, infrastructure, or schema change was made. Commit/push/deployment were not requested. Visual acceptance is not applicable to this data-only operation. See the [plan](../plans/2026-11-28-bounded-snapshot-recalculation.md) and [preceding read-only audit](2026-11-28-post-backfill-snapshot-audit.md).

Subsequent code correction: [the effective-date restriction is removed locally](2026-11-28-fundrock-nav-date-limit-fix.md), so compatible deployed ordinary writers will use the same FundRock as-of rule for historical dates without a special option. The operator behavior and limitation below describe the code at the time of this data repair. No additional historical recalculation accompanies that correction.

## Authorized and executed dates

Exactly twenty-two dates were recalculated and published:

- November 6-25, 2026 inclusive, using ordinary eligibility and existing prices, including the approved Adminis dated backfills.
- June 1, 2026, using the actual May 29 FundRock NAV under the explicitly approved historical as-of calculation.
- July 10, 2026, using the actual July 9 FundRock NAV under that same bounded approval.

Actual historical NAV dates are retained in `FUND_NAV_AS_OF.priceDate` in the relevant account warning records and the derived portfolio warning view. No June 1/July 10 source price was invented, relabeled, or inserted. NAV valuation dates and original publication/acquisition instants remain distinct; this repair does not reconstruct missing historical publication timestamps.

A single batch of twenty-two dates, below the thirty-date limit, published 242 account snapshot rows through the existing guarded `upsert_portfolio_snapshot(jsonb,text)` RPC. Existing header IDs/notes/creation metadata were preserved. All twenty-two target headers are available and their pending rows are removed. Source prices and their revision provenance are unchanged.

## Verification

- Fresh exact read-only export: target dates were completed and computable, with no active batch job. The manifest uses historical-review mode only for the two explicitly approved dates; the twenty November dates use ordinary prospective eligibility.
- Before/after exact gzip backups passed payload/checksum validation and file restore preflight. No live restore was attempted.
- Independent static review found no blocking SQL/provenance issue. The initial rollback completed SQL checks but a private verifier compared warning object-key order incorrectly; canonical comparison fixed the verifier without changing monetary or warning content. A fresh complete rollback rehearsal then passed and restored the original revision/full-export fingerprint.
- Maintained operator lock, ledger coordination lock, relevant table locks and full input fingerprint/revision checks guarded the atomic publication. Each RPC received the then-current ledger revision.
- Pre-commit assertions checked every target account's exact monetary fields, identity, saved FX, warnings and actual NAV dates; account completeness, ready state and pending removal were verified. Every outside-date snapshot/account/pending row and every non-snapshot exported ledger member remained unchanged.
- Fresh post-commit export exactly matched the transaction's expected export. Shared comparison checked all twenty-two family/account values after canonical warning normalization.
- A separate read-only query of the actual `portfolio_snapshots` view independently verified all twenty-two aggregate monetary values, FX rates and warning multisets, including May 29/July 9 provenance.
- Repeating apply returned `alreadyApplied=true` and `snapshotWrites=0`. The global repair watermark/token and historical failed job/provider records were retained.

Available snapshot dates in the previously audited window increased from 154 to 176. Pending dates decreased from 24 to 13. Only snapshot headers, account rows and target pending rows changed; ordinary ledger coordination revision advancement is retained.

## Thirteen excluded holiday/closure dates

The user confirmed these thirteen dates as market closures or public holidays: May 25; June 19; July 3; August 31; September 7/25; October 1/2/5/6/7/26; November 26, 2026. Their existing snapshot and pending state was preserved exactly. No source backfill, attempted publication, historical policy reclassification, retry-state cleanup, or holiday-calendar implementation was performed for them. Earlier calendar research is not a claim that an individual FundRock document existed or was published on a particular date.

## Private evidence and policy boundary

Ignored `.local/snapshot-recalculation-2026-11-28/` retains the exact input/value manifest, calculation hashes, SQL, validated rehearsal, transaction receipt, readback, derived-view data and backups. Manifest SHA-256: `f42cf5f672555f322f5377878ff2e3c7ddba7593e780c74a643c97b1164cd262`.

- Before-backup SHA-256: `b8241a9f6d584e5eb5ee8160dede63e04bbc1f5c67c35c8ed318a19d3e43f579`.
- After-backup SHA-256: `dab8476e78933a60278386f40a75dc300fd1a57fc79f642163f37d86ef03fe12`.

The two historical as-of calculations are a bounded operator approval, not an application policy change. The existing repair watermark begins November 6; removal of the two older pending rows keeps them out of routine watermark selection. Later earlier-date transaction/price mutations or explicit broad catch-up can still recalculate them under ordinary pre-November-27 eligibility and make them pending again. No persisted approval mechanism, general historical exception, or withdrawn Adminis carry extension was introduced.

This operation does not deploy the earlier FundRock application/S3 work or satisfy its pending UI acceptance. It makes no new archive-retention claim. Documentation consistency/link/diff review applies; application builds were not rerun for this data-only operator increment.
