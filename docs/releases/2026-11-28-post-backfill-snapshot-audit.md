# Post-Backfill Snapshot Read-Only Audit

Status: read-only audit complete. No snapshot, price, acquisition state, repair watermark, job record, or other business data was written. No recalculation, catch-up, provider retrieval, deployment, or schema operation was invoked.

Subsequent authorized work: [twenty-two dates were recalculated](2026-11-28-bounded-snapshot-recalculation.md), including the two explicitly approved historical FundRock as-of dates. The user confirmed the remaining thirteen as holidays/closures; they were left unchanged. The counts below preserve this audit's earlier read-only input state.

## Scope and evidence

A fresh TEST export was obtained in a repeatable-read, read-only transaction and rolled back at 2026-11-27 21:28:36 UTC (November 28 10:28:36 Pacific/Auckland). Its full export fingerprint matches the state verified after the preceding [US 500 repair](2026-11-28-adminis-us500-nav-backfill.md), which followed the [Nasdaq repair](2026-11-28-adminis-nasdaq-nav-backfill.md). No active batch job was present in the exported state.

Coverage is May 22-November 26, 2026, inclusive: 189 completed snapshot dates. The Shanghai 06:00 business cutoff means November 27 was not yet a completed snapshot date at acquisition time. Do not infer its eventual eligibility from this report.

The maintained read-only audit tool produces a broader historical FundRock simulation. A separate offline pass of the same export also evaluated the ordinary `prospective` calculation, which preserves strict weekday eligibility for dates before November 27. The primary classification below uses that ordinary rule. No withdrawn Adminis evidence/carry extension is used.

Private exports and calculations remain in ignored `.local/fundrock-post-backfill-audit-2026-11-28/`:

- `source-audit.json` SHA-256: `4abc75926036f9570a3e3a535278bab31609a5974597006b270e4957e0b835e2`.
- `classification.json` SHA-256: `b3f8a389060e0899134bd7c437fc49478786613eee89169bef4c8230ecc634f7`.
- Each manifest retains relevant implementation hashes. The private classification also compares pre-backfill inputs from the original audit and records missing instruments/FX, stored availability and numeric comparisons.

## Current-rule result

| Classification | Dates |
| --- | ---: |
| Already available and consistent | 154 |
| Computable and awaiting rebuild | 20 |
| Still blocked under ordinary historical eligibility | 15 |
| Total | 189 |

All twenty rebuild candidates form the consecutive range **2026-11-06 through 2026-11-25**, including weekends:

- Nine newly computable dates from the two NAV backfills: November 6, November 16-20, November 23-25. These dates have pending work and no stored header yet.
- Eleven previously computable stored snapshots invalidated by the price inserts: November 7-15 and November 21-22. Their stored values remain auditable; normal recalculation would be needed to restore publication.

Every candidate has non-null computed market value and no missing required price/FX input under the ordinary rule. Rebuild eligibility is not execution authorization. Current source labels, date selection, weekend behavior and the November 27 prospective boundary remain unchanged.

## Remaining blocked dates

These are missing correctly dated inputs for the nonzero positions on each requested date. An older stored price can still exist; a missing dated input is not proof of acquisition failure or market opening.

| Dates in 2026 | Count | Missing dated prices under the current rule |
| --- | ---: | --- |
| May 25; July 3; September 7 | 3 | AMD, QQQM, SMH, VGT, FS_NASDAQ_100 |
| June 19 | 1 | AMD, QQQM, SMH, VGT, 161128, 159501, FS_NASDAQ_100 |
| August 31 | 1 | SMH.L |
| September 25; October 1-2; October 5-7 | 6 | 161128, 159501 |
| October 26 | 1 | KN_SP500, FS_NASDAQ_100 |
| November 26 | 1 | AMD, QQQM, SMH, VGT, FS_NASDAQ_100 |
| June 1; July 10 | 2 | FS_NASDAQ_100; historical FundRock carry review only, described below |

There are no missing required FX inputs across the audited dates. No other missing asset on a blocked date is hidden by this table.

The final two dates are distinct from the other thirteen blockers. Under the already-described FundRock historical-review simulation, June 1 can use the actual May 29 FundRock NAV and July 10 can use the actual July 9 FundRock NAV. Both then become computable with no other missing input. They remain blocked in ordinary historical writers because the broader rule is prospective from November 27. Accepting historical application for these dates is a separate decision; no price is invented and no Adminis carry extension is involved.

Accordingly, the broader historical simulation has twenty-two nonavailable computable dates and thirteen remaining blockers. Among those thirteen, historical FundRock carry would remove the older FundRock-NAV gate on May 25, June 19, July 3, September 7 and October 26, but other instruments still block those dates. November 26 still lacks an eligible same-date FS_NASDAQ_100 value because the selected November 25 row is Adminis and the special weekday exception remains FundRock-only.

The 351 failed snapshot job rows are retained attempt history, not 351 distinct missing dates. This audit did not edit their status or clear pending dates/repair tokens.

## Completion boundary

Read-only evidence review and deterministic partition checks passed: 154 + 20 + 15 = 189; the twenty candidates split into nine newly computable and eleven previously computable invalidated dates. The historical-only pair is excluded from the ordinary twenty. Documentation consistency/link/diff checks apply; no product-code change or build validation is needed for this audit. Deployment was not requested. Visual acceptance is not applicable.

Any later recalculation requires a freshly checked manifest, exact target-date authorization, backups and existing guarded publication/repair procedures. This report does not authorize new source backfills, historical policy changes, publication of partial values, or modification of the [manual API backfill scope](../operations/market-data-source-archive.md#manual-api-backfill-scope).
