# Bounded Snapshot Recalculation and Holiday Verification

**Status:** Implemented; the twenty-two authorized snapshot dates were published and verified. The other thirteen confirmed holiday/closure dates were left unchanged. See [execution evidence](../releases/2026-11-28-bounded-snapshot-recalculation.md).

## Scope

The user authorized recalculating exactly twenty-two 2026 snapshot dates: June 1, July 10, and November 6-25 inclusive. Use ordinary eligibility for the November dates and explicitly approved historical FundRock as-of eligibility only for June 1/July 10. Preserve actual May 29/July 9 NAV dates in existing `FUND_NAV_AS_OF.priceDate` notices. Do not extend Adminis carry eligibility or modify source prices.

The user subsequently confirmed that the remaining thirteen blocked dates are market closures or public holidays: May 25, June 19, July 3, August 31, September 7/25, October 1/2/5/6/7/26, and November 26. Preserve their current rows/pending state; no backfill or recalculation is authorized. The earlier request to investigate them is resolved by that clarification. Calendar/source references already collected may be retained as context, without claiming an unobserved fund publication or acquisition failure.

## Procedure

- [x] Obtain a fresh exact read-only TEST export, check completed-date bounds and no active batch job, and calculate the twenty-two approved values using maintained shared functions. Abort on missing inputs, scope drift, or unreviewed already-available changes.
- [x] Validate exact before-backup/checksum and file restore preflight. Preserve the original manifest, calculation hashes, account/family values, FX, warnings and target dates privately in an ignored directory.
- [x] Review the operator SQL, rehearse its actual guarded RPC transaction with rollback, and confirm the original ledger revision/full-export fingerprint is unchanged.
- [x] Acquire the maintained operator lock and database ledger coordination lock. Recheck full input drift and publish at most thirty dates in one transaction using `upsert_portfolio_snapshot(jsonb,text)` with the current revision for each call. Preserve unrelated ledger inputs, source prices/audits, failure history, outside-date snapshots/pending records and repair tokens.
- [x] Verify every target account row, aggregate amount, saved FX, warning/date provenance, publication status and pending removal against the manifest. Keep the global repair watermark and the thirteen blocked dates unchanged.
- [x] Validate after-backup/readback and demonstrate zero-write repeat execution. Record the user's confirmed thirteen holiday/closure dates separately from the verified twenty-two-date repair.

No migration, application behavior change, schedule/automation change, infrastructure deployment, commit/push, general catch-up request, failure-history rewrite, or price mutation is included. Existing scheduled activity is not invoked/reconfigured. Historical as-of approval is limited to the two dates and is not a global eligibility change. This data-only operation requires data/backup verification; visual acceptance is not applicable.

Independent static review found no blocking issue. The first rollback rehearsal completed SQL protection checks but exposed an object-key-order-only mismatch in warning comparison. Canonical comparison fixed the private verifier; a full rerun then passed all account/aggregate/provenance checks and post-rollback revision/fingerprint equality. No product calculation code was changed.

All twenty-two dates and 242 account rows passed fresh readback and independent derived-view amount/FX/warning comparison. A repeated apply performed zero snapshot writes. June 1/July 10 retain May 29/July 9 NAV dates in persisted account warning JSON and the derived aggregate view. Their existing global repair watermark starts at November 6; removing their pending rows keeps them out of routine watermark selection. A later earlier-date input mutation or explicit broad catch-up can still reconsider them under unchanged ordinary historical rules and make them pending again; this one-time approval is not a new persistent policy mechanism.

Contracts: [workflow](../project-workflow.md), [snapshot persistence](../data-model.md#portfolio-valuation-snapshots), [time policy](../time-policy.md), [prior audit](../releases/2026-11-28-post-backfill-snapshot-audit.md), [source operations](../operations/market-data-source-archive.md), and [backups](../operations/backup-restore.md).
