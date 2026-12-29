# Multi-currency bank cash, transfers and exchange

**Status:** Approved on 2026-12-28. See the [implementation plan](../plans/2026-12-28-bank-cash-transfers.md) and [issue #162](https://github.com/bluewuxi/family-ledger/issues/162). Based on `test` at `c1d7830ee33d0b7fb2bef933f216e778b13583d9`. See the [maintained contracts](../README.md#maintained-sources) for local implementation and the plan for outstanding acceptance. The original assessment used repository evidence and the owner-supplied baseline. See [TEST verification](../releases/2026-12-28-test-cash-movements.md) and the [approved Scheme A follow-up](../plans/2026-12-28-bank-cash-transfers.md#cash-selection-performance-review).

## Product decision

Record an actual cash movement once. A family member should be able to follow money from a bank through a currency exchange into a brokerage, reconcile both statements, and distinguish contributions from investment profit.

| Account | Cash it may hold | Purpose and activity |
| --- | --- | --- |
| Bank | Multiple supported currencies, one balance per currency | Always Daily spending (`daily_expense`). Cash only. The base currency defaults the form. Exchange is allowed within this account. |
| Brokerage | Its base currency only | Always Investment (`investment`). All cash including uninvested deposits, dividends and sale proceeds belongs to the portfolio. Securities may have other denominations. Buys, sells and dividends settle in the base currency as today. |
| Fund platform, retirement, other | Retain base-currency settlement. Offer only base currency for transfers. | Retain existing purpose choices and securities rules. No new exchange or multi-currency capability. |
| Education reserve, legacy education accounts and imported statement accounts | Separate domains | Ineligible as endpoints. Preserve the independent education exchange workflow and read-only legacy history. |

Enforce both fixed purposes in the UI, API and database. A bank cannot be assigned investment purpose and a brokerage cannot be assigned daily-expense purpose. Preserve the separate legacy education restrictions and the existing purpose choices for other account types.

Under [#164](https://github.com/bluewuxi/family-ledger/issues/164), administrators can change **Base currency** only while an editable account has no transactions. Once any entry exists, disable the selector in **Edit account** and explain why. An opening position alone locks a brokerage. A bank remains locked even if a withdrawal brings its balance back to zero. The bank can still hold other currencies and use exchange. Changing reporting currency remains independent. See the [account write rules](../api.md#account-write-apis).

Cash denomination, security denomination and reporting currency are separate. A USD brokerage buying a HKD share still pays USD. Reporting in NZD can change the displayed value of its USD cash without creating a second cash balance. Bank FX movements stay outside investment performance. Bank balances remain available in ordinary account views and all-account snapshots.

| User action | Source and destination | What is recorded |
| --- | --- | --- |
| Cash transfer | Different eligible ledger accounts, same supported currency | One positive amount credited in full and debited in full. The currency must be available to both endpoints. |
| Currency exchange | Same bank account, different currencies | Actual positive sold amount and actual positive net receipt. Derive the displayed rate as received units per sold unit. |
| Deposit or withdrawal | One tracked endpoint | Existing manual entry for money crossing the tracked ledger boundary. Never infer a pair from matching dates, amounts or notes. |

Use one business date for both sides and any separately charged fee. A NZD bank payment into a USD brokerage requires an actual NZD-to-USD bank exchange followed by a USD transfer. If the statement has a single cross-currency remittance or different posting dates, leave it outside this workflow. Do not invent an intermediate balance or date. No payments, bank connectivity, automatic statement matching, in-transit account, standalone realized FX basis or tax calculation.

## Worked example

All figures below are synthetic. The bank starts with NZD 20,000, the USD brokerage starts empty, and the performance display uses USD. Ignore security trading fees and subsequent market FX changes in this example.

| Action | Bank NZD | Bank USD | Broker USD cash | Securities USD | Investment assets | Net principal | Profit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Start | 20,000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Sell NZD 10,000 for USD 5,850, bank separately charges NZD 2 | 9,998 | 5,850 | 0 | 0 | 0 | 0 | 0 |
| Transfer USD 5,000 to brokerage | 9,998 | 850 | 5,000 | 0 | 5,000 | 5,000 | 0 |
| Buy securities worth USD 4,000 | 9,998 | 850 | 1,000 | 4,000 | 5,000 | 5,000 | 0 |
| Sell all after a USD 500 gain | 9,998 | 850 | 5,500 | 0 | 5,500 | 5,000 | 500 |
| Return USD 2,000 to bank | 9,998 | 2,850 | 3,500 | 0 | 3,500 | 3,000 | 500 |

The bank exchange rate is 0.585 USD per NZD. A spread already included in the receipt has no additional fee. A separate USD 3 charge paid by the broker on the final transfer would leave USD 3,497 in investment cash and USD 497 profit. Net principal would remain USD 3,000.

## User experience

Use the [UI glossary](#ui-glossary) for localized labels. Follow [shared UI conventions](../frontend-guidelines.md) and [language rules](ui-internationalization.md) across the new account wizard, edit drawer, transaction entry, account detail and review screens. Keep the entry controls in the existing transaction area. Provide labeled controls, visible focus and keyboard operation. Stack endpoint fields on phones and keep amounts, errors and the final action readable without horizontal form scrolling.

- **Accounts.** Show the purpose as read-only for both account types. Selecting a brokerage account sets it to Investment. Selecting a bank account sets it to Daily spending. Explain that bank balances are excluded from investment assets. For bank accounts, restrict opening rows to cash and allow one positive opening per currency. List only active cash instruments. Zero needs no opening entry. Retain deposit, withdrawal, interest and adjustment as bank cash activities by currency. Switching account type must flag incompatible drafts before discarding them. Keep the existing staged account creation and identify any failed opening rows individually so only missing rows need retry.
- **Cash identity (Scheme A).** Cash remains an Instrument. A [partial unique index](../../supabase/migrations/20261228020000_unique_cash_currency.sql) permits at most one cash instrument per currency globally. Inactive rows reserve their currency. Reactivate the original row to resume use. Different accounts can share that ID with independent balances. A bank can hold several such IDs. Securities can share their denomination freely.
- **Cash selection.** Filter by activity and account currency rules in one pass. Retain catalog order. An edit may display the original cash instrument or endpoint currency without making it available to new entries. Reuse the eligible list when deriving choices. A transfer uses the intersection of the two accounts in source order. An exchange excludes the sold currency from the receiving list. The API still validates each write.
- **Account edits.** Revalidate the complete resulting account, including partial API updates. Prevent conversions that would invalidate any historical security, settlement or cash row, even at zero current balance. Retain compatible edits. Reject any edit that breaks the currency intersection of an existing transfer or makes an exchange ineligible. Explain historical impact before an allowed purpose change. A bank cannot be changed to investment by changing purpose alone.
- **Balances.** Bank detail shows native balances, currency activity and an optional converted total with valuation date. Keep asset history and suppress investment profit, principal and investment contribution labels on bank views. In the transaction form, select the bank currency for manual cash entries too. Securities accounts show only base cash. Distinguish a confirmed zero from missing configuration, missing valuation and a failed request. A valid currency can receive its first credit without an opening row.
- **Transfer.** Add Cash transfer to the existing transactions workflow. Pick source, destination, a currency in their intersection, amount, date, optional separately debited fee and note. Explain an empty intersection. A bank can exchange first when applicable. Never automatically convert the amount.
- **Exchange.** Show Currency exchange only for banks. Pick sold and received currencies, enter both amounts, and preview the implied rate with direction. An optional dated reference rate is informational. Missing market FX cannot change or block recording actual amounts. Never store this rate in market data.
- **Review.** Show source debit including fee, destination credit and post-operation balances. Label current versus dated balances. A backdated change may fail later timeline checks. Refresh balance previews after changing account, currency or date. Revalidate on save. Use localized inline errors and preserve input on conflicts.
- **History.** Show one operation in the unfiltered transaction list with both visible sides and fee. Match filters on the same visible leg before grouping, counting and paging. Account history shows the signed local side and any local fee. Edit or delete the whole operation from either side with a confirmation showing its effects. Existing trade settlement rows keep their current treatment. Viewers have no mutation controls.

## Financial rules and reporting

Derive balances from the existing [native cash transactions](../data-model.md#derived-holdings). Debit the source by amount plus separate fee. Credit the destination by the actual receipt. For a transfer the receipt equals the amount. Allow first-release fees only in the source currency, separately debited from the source, non-negative and optional. Do not enter a spread or already withheld amount twice. A third-currency charge or destination deduction requires separate actual records outside this paired form.

For each calculated investment scope, select authorized accounts first, then apply the purpose and requested reporting boundary. For a transfer of amount A the principal delta is A times the destination membership indicator minus A times the source membership indicator. Each indicator is one for a side in scope and zero otherwise. Use only the visible local signed amount when just one side is available. Do not fetch a hidden account to classify a visible leg.

| Transfer | Source investment account principal | Destination investment account principal | Combined investment principal |
| --- | ---: | ---: | ---: |
| Bank to bank | — | — | 0 |
| Bank to investment | — | +A | +A |
| Investment to bank | −A | — | −A |
| Investment to investment, both included | −A | +A | 0 |

- For aggregate principal, use the signed transfer legs in the authorized investment scope only. Apply the same membership rule to other eligible account purposes. A bank exchange has no investment leg. Fees never change principal. An investment-side fee reduces investment assets and profit exactly once. Bank fees affect bank cash only in this ledger.
- For account A sending USD 300 to investment account B, their individual principal changes are −300 and +300. A viewer restricted to B sees +300 with no transfer profit. Both together see zero. For a paired internal transfer, cancel included equal amounts **before** principal FX lookup. This avoids an artificial missing-rate warning on a zero aggregate. A single included side requires the [existing exact transaction-date FX](investment-overview.md#portfolio-performance) when reporting in another currency. Missing required FX keeps the dependent result unavailable. Preserve separate valuation warnings.
- Centralize the rule for dashboard, holdings headlines, account detail, portfolio and account trends, monthly principal detail and account contribution. A table filter does not narrow the holdings headline. Keep internal transfers out of aggregate external principal detail, retain their account-level explanation, and preserve initialization-month opening rules. Reconcile monthly asset change against principal, adjustments and valuation movement. Never treat a movement as a cash calibration, security trade, dividend or daily price move.
- Keep the existing [allocation rules](investment-overview.md#currency-allocation). Include brokerage cash once in pooled investment cash and once in its denomination for the currency view. Exclude bank cash from investment totals and denominators. Preserve signed balances, data gaps and saved snapshot FX. Continue producing per-account snapshots including banks. A missing bank valuation must not suppress a complete investment-only view.
- Keep [daily account activity](../api.md#account-purposes-and-overview-api) separate from [imported spending](spending.md) and the [education reserve](education-reserve.md). Show bank transfers and exchanges as distinct activity alongside manual deposits and withdrawals. Exclude internal principal from income and consumption. Never generate imported rows, classify an existing statement automatically or add a duplicate fee in family spending. Existing spending classifications and education entries continue independently.

## Technical contract

Use a small operation record with linked transaction rows. Two unrelated manual writes can partially succeed and contaminate principal. Existing generated trade settlements assume the same account and a single cash leg. A shared operation preserves the current holdings engine and keeps transfer and exchange semantics explicit without a new balance ledger.

### Data and API

| Area | Change |
| --- | --- |
| Accounts | Enforce the type and purpose rules server-side and with compatible database guards. Default omitted purpose to `daily_expense` for a new bank and `investment` for a new brokerage. Reject an explicit incompatible purpose. Preserve read-only legacy education exclusions. Check all cash entry paths and account edits, including direct transaction requests. |
| Openings | Replace [one opening per account](../../supabase/migrations/202610120002_single_account_opening_balance.sql) with one per bank and currency while retaining one per non-bank. A unique account/currency opening index plus a database guard for the non-bank rule must handle concurrent inserts and account changes. Mirror this in API validation. |
| Balances | Extend the transaction balances response with native account, instrument, currency, quantity and warnings for each eligible currency including known zeros. Preserve base-currency entries for old consumers. Rely on the database for uniqueness and validate activity in the application. Keep inactive history readable. Use a dated preview for the selected endpoints. |
| Operation | `cash_movements` header with UUID, kind, trade date, note, immutable ordering key, version and audit identities/timestamps. No independently editable totals. Persist financial amounts and endpoint references once on child transactions. Derive the rate on read. |
| Transactions | Add a dedicated movement source, nullable movement reference and leg role. One withdrawal, one deposit and at most one fee. Unique role per movement, foreign keys and transactional validation of the complete set, date, direction, currencies, endpoints, fee and amounts. Existing manual and trade-generated rows have no movement association. No extra balance-impacting parent. |
| Operations API | `POST /cash-movements/preview`, `POST /cash-movements`, `PUT /cash-movements/:id` and `DELETE /cash-movements/:id`. Creation takes kind, date, source and destination account/currency, amount, optional fee and note. Exchange additionally requires receipt. Transfer derives its receipt. Server resolves instruments, actor and IDs. Return canonical visible amounts, version and warnings. |
| Reads | Extend existing transaction and account DTOs with scoped movement summaries. Project only authorized sides. Support kind, date, account and currency filtering. Return stable counts, ordering and pagination. Do not expose raw parent records or use an unrestricted join in a selected-scope response. |

Keep exact decimal strings at the API boundary, PostgreSQL `numeric` and authoritative Decimal calculations. Validate input precision against the transaction contract, reject unsupported precision and round only formatted display values. Initially offer only configured currencies from the supported set of NZD, USD, HKD, CNY, GBP and EUR. Keep existing NZD, USD and CNY reporting choices. Use the shared [business date](../time-policy.md#app-business-dates) for defaults and a real calendar date for both sides. Preserve explicit dates across viewer time zones.

### Integrity, authorization and failure behavior

1. Apply [current authorization](../auth.md#enforcement) before any read, preview or mutation. Only active administrators can preview writes or mutate eligible endpoints. Require access to both. Check both accounts again at commit. Keep database writes service-only with RLS. Never accept client-supplied generated rows, roles or actor IDs. Block direct edit, delete or conversion of any child through ordinary transaction endpoints.
2. For selected viewers expose only authorized account activity. Omit hidden counterpart names, identifiers, linkage, fee, balances and navigation. Use a neutral local debit or credit label when necessary. Avoid copying hidden account information into generated text. Keep existing visible free-text exceptions. Scope counts, warnings and caches before aggregation. Empty access yields no activity.
3. Preview and validate the complete candidate history using stable date, creation and ID order. Apply each movement as a single ordered event and each leg exactly once. Require source cash for amount plus fee in that currency on that date. Never draw on another currency. Recheck subsequent transfers, exchanges and buys when **any** earlier row changes, including ordinary deposits, openings or deletions. Preserve the [existing timeline](../../packages/shared/src/transactionTimeline.ts) treatment of unrelated explicit liabilities and legacy deficits. Reject new or worsened covered deficits and identify the first affected date.
4. Reuse [atomic transaction safeguards](../api.md#atomic-transaction-writes) through a dedicated movement writer under the same ledger revision lock. Recalculate affected existing snapshots from the earliest old or new date, including both accounts. Commit header, all legs, audit, retry record, revision and snapshot changes together. Preserve order on edits. Keep the operation kind immutable. To change kind, delete and re-enter after validating the effect on later activity. A note-only change leaves financial rows and snapshots untouched. No trade price backfill or market FX write.
5. Use an administrator-scoped creation key with canonical fingerprint, atomic success receipt and current authorization on replay. Same key and input return the original result even after edit or delete. Conflicting input fails. Require expected movement version for updates and deletes and reject stale ledger preparation. Roll back all changes on failure. Unknown outcomes require readback before retry. Keep errors localized and sanitized. Invalidate affected balance, history, trend, report and snapshot caches after success.

## Existing features and data impact

### Baseline supplied by the owner

- TEST and PROD currently have identical account master information. Assume those fields stay unchanged until launch. Reuse the same account classification decisions across both environments. This is a rollout assumption, not an instruction to disable account editing or synchronize databases.
- The owner confirms **no investment-purpose bank accounts** and **no brokerage cash in a non-base currency**. Plan for zero changes to existing account purposes, base currencies and balances for these two rules. No bank reclassification project, foreign-cash conversion, synthetic opening or compensating journal is in scope.
- These statements do not imply identical transactions, historical activity, grants, prices, snapshots or deployed schema. Treat each environment independently under the [database lifecycle](../deployment.md#launch-and-database-lifecycle). Record only aggregate compatibility results outside private operator evidence.

### Baseline and intended delta

| Existing behavior and evidence | Change and regression risk |
| --- | --- |
| [Account form](../../apps/web/src/pages/AccountsPage.tsx) edits type and purpose separately. [Account API](../../apps/api/src/services/accountService.ts) defaults an omitted purpose to investment. | Change create, edit, opening steps and API validation together. Preserve existing account identifiers, access grants, credentials and account metadata. No account rewrite expected. |
| [Cash entry](../../apps/web/src/pages/TransactionsPage.tsx) and [balances](../../apps/api/src/services/transactionService.ts) use one base cash instrument. Openings are unique per account. | Change bank selection, opening checks and zero-balance responses. Preserve each existing opening exactly once. Check all non-bank write paths because validating transaction currency against instrument currency alone cannot enforce brokerage base cash. |
| [Holdings](../../packages/shared/src/index.ts) already distinguish account and instrument. [Trade settlement](../data-model.md#transactions) uses account base currency. | Reuse native cash arithmetic and keep current trade, dividend, carrying cost, price and FX rules. No revaluation of old settlements, replacement of historical FX, or currency conversion of old rows. |
| [Atomic write service](../../apps/api/src/services/atomicTransactionWriteService.ts) and [SQL writer](../../supabase/migrations/20261003010000_atomic_transaction_writes.sql) model a trade and one same-account settlement. | Extend the revision and validation boundary. Preserve existing generated-leg constraints. Update transaction readers, filters, retry storage, deletion checks and database export support for the new source. |
| [Performance](../../apps/api/src/services/investmentPerformanceService.ts), [trend reads](../../apps/api/src/repositories/transactionRepository.ts), [account detail](../../apps/api/src/services/accountDetailService.ts) and [monthly summaries](../../apps/api/src/services/monthlySummaryService.ts) select manual principal. | A new source would be skipped by these paths. Include eligible movement sides consistently. Preserve historical principal, profit, monthly notes, contribution and missing-data behavior for unchanged histories. Bank detail loses investment labels by design. |
| [Daily overview](../../apps/api/src/services/holdingService.ts) selects manual deposits and withdrawals. Imported bank statements use separate spending accounts. | Add scoped movement activity without duplicating it in spending or education. Treat imported exclusions as classification only. Do not count imported spending accounts as transfer endpoints. |
| [Snapshots](../data-model.md#portfolio-valuation-snapshots) store per-account rows and current purpose determines historical membership. | No blanket snapshot rewrite for the schema change. New backdated movements trigger ordinary affected-date recomputation. Preserve revision safeguards, recovery cursors, cutoff, selected-scope reads and all-account compatibility. No new price provider, scheduler or background service. |
| [Backup and restore](../operations/backup-restore.md) allowlist tables, preserve exact values and validate formats. | Version the successor to the format on the target branch. Include movements, leg links and retained creation receipts in the same export snapshot. Restore identities and accounts before headers and legs. Validate the whole operation before exposing restored data. |

### Compatibility and recovery

1. **Before enforcement**, run separately authorized read-only compatibility checks per environment. Verify the supplied invariants as assertions. Check archival as well as active references, bank security history, non-investment brokerage purpose, non-bank opening uniqueness, currency/instrument availability, and inactive or ambiguous cash instruments. Distinguish zero holdings today from incompatible historical rows. Keep legacy education read-only. An unexpected mismatch stops the affected enforcement step for review. No automatic fix.
2. **Preserve history.** Existing manual deposits, withdrawals, adjustments, generated settlements, imported exclusions and their original retry keys remain independent. Do not infer transfers or exchanges from prior entries. Use a clear start date for manual adoption to avoid entering existing activity twice. Correct already-entered events only by separate explicit instruction.
3. **Prove neutrality before new movements.** Compare before/after account and currency totals, transaction identities and counts, opening rows, existing settlement links, scoped principal, profit, monthly summaries, snapshot totals and warnings using identical market inputs and reporting dates. Expect zero financial deltas. Account UI presentation and the number of explicitly available zero currencies may differ. Do not use TEST totals as the PROD baseline.
4. **Introduce compatible readers first.** Prepare additive schema, opening guard replacement, permissions, writer, exporter, validators and restore support together. Validate pre-existing rows before enforcing guards. Require compatible API, web, jobs and recovery tooling before accepting any new currency opening or movement. Verify separately in TEST and PROD under their own release procedures. No deployment or migration authority follows from this design.
5. **Recovery.** Verify old archive checksums before normalization. Initialize absent movement data empty and keep prior unlinked rows unchanged. Reject orphan, duplicate, incomplete or inconsistent pairs. Test exact re-export and replay retention on disposable PostgreSQL. Before first new-format data, verify old-reader compatibility for any rollback. After a multi-currency opening or paired movement exists, contain incompatible writes and use a compatible forward fix or separately authorized recovery. Never drop movement data, reintroduce the old opening index blindly or copy TEST data into PROD.

## Acceptance and decisions

| Case | Required evidence |
| --- | --- |
| Existing ledger | Fixed-input pre/post parity, unchanged original settlements and openings, zero inferred pairs. Old backups restore with no movements. |
| Account guardrails | Bank and brokerage purposes locked on create and edit. Partial updates and direct API calls cannot bypass it. No bank securities. Two bank currency openings succeed, duplicate currency and second brokerage opening fail even concurrently. No non-base brokerage cash through deposits, adjustments, fees or transfers. |
| Amounts and availability | Execute the worked example and reverse it. Reject same-account transfer, different-currency transfer, same-currency exchange, non-bank exchange, invalid dates, invalid precision, missing instruments and insufficient source funds including fee. No fallback to a different currency. |
| Investment reporting | Test each direction above in USD, NZD and CNY, including fee, month boundary, account-only, both-sided, empty and one-sided viewer scopes. Test missing exact principal FX versus missing valuation FX separately. Verify a foreign security settles only in broker base currency. |
| History and failure | Edit date, account and amount, delete and undo through a corrected entry. Reject changes impairing a later buy or transfer. Exercise concurrent changes, repeated creates, stale versions, unknown outcomes, snapshot failure and rollback after each leg. No orphan, duplicate or direct child mutation. |
| Privacy and presentation | Verify hidden counterpart data cannot leak through filters, counts, warnings, exports, lookups or stale caches. Check transfer grouping, native balances, bank-only labels, no duplicate consumption, and correct per-currency zeros. |
| Recovery | Test old and new format restore, corrupted links, exact numeric round trip, deleted-operation retry and snapshot regeneration with synthetic data only. |

Follow [validation](../local-testing.md#validation), independent review and [authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance) with real user login, both languages, both themes and all five required viewports. Include focused transaction, timeline, valuation, trend, monthly, authorization and backup tests. Separate implementation evidence from deployment and visual acceptance.

**Approved boundaries.** Keep one posting date, one optional source-currency fee, no overdraft for a new movement and no auto-linking. Bank-only multi-currency support avoids changing security settlement. Aggregate-aware principal, atomic history edits and recoverable backups are the costliest parts. Deliver the bank cash rules and balances before enabling paired writes. Enable transfer and exchange only with their reports, scoped reads and recovery support. Later consideration of cross-currency remittances or transit balances should depend on actual statement examples.

## UI glossary

The existing labels follow the [English](../../apps/web/src/i18n/resources/en/investment.ts) and [Simplified Chinese](../../apps/web/src/i18n/resources/zh-CN/investment.ts) resources. The two actions and the explanatory text are new.

| Use | English | Simplified Chinese |
| --- | --- | --- |
| Account type `bank` | Bank account | 银行账户 |
| Account type `brokerage` | Brokerage account | 券商账户 |
| Account purpose `daily_expense` | Daily spending | 日常收支 |
| Account purpose `investment` | Investment | 投资 |
| Transfer between accounts | Cash transfer | 现金转账 |
| Exchange within a bank account | Currency exchange | 账户换汇 |
| Bank account help text | Bank balances are excluded from investment assets. | 银行账户不计入投资资产 |
