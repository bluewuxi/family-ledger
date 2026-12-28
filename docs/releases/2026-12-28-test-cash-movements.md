# TEST cash movement migration

On 2026-12-28 the owner authorized the isolated TEST migration for [issue #162](https://github.com/bluewuxi/family-ledger/issues/162). Codex ran the [migration](../../supabase/migrations/20261228010000_cash_movements.sql) under the TEST deployment lock. The SQL SHA-256 was `d328c3b37280b3ac3b4b1aa39fc0933af7063a83606b04b0996ada758d4804f2`. The previous migration approval was version 5.

The operator verified the target against the live TEST API and database handoff, validated the encrypted format 19 backup with both readers and confirmed an unchanged baseline under table locks. Account purpose, cash instruments, settlement history and openings passed preflight. GBP and EUR had no configured cash instrument or historical dependency.

The transaction committed at 10:16 UTC. Exact comparisons covered every original ledger table and the write revision. New movement and request tables were empty. The operator checked grants, row security, triggers, opening uniqueness and the format 20 export, then validated the new backup and released the lock. A separate comparison of the old and new calculations on identical inputs matched for scoped USD principal, profit, warnings, monthly bridges and linked trades.

Private evidence under `.local/test162/` includes the encrypted backup, baseline, transaction intent, commit receipt, readback, calculation results and lock release. Codex registered verified commit `01885df3a4d101c1a66d2ca712e9af864dbc119a` under the TEST lock and verified approval version 6. [Initial TEST delivery](https://github.com/bluewuxi/family-ledger/actions/runs/52275225380) succeeded.

The authenticated TEST session covered Simplified Chinese and English in both themes at 320×740, 393×852, 430×932, 768×1024 and 1440×1000. Checks covered balances, opening drafts, transaction filters, movement forms and reports. No ledger changes were submitted. The original display preferences were restored.

The [first mobile follow-up](https://github.com/bluewuxi/family-ledger/actions/runs/52280611292) stopped at a stale stylesheet review. After review, [TEST delivery of b49f862](https://github.com/bluewuxi/family-ledger/actions/runs/52281175819) succeeded. The operator verified the accepted commit, then spot-checked the Chinese phone toolbar, creation labels and account return link. The later local currency index and selection changes are outside these release results. No PROD operation was performed.

## Scheme A database follow-up

On 2026-12-28 at 18:39:41 UTC, Codex applied the separately authorized [cash currency migration](../../supabase/migrations/20261228020000_unique_cash_currency.sql) to isolated TEST under the deployment lock. The local SQL SHA-256 was `83352eb6cfd4b08603fd97ca6040a49610113c50b9b2121caf66694a3b3291c4`. Approval version 6 remains unchanged. This operation did not publish application code.

The disposable PostgreSQL test passed all 66 migrations and exact format 20 restoration. On TEST the operator checked the target binding, encrypted and verified the pre-migration backup and compared it again under table locks. All 42 exported tables (11,591 rows), the export fingerprint and the ledger revision matched before and after migration. The transaction checked the partial unique index and writer privileges. Post-commit readback confirmed the valid unique index and identical data. The lock was released and confirmed absent. Private evidence and the encrypted backup are under `.local/test162/unique/`.
