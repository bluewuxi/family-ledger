# Implement bank cash, transfers and exchange

**Status:** Implemented and [migrated in TEST](../releases/2026-12-28-test-cash-movements.md) on 2026-12-28. The owner approved the [design](../specs/2026-12-28-bank-cash-transfers-design.md) including the brokerage purpose lock. [Issue #162](https://github.com/bluewuxi/family-ledger/issues/162) tracks this work. TEST delivery and authenticated checks are recorded in the release evidence. The [Scheme A migration](../releases/2026-12-28-test-cash-movements.md#scheme-a-database-follow-up) is complete on TEST. Application changes remain local.

Reuse local `task/bank-cash-transfers` from the selected `test` at `c1d7830ee33d0b7fb2bef933f216e778b13583d9`. The design was the sole untracked file at planning entry. Preserve both documents at implementation entry and recheck the working tree, revision, issue, branch, [workflow](../project-workflow.md) and applicable directory instructions.

## Outcome and constraints

Record same-day transfers and bank exchanges once, keep balances reconcilable by currency, and preserve principal and profit for each authorized reporting scope. A movement header groups existing cash transaction types. This reuses holdings, valuation and account snapshots. It adds a versioned write contract, grouped reads and recovery work but avoids two independent writes and a second authoritative balance store.

Follow [architecture](../architecture.md), [financial values](../data-model.md#financial-values), [business dates](../time-policy.md#app-business-dates) and [account scope](../auth.md#account-scope). Keep trade settlement in base currency. Exclude transit balances, cross-currency transfers, overdrafts on new movements, statement matching, education linking, historical pairing and new market data jobs. Leave fund, retirement and other account purpose choices intact.

## Implementation sequence

Work through these dependencies locally after authorization. Start each change with a focused failing fixture where practical. Keep writes unavailable to users until all readers, financial checks and restore support are compatible. Record evidence under [verification record](#verification-record).

### 1. Fix account purposes and capture baseline

- Extend `scripts/verify-account-purposes.ts` with a type/purpose matrix, omitted values, partial updates, protected legacy education rows and incompatible historical activity. Capture synthetic pre-change balances, holdings, principal, trends, account contributions, monthly totals and warnings with fixed dates and FX.
- In `packages/shared/src` define the shared account capabilities. In `apps/api/src/services/accountService.ts` validate the merged account on edits. Default a new bank to `daily_expense` and brokerage to `investment`. Reject explicit conflicts. Guard all transaction entry paths in `transactionService.ts` and mirror invariants in a new migration under `supabase/migrations/`. Serialize account edits against affected financial writes.
- In `apps/web/src/pages/AccountsPage.tsx`, lock both purposes on creation, type changes and edits. Protect incompatible opening drafts. Prevent bank securities and non-base brokerage cash. Preserve cross-currency securities and existing settlement rows.
- **Exit** — UI, API and database agree, including concurrent edits. Compatible existing records have zero financial changes. Preserve legacy education history.

### 2. Support bank balances and openings by currency

- After 1, replace the single opening guard in SQL and API with bank uniqueness by account/currency and single opening per non-bank. Verify duplicate races, non-bank exceptions and ordinary opening edits. Keep the existing create-account and opening requests separate with explicit partial success.
- Extend `TransactionBalancesResponse` in `packages/shared/src/index.ts`, `getTransactionBalances`, `apps/web/src/lib/transactionBalances.ts`, account opening and `TransactionsPage.tsx`. Return explicit eligible native balances including confirmed zeros. Reject missing active base cash. Enforce cash currency uniqueness in PostgreSQL. Select the actual currency for deposits, withdrawals, interest and adjustments. Keep inactive history readable.
- Update `accountDetailService.ts`, `holdingService.ts`, `AccountDetailPage.tsx` and `AccountPurposePage.tsx` for bank cash by currency, available converted totals and asset history without investment labels.
- **Exit** — a second bank currency can open or receive a first deposit independently. Missing FX leaves native data usable. A bank never enters investment totals. Base-currency brokerage cash stays invested after a full sale.

### 3. Persist and recover a complete movement

- After 1–2, define typed commands and read models under `packages/shared/src`. Add a migration with `cash_movements`, transaction source and roles, one debit, one credit and optional source fee, version, actor, immutable order, references and durable creation receipts. Use existing cash amount and fee fields. Enforce complete pairs and prevent direct child writes, orphaning, ineligible account edits and client access. Preserve existing trade leg constraints.
- Build a service-only atomic writer with the [ledger revision guard](../api.md#atomic-transaction-writes), endpoint and administrator rechecks, expected version, snapshot replacement and rollback. Keep replay evidence after deletion. Include movements in revision and cache invalidation. Test rollback after each leg and snapshot failure.
- Update the SQL exporter, `apps/jobs/src/services/ledgerBackupBundle.ts`, `backupFinancialValues.ts`, `scripts/restore-backup-dry-run.ts` and restore fixtures. Use the next compatible format after rechecking the current baseline (19 here). Validate old checksums first, initialize missing movement data empty, restore dependencies in order and reject corrupt groups.
- **Exit** — disposable PostgreSQL proves conflict handling, access restrictions, exact export/restore, idempotency after deletion and old archive compatibility, including a bank with multiple openings.

### 4. Validate transfers and exchanges across history

- After 3, add a movement service and repository in `apps/api/src`. Wire admin preview and create at `POST /cash-movements/preview` and `POST /cash-movements`, plus versioned update and delete at `/cash-movements/:id` in `routes/router.ts`. Reuse `transactionIdempotency.ts` semantics and isolate movement retries from trade retries.
- Transfers require different eligible accounts and a common currency. Exchanges require one bank and two distinct currencies. Use positive decimal strings, actual exchanged amounts, a derived display rate, optional separate source fee and one business date. No market FX write or synthetic price. Preview and save share validation. Save rechecks dated funds and authorization.
- Extend `packages/shared/src/transactionTimeline.ts` and reuse snapshot preparation in `atomicTransactionWriteService.ts`. Replay each movement once at its stable position. Require source funds including fees, compare subsequent deficits after any earlier edit, and recompute existing snapshots from the earliest affected date. Preserve unrelated liabilities, legacy deficits and note-only edits.
- **Exit** — concurrent requests, stale revisions, retries, endpoint changes, earlier funding deletion and later affected buys or transfers are covered. No partial movement survives failure.

### 5. Reconcile scoped history and investment performance

- After 4, scope transaction reads in `transactionRepository.ts` before filtering, grouping, counting and paging. Match filters on one visible leg. Use stable movement identity in authorized views. Hide counterpart identifiers, links, fees, warnings and navigation when only one side is visible. Preserve empty scope, revision-bound caches and viewer denial of writes.
- Share principal selection in `principalService.ts` across `investmentPerformanceService.ts`, `portfolioSnapshotService.ts`, `accountDetailService.ts` and `monthlySummaryService.ts`. Replace manual-only filters where needed. Cancel a fully included investment transfer before exact-date FX conversion. A single included investment leg changes principal by its signed amount. Exclude fees from principal. Keep signed account flows for contribution and avoid double-counting initialization balances.
- Reconcile [investment overview](../specs/investment-overview.md), currency allocation, account snapshots and monthly detail in all three reporting currencies. Keep bank activity outside portfolio returns and separate from [spending](../specs/spending.md) and [education](../specs/education-reserve.md).
- **Exit** — a USD 300 internal transfer yields −300 and +300 in the respective accounts and zero combined. A recipient-only viewer sees +300 principal without counterpart details. Missing exact FX affects only dependent results. The [worked example](../specs/2026-12-28-bank-cash-transfers-design.md#worked-example) ends at USD 3,500 assets, 3,000 principal and 500 profit, or 497 profit with a separate USD 3 brokerage fee.

### 6. Finish user workflows and integrated review

- After 5, add typed client calls and reusable movement forms to the web transaction area. Show eligible currencies, dated debit and credit previews, optional fee, effective rate, version conflicts and readback after unknown outcomes. Keep one grouped operation with whole-operation edits and deletion. Update detail, daily activity and `MonthlySummaryPage.tsx`. Refresh dependent views and cancel stale requests across session and scope changes.
- Follow [frontend guidelines](../frontend-guidelines.md) and [internationalization](../specs/ui-internationalization.md). Cover both languages and themes, keyboard access, phone layouts and unsaved drafts. Update the maintained [API](../api.md), [data model](../data-model.md), auth, product, [backup](../operations/backup-restore.md) and verification contracts in place with implementation.
- **Exit** — exercise the [full acceptance matrix](../specs/2026-12-28-bank-cash-transfers-design.md#acceptance-and-decisions). Record any pending browser or operational gates separately. Complete author review and independent whole-scope [review](../project-workflow.md#review) for financial, schema, permission and recovery effects before reporting those gates complete.

## Verification record

Local changes are based on c1d7830. Verified the open issue and existing task branch. Both approved documents were untracked at implementation entry. No staged changes or unrelated local edits at entry.

| Step | Local evidence |
| --- | --- |
| 1–2 | Purpose defaults, explicit conflicts, opening uniqueness, exact native balances, synthetic account valuation and staged partial success. Updated the prior dual-currency brokerage fixture to select a bank and assert its locked purpose. |
| 3 | The disposable database restored 42 tables after 65 migrations and matched the full format 20 export. Tests include competing bank openings, duplicate movement creation, incomplete pairs, snapshot failure, stale versions, immutable note edits, replay after deletion and tampered receipts. The format 19 fixture normalizes to empty movement tables after checksum validation. |
| 4 | The service preview fixture exchanged NZD 10,000 plus NZD 2 for USD 5,850. Timeline checks cover later buys, deleted funds and an overdrawn high-precision fee. |
| 5 | Scoped principal tests cover both sides and each side separately in USD, NZD and CNY, with exact FX and missing rates. The worked example uses actual holding calculations after the full sale. It ends with USD 3,500 and USD 3,000 principal. A USD 3 brokerage fee changes USD 500 profit to USD 497. |
| 6 | The implementation phase used synthetic data. Subsequent [TEST delivery and browser checks](../releases/2026-12-28-test-cash-movements.md) cover the original implementation and mobile follow-up. |

Author and independent L3 review covered the working tree including new files. Corrected missing opening keys, bank currency selection, cash instrument identity, precision in service and job reads, fee arithmetic, consistent scoped grouping, concurrent replay recovery and validation of retained receipts. The follow-up review confirmed the receipt fix. Reviewed changed fixture effects and updated specific fingerprints for the same synthetic adapters and local execution boundary. The expanded local batch identified a catch path needing an explicit replay diagnostic. The fix distinguishes successful readback from a propagated error.

The release preflight must include historical non-base cash and settlement activity on **all** non-bank types. The owner baseline covers brokerage cash only. No synthetic test establishes either environment's compatibility. Use the [format 20 procedure](../operations/backup-restore.md#cash-movement-format-20) before any separately authorized rollout.

**Original local results before TEST delivery.** All 75 local-fixture checks selected by the changed-path planner passed across batches. The planner has unmapped paths and supplies a conservative fallback. Link creation in synthetic tool and coding-environment fixtures required running those checks outside the sandbox. All five listed disposable PostgreSQL checks passed. Root lint, typecheck, build and diff whitespace checks passed. Vite flagged the main web chunk above 500 kB. The subsequent [TEST release](../releases/2026-12-28-test-cash-movements.md) records the separate environment and browser checks.

**Local checks for implementation.** Re-evaluate [registered effects](../local-testing.md#verification-entry-point) after fixture edits, including audit fingerprints. Extend existing fixtures for movement assertions. Resolve stale or blocked checks through their owners. Include additional applicable checks from the final plan. The core profile covers holdings, dashboard, trend, authorization, timeline, retries, settlement, snapshots and backup among others.

```powershell
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- run --profile core
corepack pnpm verify:checks -- run --check verify:account-purposes --check verify:account-detail --check verify:holding-detail --check verify:transaction-table --check verify:transaction-price-backfill --check verify:monthly-summary --check verify:snapshot-availability --check verify:snapshot-catchup
corepack pnpm verify:checks -- run --check verify:i18n-phase3-accounts --check verify:i18n-phase3 --check verify:i18n-phase3-client --check verify:i18n-phase3-state --check verify:family-cashflow-ui --check verify:education-reserve --check verify:spending --check verify:docs
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
git diff --check
```

**Disposable database checks.** Under the applicable [local procedures](../local-testing.md#validation), use fresh loopback PostgreSQL and synthetic rows only. Extend the revision and full-restore fixtures for pair completeness, concurrent opening and movement writes, stale account edits, failure injection, replay and export parity.

```powershell
corepack pnpm verify:account-access-db
corepack pnpm verify:snapshot-revision-db
corepack pnpm verify:signed-snapshots-db
corepack pnpm verify:backup-precision-db
corepack pnpm verify:backup-restore-db
```

**Browser and data boundaries.** Follow [authenticated acceptance](../local-testing.md#authenticated-browser-acceptance) with the user's real login and readiness, bypass disabled, at 320×740, 393×852, 430×932, 768×1024 and desktop (record actual size, target 1440×1000). Use isolated synthetic data for writes. Check admin creation, edit and delete, viewer and partial visibility, errors and currency switching.

The [owner's baseline](../specs/2026-12-28-bank-cash-transfers-design.md#baseline-supplied-by-the-owner) supports zero planned rewrites. It does not establish historical brokerage purpose or identical ledger activity. With separate authority, verify each environment independently before enforcement, including non-investment brokerages and legacy exceptions. Stop affected enforcement on a mismatch, quantify historical report impact and obtain a separate decision. Never infer corrections, copy TEST data to PROD or overwrite old transactions. Require compatible recovery tools and readers before new-format writes. After such writes, avoid incompatible downgrades. No shared migration, repair, commit, push or deployment is authorized here.

## Cash selection performance review

[Issue #162](https://github.com/bluewuxi/family-ledger/issues/162) follow-up against TEST commit `b49f862`. The previous transaction filter called `eligibleCash` for every instrument. That helper scanned the full catalog again for each eligible cash candidate. The transfer drawer repeated destination selection for each source currency.

- [x] Add the [Scheme A migration](../../supabase/migrations/20261228020000_unique_cash_currency.sql) after the original movement migration. One cash instrument can serve multiple accounts. The unique currency index includes inactive cash and excludes securities. Remove the per-leg count while retaining all write guards and privileges.
- [x] Filter cash by account and activity. Share the predicate across openings and movements. Preserve catalog order, object identity and non-bank base currency. Use direct settlement lookup. Map currency conflicts on create and update to an actionable bilingual message.
- [x] Verify the disposable PostgreSQL fixture, apply the TEST migration and compare data before and after.
- [ ] Register the verified migration commit and deliver the application with separate authorization. PROD remains pending.
- [x] Memoize eligibility by account and catalog on the transaction page. Reuse the result for settlement and the bank selector. Only merge a missing historical cash selection when editing, in catalog order.
- [x] Derive transfer options once per endpoint and reuse one result for a same-account exchange. Include original currencies only at the original endpoints. Recompute on account, instrument list or original movement changes.
- [x] Exercise the real transaction page with a synthetic catalog and check deterministic access counts in `verify:i18n-phase3-state`. The test hook runs memo factories on every render, so reuse between renders was assessed by dependency review.
- [ ] Measure actual device interaction separately if needed. No mobile latency claim or release follows from this local comparison.

Local Node.js v24.14.0 comparison in milliseconds per call. Use two banks, four active cash instruments (USD, NZD, HKD, CNY in that order) and fill the remaining catalog with stocks. Compare the prior nested filter and drawer currency selection with the updated helpers on the same objects. Discard the first batch and take the median of nine batches. Exclude rendering, network, form submission and warm-cache reuse. The old page case uses the original create filter without the additional settlement lookup.

| Instruments | Page before | Page after | Transfer before | Transfer after |
| ---: | ---: | ---: | ---: | ---: |
| 50 | 0.1379 | 0.0008 | 0.0191 | 0.0022 |
| 200 | 1.8970 | 0.0018 | 0.0626 | 0.0052 |
| 500 | 11.5520 | 0.0027 | 0.1660 | 0.0088 |
| 1,000 | 47.9148 | 0.0052 | 0.2683 | 0.0122 |

A getter counter over all 500 rows measured 1,250,000 to 500 asset-type reads for new-entry selection and 15,000 to 1,000 for the two-bank transfer. The state fixture counts its 494 stocks alongside six distinct cash currencies, including inactive rows.

A separate differential check covered 640 four-row catalogs satisfying the index, including securities, active cash, inactive cash and legacy rows without an active flag. All 19,200 comparisons against the previous eligibility, history and endpoint expressions matched in content and order.
