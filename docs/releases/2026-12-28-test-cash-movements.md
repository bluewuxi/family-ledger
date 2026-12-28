# TEST cash movement migration

On 2026-12-28 the owner authorized the isolated TEST migration for [issue #162](https://github.com/bluewuxi/family-ledger/issues/162). Codex ran the [migration](../../supabase/migrations/20261228010000_cash_movements.sql) under the TEST deployment lock. The SQL SHA-256 was `d328c3b37280b3ac3b4b1aa39fc0933af7063a83606b04b0996ada758d4804f2`. The previous migration approval was version 5.

The operator verified the target against the live TEST API and database handoff, validated the encrypted format 19 backup with both readers and confirmed an unchanged baseline under table locks. Account purpose, cash instruments, settlement history and openings passed preflight. GBP and EUR had no configured cash instrument or historical dependency.

The transaction committed at 10:16 UTC. Exact comparisons covered every original ledger table and the write revision. New movement and request tables were empty. The operator checked grants, row security, triggers, opening uniqueness and the format 20 export, then validated the new backup and released the lock. A separate comparison of the old and new calculations on identical inputs matched for scoped USD principal, profit, warnings, monthly bridges and linked trades.

Private evidence under `.local/test162/` includes the backup, baseline, transaction intent, commit receipt, readback, calculation results and lock release. Bind registration to the clean commit containing the verified SQL and record the exact commit and parameter version in the operator receipt. GitHub Actions tracks application delivery separately. The owner deferred authenticated browser acceptance. No PROD operation was performed.
