# Data Model

**Contents:** [Account authorization](#account-authorization-records) · [Education reserve](#education-reserve) · [Shared Business Tables](#shared-business-tables) · [Instruments](#instruments) · [Transactions](#transactions) · [Market Data Foundation](#market-data-foundation) · [Derived Holdings](#derived-holdings) · [Dashboard Summary Valuation](#dashboard-summary-valuation) · [Portfolio Valuation Snapshots](#portfolio-valuation-snapshots) · [Monthly Family Review](#monthly-family-review) · [Seeded Instruments](#seeded-instruments) · [Financial Values](#financial-values) · [Integrity](#integrity) · [RLS](#rls) · [Spending imports](#spending-imports) · [Investment Overview Performance](#investment-overview-performance) · [API Error Tracking](#api-error-tracking) · [Application identities](#application-identities) · [Instrument activity](#instrument-activity) · [Acquisition & snapshot availability](#acquisition-and-snapshot-availability-additions) · [Investment classification](#investment-classification)

The [currency index](../supabase/migrations/20261228020000_unique_cash_currency.sql) enforces at most one row per currency in `public.instruments` where `asset_type = 'cash'`, including inactive rows. It covers inserts, currency edits and type changes. A currency may be unconfigured. Reuse the same instrument across accounts and track quantities by account and instrument. Non-cash rows are outside this index. The movement writer still checks the referenced ID, type, activity and currency for each new leg.

## Account authorization records

Local migration 20261101090000_account_access.sql introduces account_access_policies (user identity, all/selected mode, revision), typed account_ledger_grants/account_spending_grants/account_education_grants with resource foreign keys, and account_access_audit. Grant pairs are unique; the audit records actor, target, time, and before/after scope. These are accessor policies, not ownership fields. Initialization grants no viewer accounts. Schema application and initial existing-user allocation remain separate operator-authorized steps. Scoped spending/cashflow reads and backup exporter changes follow in the three subsequent 20261101 migrations. No financial schema or formula is changed.

The [cash movement migration](../supabase/migrations/20261228010000_cash_movements.sql) replaces the prior single-opening index. Banks allow one opening per currency. Other accounts retain a single base-currency opening. Guard account and cash instrument identity against incompatible history under the ledger revision lock.

## Education reserve

`education_reserve_funds` represents one logical multi-currency education fund, with no bank-account identities. Its singleton key is constrained to `education`. `legacy_account_id` retains migration provenance; `cutover_at` activates the new write path and database guards on legacy education accounts/transactions.

`education_reserve_entries` stores dated manual contributions, opening balances, education expenses, refunds, withdrawals, and exchanges. Amounts and optional exchange target amounts are positive PostgreSQL `numeric(20,6)` values; API/backup DTOs return exact strings. Expenses/refunds have tuition, accommodation, living-allowance, or other categories. Exchanges are one row with two currency effects. Versions reject stale edits. Linked refunds must match fund, currency, category, and date ordering, and cannot exceed the original expense; fund-row locking serializes these checks. Standalone historical refunds are identifiable. Negative balances are allowed and displayed with a warning.

Balances are derived with exact decimals: opening + contributions + refunds - expenses - withdrawals - exchange out + exchange in. Education spending is expenses minus refunds. Date/category filters change period summaries, not current balances or lifetime spending. Education funds do not enter investment holdings, snapshots, investment monthly summaries, or daily bank-statement rows. The purpose-filtered combined cashflow report shows separate daily/education totals and omits internal transfers from consumption.

Backup version 7 adds Kernel NTA refresh state and metadata; version 6 introduced both reserve tables and exports both amount fields as strings. Versions 2–6 retain version-specific compatibility restrictions; version-1 restoration remains outside supported operational scope. See [backup and restore](operations/backup-restore.md). Restore accounts/transactions before reserve funds/entries, inside one transaction with deferred self-reference checks. On restoration into an occupied database, clear reserve entries/funds before legacy transactions/accounts to remove references and active legacy-write guards. Older backups need the empty singleton fund initialized before reviewed education migration; they do not contain new education history.

`金财屋` / `Family Ledger` is a single-family shared ledger. Core business data is shared by the family, not owned by individual users.

Users are accessors/operators only. User-specific access and preference tables include:

- `profiles`: application user preferences linked to stable `app_users` UUIDs.
- `user_roles`: active `viewer` / `admin` access role.
- `account_access_policies` and typed grant tables: account visibility; `account_access_audit`: authorization change history.

New profile rows default to `preferred_currency = 'CNY'`, `gain_color_scheme = 'red_positive'`, and `ui_theme = 'light'`. Existing saved preferences are not rewritten when defaults change.

Business tables do not use `user_id` as an ownership field. Where useful, they use audit fields only:

- `created_by_user_id`
- `updated_by_user_id`

## Shared Business Tables

- `investment_accounts`: shared brokerage, fund platform, bank, retirement, and other accounts. It includes non-confidential `trading_info` for app installation, login entry, and operational notes.
- `instruments`: shared instrument/security/fund master list.
- `transactions`: shared investment transaction records.
- `currencies`: supported currency reference data.
- `instrument_prices`: shared provider-supplied historical prices for instruments.
- `kernel_price_anchors`: append-only actual Kernel unit-price anchors and derived published-USF-NTA references, preserving legacy opening-price records.
- `kernel_nta_refresh_state`: pending snapshot repair date and concurrency token for resumable Kernel refreshes.
- `exchange_rates`: shared provider-supplied FX rates for valuation and future tax-assist separation.
- `job_runs`: scheduled/batch job execution audit records.
- `data_provider_runs`: per-provider audit records under a job run.
- `portfolio_snapshot_headers`: stored snapshot identity, date, historical FX rates, notes, and timestamps.
- `portfolio_snapshots`: read-only aggregate view derived from snapshot headers and account snapshots.
- `portfolio_account_snapshots`: per-account rows under each daily portfolio snapshot.

Scheduled ledger backups export these public app tables only through the allowlisted `public.export_ledger_backup()` database RPC, which reads all backup tables in one PostgreSQL statement snapshot. The backup deliberately excludes Supabase Auth internals, frontend assets, AWS/SSM secrets, and decrypted trading account passwords. Version-9 backups include app_users identities before their dependents; older backups require an explicit reviewed identity mapping. Credentials and sessions remain outside ledger backups.

Trading account passwords are not stored in Postgres. Each account has one SSM SecureString parameter named from the deployment prefix plus the account id. New accounts receive the placeholder value `尚未设置交易密码`; deleting an account also deletes its SSM password parameter after the API confirms the account has no transactions.

## Instruments

The [fund calendar migration](../supabase/migrations/20261223090000_fund_calendars.sql) converts PIE rows in place under lock. It rejects pre-existing mutual funds, checks the complete ID set and leaves source configuration and links intact. The current fund type is `mutual_fund`. It conveys no tax status. Only funds can add one nullable `underlying_exchange`. Each instrument has a nonnegative smallint `price_publication_lag` defaulting to zero. The migration activates no product settings. See [format 17](operations/backup-restore.md#fund-calendars-format-17).

`asset_type` is a classification field, not a separate table in Stage 1.

`market_region` distinguishes broad regions such as `US`, `HK`, `CN`, `NZ`, `UK`, `MULTI`, and `OTHER`.

`exchange` distinguishes venues or platform-specific sources such as `NASDAQ`, `NYSE_ARCA`, `HKEX`, `SSE`, `SZSE`, `INVESTNOW`, and `CASH`.

Price source fields configure scheduled price ingestion, dashboard quote lookup, and display metadata:

- `short_name`
- `description`
- `price_source`
- `price_source_symbol`
- `price_source_exchange`
- `price_update_enabled`
- `price_update_priority`
- `source_url`
- `source_checked_at`

Latest close price fetching is implemented for the configured scheduled sources. Stable source metadata lives in the shared code-backed registry; database instrument columns remain named `price_source` for compatibility.

Instrument master records are maintained through the Lambda API. `name` remains the full legal/provider-facing name; `short_name` is the compact display label used in dense tables and dashboard activity cards. `short_name` is required, nonblank, and limited to 32 characters. For asset types other than `other`, `symbol` and `exchange` are required. If an instrument has transaction records or stored price history, it is retained and cannot be hard-deleted through the API.

## Transactions

A cash_movements header owns kind, date, notes, creation order, actor and version. Transactions with source movement reference it by movement_id and unique movement_role. Deferred validation checks a withdrawal, deposit and optional separate fee on the source. No header balance or market FX is persisted. A service-only writer commits the full group and affected existing snapshots against one revision. The cash_movement_requests receipt survives deletion for authorized create replay. Only an explicit pair cancels before principal FX lookup. Preserve individual signed contributions.

`transaction_create_requests` retains administrator/key uniqueness, a normalized request fingerprint, the original successful JSON response, and transaction identity. It is inserted atomically with the parent/cash/price/snapshot mutation. Transaction identity deliberately has no cascading foreign key: deletion must not permit a retried old request to recreate the trade. No automatic expiry applies.

Transactions are entered through the Lambda API and always reference an account and an instrument. Transaction currency must match the selected instrument currency.

- `opening_position` references a non-cash instrument and stores the starting quantity plus total carrying cost in `gross_amount`.
- `opening_balance` references a cash instrument and stores the starting cash balance in `gross_amount`.
- `buy` and `sell` reference non-cash instruments. Their `gross_amount` is calculated in the API as `quantity * price`, rounded half-up to six decimal places.
- `buy`, `sell`, and `dividend` automatically create or update a generated linked cash transaction in the account base currency. A buy creates a cash `withdrawal`; a sell creates a cash `deposit`; a dividend creates a cash `deposit` for `gross_amount - tax` when the net amount is positive.
- `dividend` references the paying non-cash instrument and may record withholding in `tax`; withholding cannot exceed `gross_amount`.
- `deposit`, `withdrawal`, `interest`, `fee`, `tax`, and `adjustment` reference currency-matching cash instruments.
- Standalone `fee` records store their value in `fee`; standalone `tax` records store their value in `tax`.
- `adjustment` records store a non-negative `gross_amount` and use `adjustment_direction` (`increase` or `decrease`) to describe direction.
- Generated cash legs are marked with `transaction_source = 'generated_cash_leg'` and `linked_transaction_id` pointing to the parent trade or dividend. They cannot be edited or deleted directly through the API.
- Parent buy/sell/dividend rows store the derived `settlement_currency` and `settlement_amount` for display and audit. The settlement currency defaults to the account `base_currency`.
- Transaction records do not store manual FX rates. Buy/sell/dividend settlement cash amounts use the latest stored valuation FX from `exchange_rates` on or before the trade date; missing settlement FX rejects the write request.

## Market Data Foundation

**Observed sessions and comparison**

The singleton `market_session_policy` can opt into `comparison-v1` scheduled observations from a date with no financial publication or automatic promotion. Only a separately approved `listed-v1` boundary enables observed valuation and joint fund timing. A comparison pointer on the boundary needs a fresh observation with the previous revision as its write guard. Never relabel a stored comparison. The [maintenance API](api.md#currency-allocation-and-snapshot-coverage) reads a sanitized report. Under the ledger lock, recompute the submitted impact and check current session and listing revisions before appending a correction. The repair boundary includes the next exact eligible automatic price for return comparisons. Fund timing is read from current decisions and counted separately from snapshot invalidation. Manual security retries respect existing ownership and provider cooldown.

The [session design](specs/2026-12-27-market-sessions-design.md) uses one `market_sessions` pointer per exchange and date into append-only `market_session_revisions`. These record source identities, date coverage, dates without closes, decision method, checked and confirmed instants, retry state and legacy calendar comparison. Store one revision per instrument and date change in `instrument_session_gaps`. An empty `market_session_policy` preserves legacy behavior. The migration inserts no policy. The service-only listed evidence read joins current decisions with the latest dated gap for the same security identity. Completion checks the lease, symbol, exchange, currency and session revision even for empty responses. Record manual confirmation, revocation or unsafe status against a specific day with an active administrator, reason and expected revisions. A multi-day confirmation comprises explicit dates. Store original and superseding decisions. Use dated pending work for bounded corrections without moving an unrelated repair cursor. Restore with [format 19](operations/backup-restore.md#observed-sessions-format-19).

When no stored opening supplies a predecessor, the job can record the previous covered legacy opening on the current observation. Both histories must show activity on that date and neither may show later activity before the target. Skip this fallback for disputed venues, an existing decision on the candidate date or an inconclusive lookup. Never create a historical decision or infer a closure from the predecessor alone.

The [comparison writer](../supabase/migrations/20261230010000_session_history_comparison.sql) accepts a single pair of histories in the configured comparison window. Both must include the same preceding open session and no later activity through the target. Preserve actual cache metadata and leave transport proof fields null. Validate the regular close plus 30 minutes and reject an obsolete predecessor or intervening opening under the ledger lock. Keep inferred comparison closures out of the retry and overlap queues. Retain legacy version and status for disagreement analysis. Listed valuation still requires independent proofs. Backup format 20 is unchanged.

Only the service role may call the session writer. Lock the ledger revision and verify the expected session revision before appending. Reviewed changes require an active administrator and reason. Comparison cannot publish. Under a separately effective policy, changed decisions invalidate snapshots and advance repair and ledger revisions atomically. Identical replays do not enqueue work.

The service-only `fund_session_evidence()` read returns the current policy's dated observations and latest eligible FundRock dates. No effective policy returns null. Empty observations under an effective policy retain uncertainty. The stable `kernel_anchor_publication()` read pairs the existing anchor records and this evidence in one database snapshot. Neither read writes publication dates or modifies price history. No additional backup tables are needed.

Inferred closures are restricted to local comparison. Retain sanitized source proof identifiers, attempt and next eligible check alongside each observation. Enforce the [delay policy](plans/2026-12-27-market-sessions.md#delay-policy-and-local-comparison) against the preceding saved revision. Preserve an inferred closure on an inconclusive absence and accept subsequent verified trading activity. No default writer or active inference policy is installed.

For [activated Foundation references](specs/2026-12-22-investment-market-calendars-design.md#historical-boundary), `kernel_nta_refresh_state` carries a frozen `foundation_from` and `foundation_id`, a dirty interval and exact calculation evidence by date. Legacy USF fields remain replay metadata. Only the newest applicable actual root and two exact matching FundRock unit prices qualify. The SQL writer derives NZD estimates once at ten decimals, records evidence changes and rejects legacy refreshes. Pre-boundary prices are protected. A dirty interval blocks mixed publication. Restore under [format 18](operations/backup-restore.md#kernel-foundation-reference-format-18). The USF writer description below applies before activation.

The canonical valuation currency for stored market data is USD.

`exchange_rates` stores provider-supplied calendar-date rates as:

```text
1 from_currency = rate USD
```

Examples:

- `NZD -> USD = 0.61`
- `CNY -> USD = 0.138`
- `HKD -> USD = 0.128`

Valuation FX records use `rate_type = 'valuation'` and must target `USD`. Tax-specific FX handling remains separate through `rate_type = 'tax'` or a future dedicated table.

The FX job derives provider target currencies from distinct account base currencies and instrument currencies, skips `USD` provider requests, and no longer persists `USD -> USD` rows. USD is treated as rate `1` inside valuation code only. The job can also fetch a provider rate for a supplied historical `rateDate`; otherwise it retrieves the latest available provider rate date.

`instrument_prices` stores provider-supplied calendar-date instrument close prices, published unit prices, or explicit proxy estimates in the instrument price currency. `is_estimated` distinguishes estimates from exact values and defaults to false. `price_date` and `rate_date` are provider/exchange dates. `fetched_at`, `job_started_at`, and `job_finished_at` are UTC timestamps and must not be treated as the provider price/rate date.

Historical provider price ingestion persists confirmed closes or published unit prices, not live intraday quotes. Dashboard/live quote values belong in `dashboard_instrument_quotes`. The explicit estimate and transaction-generated manual-price paths below retain their documented semantics; this distinction does not remove those paths. Cross-layer date handling follows the [time policy](time-policy.md).

When an admin creates a past-date buy or sell transaction and no `instrument_prices` row exists for that instrument, date, and currency, the API writes a `manual` price row using the transaction price before recalculating affected snapshots. Transaction-generated rows carry `source_transaction_id`; editing the transaction reconciles its owned row, and deleting the transaction removes it through the foreign key cascade. Independently maintained and provider prices keep this field null and are never removed by transaction lifecycle handling. This is an intentional consistency trade-off: a transaction price is not guaranteed to equal the official close, but using it as a best-effort historical price keeps derived snapshots internally consistent and avoids turning affected aggregate values unavailable until an operator replaces it with a better market-data record.

The FundRock price job stores public Foundation Series PIE per-unit NAV from the `Unit Price` column as NZD instrument prices for enabled `FS_NASDAQ_100`, `FS_TOTAL_WORLD`, and `FS_US_500` targets. It does not store buy/sell prices, total fund `Net Asset Value`, spreads, fees, distributions, or invented historical backfills. Publication can lag valuation dates by multiple days. Current valuations and the source-specific formal snapshot policy below use the latest eligible unit price with its provider-supplied date.

The FundRock unit-price table accepts `M/D/YYYY` and `M/D/YY` (explicitly 2000-2099), plus ISO dates; its performance table uses `D/M/YYYY`. The importer validates calendar dates and rejects dates later than the fetch date in `Pacific/Auckland`. Multiple non-listed funds share one fixed document, with at most one NAV publication per day and no guaranteed daily publication. Document versions and individual NAV dates are distinct. Exact responses are deduplicated in private S3 with separate observations and rolling 90-day retention; see [source evidence operations](operations/market-data-source-archive.md). Archive/parser deployment is tracked in [release evidence](releases/2026-11-27-fundrock-nav-and-source-archive.md). Uncollected prices must not be fabricated; prior date-repair evidence remains in [TEST history](releases/test-release-history.md#fundrock-date-repair-2026-09-06).

The stock/ETF price job also ingests best-effort latest daily prices for enabled instruments configured in the database:

- `yahoo_finance`: enabled instruments with `price_source = 'yahoo_finance'` and a non-empty `price_source_symbol`.
- `eastmoney`: enabled instruments with `price_source = 'eastmoney'`, a non-empty `price_source_symbol`, and a supported China exchange.
- `kernel_estimate`: the configured NZD Kernel PIE target (identified by ID and source configuration, not its editable symbol) using `USF.NZ` on `NZX` as its proxy. It remains disabled until the first anchor is saved.

Kernel estimates use official USF per-unit NZD NTA announcements. The NTA announcement title date is the Kernel valuation date, including Monday; no weekday shift applies. The legacy session-date helper remains for historical opening-price callers only. Missing holiday dates are omitted; the next available record is never reassigned to a missing date. Publication time is stored separately as UTC and only already-published announcements are eligible.

The newest actual anchor date/revision applicable to each Kernel valuation date is chosen before checking NTA availability. An unpaired winner blocks its subsequent interval, without falling back to an older paired root. Earlier intervals and actual prices remain usable. New actual roots store nullable reference fields, source and observed decimal precision; pairing appends NTA references and never changes root date/value/revision order. Legacy metadata remains unknown/null. The ratio is unchanged:

```text
estimated price = actual Kernel anchor price × corresponding USF NTA ÷ corresponding anchor USF NTA
```

Decimal arithmetic rounds once, half-up, to numeric(28,10). Generated rows use provider `Kernel Estimate (USF NTA)` and `is_estimated = true`; actual and manual prices keep precedence. No open, close, or intraday market price is used. `proxy_close` / `proxyClose` remains a compatibility field; `proxy_value_type` identifies legacy `open`, complete `nta`, or independent actual `pending` roots. NTA anchors include announcement ID, publication time and `nta_mapping_version`. Version 1 is retained historical shifted evidence; version 2 is same-date evidence. Only version-2 references can pair current actual roots; old references remain audit-only, even when published later. Derived retry uniqueness includes root, mapping version and announcement. Conversion and NTA corrections append records with `derived_from_anchor_id`; their creation times never reorder actual user revisions.

The independent save atomically persists/reuses actual roots and prices, retires estimates up to the next actual date, and queues snapshot repair without provider access. Conflicting manual or more precise Kernel Anchor values are protected. The atomic NTA refresh validates the complete persisted root set, nullable/complete reference shape, selected actual interval, dated target evidence and decimal ratio. The refresh rejects client roots without `mapping_version=2`, checks same-date references and estimates, and scopes stale-reference ordering to the same valuation date/version. It retains latest NTA observations (exact decimal strings in `kernel_nta_refresh_state.nta_observations`, with version-2 keys `v2:YYYY-MM-DD`; legacy bare-date observations remain audit evidence) to reject stale root or target announcements, retires old estimates, writes corrected/missing NTA estimates, and records pending snapshot recalculation. Completion clears that pending date only for the matching refresh token. A failed recalculation is retried on the next refresh. Unchanged prices do not trigger new snapshot work. Old opening-price writes are rejected after schema cutover. Legacy audit rows and actual/manual/transaction-owned prices are retained. Source-owned estimates on protected dates are retired rather than regenerated. Source-price revision records preserve inserts, corrections and retirements; unchanged retries add no audit revisions.

The adapter reads the annual JSON announcement lists used by the [NZX website](https://www.nzx.com/companies/USF/announcements). This is a publicly reachable website endpoint, not a documented stability guarantee or evidence of a data-use licence. [NZX licensing guidance](https://www.nzx.com/services/products-tools/data-connectivity/nzx-market-data/data-licensing) remains relevant. Distribution, fees, tax, FX fixing and tracking differences can still affect accuracy; use new actual anchors for calibration.

The existing global batch and snapshot schedules are unchanged. Late NTA publication is picked up on the next scheduled or manual refresh; the most recent stored price remains usable until then. Kernel no longer uses exchange open/close confirmation cutoffs.

Yahoo daily-bar parsing uses the exchange timezone and raw quote fields, never adjusted close. Standard scheduled price ingestion uses `quote.close` and skips same-day rows before the relevant exchange close-confirmation cutoff, including `17:15 Pacific/Auckland` for NZX. Kernel estimation uses published NTA announcements rather than Yahoo bars. Dashboard-only live or delayed quotes remain in `dashboard_instrument_quotes`.

`job_runs` and `data_provider_runs` only track ingestion attempts and counts. They are audit records for completed or attempted jobs and are not themselves valuation snapshots.

`job_runs.trigger_source` records whether an attempt came from an EventBridge schedule (`schedule`) or an admin-triggered web action (`manual`). Manual runs may also include `triggered_by_user_id` and `trigger_request_id` so the Data Sync UI can correlate a submitted retrieval request with later audit rows.

## Derived Holdings

Holdings are a read-only derived view calculated by the Lambda API from transaction history, grouped by account and instrument. No separate holdings table is introduced.

- Security quantities and native remaining carrying cost use weighted average cost in the instrument currency.
- When historical valuation FX is available, holdings also carry a USD cost basis derived from buy settlement cash amounts or transaction-date native carrying cost. This USD cost basis is reduced on sells with the same weighted-average method and is used for reporting-currency unrealized gain so cost does not move with later FX rates.
- Opening positions add starting quantity and carrying cost before later buys and sells are applied.
- Buys add `gross_amount + fee + tax` to carrying cost; sells remove units at the prior average unit cost. Sell-side fees and taxes are not included in remaining carrying cost.
- Dividends do not change security quantity or carrying cost.
- Cash balances use transactions linked to cash instruments: opening balances, deposits, generated sell/dividend cash legs, and interest increase balance; withdrawals, generated buy cash legs, fees, and taxes reduce balance; adjustments use their recorded direction.
- A security buy/sell/dividend automatically creates the matching linked cash transaction when there is a positive cash movement; other cash movements remain explicit cash transactions.
- Final zero positions are omitted.
- Transaction mutation validation replays the candidate history in trade-date/creation-time/ID order, checking cash before buys and units before sells. The API's create timestamp is persisted to preserve that order. Linked cash is applied once with its parent for validation. Newly introduced or worsened per-trade deficits fail; unchanged/improved legacy deficits and explicit cash liabilities remain supported. These checks do not change weighted-average cost calculations or settlement amounts.
- A negative cash balance is returned with `NEGATIVE_POSITION`.
- A security position that becomes negative is returned with `NEGATIVE_POSITION` and `COST_BASIS_UNAVAILABLE`, and its average cost and remaining cost are null.

Holding rows report native-currency quantity and carrying cost, plus optional valuation fields in a requested reporting currency (`NZD`, `USD`, or `CNY`). Investment overview row market values use the same current/delayed quote cache and stored-price fallback as the dashboard, with USD-centered valuation FX. Detail and historical valuation paths continue to use stored prices. Row unrealized gain applies only to non-cash holdings with available carrying cost; the web UI labels it `Unrealized gain/loss`.

## Dashboard Summary Valuation

The current read-only dashboard summary values current non-zero holdings without persisting a derived dashboard record. Dashboard valuation is USD-centered internally and is displayed in the selected reporting currency: `NZD`, `USD`, or `CNY`.

- `dashboard_instrument_quotes` stores the latest dashboard-only delayed quote cache per instrument and provider. Five minutes determines acquisition eligibility. For active eligible instruments retain the last matching same-business-date quote with its original acquisition time during refresh, provider failure and after close. Other expired quotes yield to stored prices. Inactive instruments still lose cache eligibility at expiry.
- Each live quote provider has a six-second batch deadline with at most two concurrent upstream requests. Deadline expiry preserves completed quotes for caching and stops the remaining requests; missing quotes do not block stored-close fallback. This deadline and partial-result behavior do not apply to scheduled historical-price ingestion.
- Securities use the dashboard quote cache for current dashboard valuation when available; daily movement compares that quote with the latest stored market close before the quote date, or the latest stored close as a display baseline when no earlier close exists.
- Historical snapshots and data maintenance query pages continue to use stored `instrument_prices` close records, not dashboard quote cache rows.
- Cash uses its derived cash balance and has zero daily price movement.
- Stored FX rates are USD-centered in `exchange_rates`. The dashboard converts each holding currency to USD, then converts aggregate monetary values to the requested reporting currency using the latest valuation FX rates.
- `todayChange` / latest movement is price movement on current holdings: current quantity times current/latest price minus current quantity times the preceding stored price. The dashboard labels eligible movement `Current business-day change` (see the [API eligibility rules](api.md#dashboard-read-api)). It is not cash-flow-adjusted portfolio daily P&L and not a persisted snapshot change, so buys and sells on the same business date can affect the movement base.
- Unrealized gain is market value less transaction-date USD cost basis for securities only, converted to the requested reporting currency for display.
- Dashboard `allocations` are account-plus-cash rows for `Securities accounts and cash`; `holdingAllocations` are instrument-plus-cash rows for `Security distribution`.
- `holdingAllocations` aggregate the same non-cash instrument across all accounts and combine all cash currencies into one `Cash` row. Unavailable row market values make the aggregate value and percentage unavailable. Percentages are omitted when total assets are unavailable or zero.
- `dailyTradeCount` uses the current app business date and counts only buy/sell security transactions, excluding generated cash legs.

The summary and valued holdings response return unavailable (`null`) monetary fields rather than incomplete totals when required quote/price, FX, or cost-basis information is absent. Price and FX records are normally maintained by scheduled jobs or admin-triggered data maintenance retrievals; trusted operators may still load or repair records outside the app when needed.

## Portfolio Valuation Snapshots

The [bounded historical policy](specs/market-data-and-snapshot-recovery.md#formal-snapshot-eligibility) uses existing account warning JSON. Listed notices include the rule version. Exceptional NAV notices preserve `priceSource`, `priceDate`, `priceKind`, `snapshotDate`, `venue`, `calendarVersion`, `ruleVersion`, `ordinarySource`, `ordinaryPriceId` and `basisPriceId`. The November FundRock basis and Adminis winner are distinct immutable inputs. Re-evaluate source rows and Kernel pairing evidence on replay. No new price, reference or schema is required.

Existing revision/repair reliability was deployed to TEST under the [2026-11-02 release](releases/2026-11-02-ledger-processing-test.md); initial repair and executor readiness require separate current evidence. The [acquisition/availability changes](specs/market-data-and-snapshot-recovery.md) were applied and delivered under the [2026-11-04 recovery release](releases/2026-11-04-market-data-recovery-test.md). Standalone behavior: standalone snapshot publications compare a pre-read ledger revision under the ledger lock before acquiring the per-date lock. The unchecked replacement helper is private; transaction commits invoke it while already holding that lock. Jobs retry changed-input calculations at most three times. Price/FX changes atomically invalidate `snapshot_repair_state`; token-checked progress cannot clear a newer invalidation. Historical recalculation uses latest stored inputs for the date, including historical display FX, while ordinary reads continue using each persisted snapshot's rates. Transaction settlement amounts are not rewritten by FX repair.

Daily snapshot maintenance covers new completed calendar dates, including weekends/month ends, and drains pending repair in bounded batches. Initial historical missing-date catch-up requires an explicit operator `catchupFrom`; routine deployment does not automatically fill the entire old history. Late price/FX arrivals queue earlier dates for reconciliation; weekend dates permit latest available dated input, while weekday formal snapshots require the necessary dated values under the [closure policy](specs/market-data-and-snapshot-recovery.md#formal-snapshot-eligibility). Unavailable valuations retain their missing-data state until new inputs invalidate them.

Portfolio snapshots are durable but repairable daily valuation records generated by scheduled jobs or manual backfills. The app business day uses a `06:00 Asia/Shanghai` cutoff so snapshot dates are stable across viewer time zones and before China/Hong Kong markets open. Scheduled snapshot generation writes the most recently completed business date, so a default `06:30 Asia/Shanghai` run on `2026-06-16` writes snapshot date `2026-06-15`, not `2026-06-16`.

- `portfolio_snapshot_headers` stores one family-level header row per `snapshot_date`; `portfolio_snapshots` derives its totals from account rows.
- `portfolio_account_snapshots` stores one row per account for the same snapshot date.
- Account `market_value_usd` is a signed net value, including cash liabilities. Historical buy settlement and lagged fund prices can make it negative; snapshot rebuilds preserve that value rather than clamping it or rejecting the write.
- `ledger_write_state` stores one monotonic revision for transaction planning. Statement triggers advance it when transactions, accounts, instruments, prices, FX, or snapshots change. The service-only `commit_transaction_write` RPC locks and compares this revision, then atomically writes the parent transaction, linked cash leg, owned price, and all affected snapshots. A stale plan fails without writing; business calculations remain in the API/shared services.
- `investment_accounts.purpose` is exactly one of `investment`, `daily_expense`, or legacy `education`. The API defaults banks to `daily_expense` and other types to `investment`. Bank and brokerage purposes are fixed except for read-only education history; changing investment/daily purpose changes historical report membership without rewriting snapshots. New education funds use the independent reserve tables below. After reserve cutover, education-purpose account/transaction mutation and assignment are blocked by the API and database guards; legacy rows and snapshots are retained for audit.
- Snapshot valuation is canonicalized in USD because market data storage is USD-centered.
- Each snapshot stores `usd_to_nzd_rate` and `usd_to_cny_rate` used at generation time so historical display values remain stable when later FX data changes.
- API reads can display stored USD canonical amounts as `USD`, `NZD`, or `CNY`.
- The data-maintenance `Asset snapshots` tab compares each row's displayed `marketValue` with the previous persisted snapshot's displayed `marketValue` in the selected display currency. It does not use `dailyChange` or `dailyChangePct`, because those fields describe latest-price movement versus previous price inside a single snapshot valuation. Weekend or holiday snapshots are shown if they exist; changes may be zero or may reflect FX, cash, or other input changes.
- Dashboard trend charts can request trend points from the snapshot API. Portfolio value uses every stored snapshot date in the selected range, including long ranges. Every valid dated point supports hover/touch; synthetic color crossings do not create tooltip dates. Principal-event dates resolve against the full snapshot history. Carried assets and principal both use the actual snapshot date, even when a later principal event exists; requested-date transaction activity stays separate. This prevents later deposits/withdrawals from becoming artificial profit/loss.
- The default period-profit chart shows the change in `Net assets - cumulative net investment` since its first available point in the selected range. Missing valuations remain gaps; current valuation is an independent endpoint and no intermediate live values are fabricated. The dashboard defaults to one year and shares the selected range between its profit/assets tabs. Top-level cumulative profit is computed independently by the API from current investment assets minus all manual net principal through the app business date; it does not depend on chart sampling or range.
- Current valuation is a distinct visible endpoint connected to its immediately preceding valid point under the [investment trend contract](specs/investment-overview.md#dashboard-composition-and-trends); it is not an isolated marker-only series. Decorative live midpoints are not generated. Historical queries may carry the latest valid predecessor with explicit requested/actual dates; no predecessor remains unavailable.
- The dashboard [Cumulative net investment](specs/ui-internationalization.md#financial-glossary) line is derived from net scoped transfers and manual principal events: `Opening position`, `Opening balance`, `Deposit`, and `Withdrawal`. Generated buy/sell/dividend cash legs, dividends, interest, fees, tax, and adjustments are excluded. Principal is converted with exact trade-date valuation FX into the selected display currency; missing FX is a data quality issue and makes the principal line and `Lifetime investment profit` unavailable until fixed.
- Historical audit/repair coverage includes existing snapshot dates plus every calendar date from the first transaction through the last completed app business date with NZD and CNY valuation rates available on or before that date, including weekends/month ends. This does not change scheduled cadence. Future prices and incomplete-day snapshots require inspection before repair; `--from` restricts writes, not the earlier inputs needed for calculation. Operator repair may insert missing expected dates and rewrite mismatched derived values.

Snapshot generation uses as-of data:

- Transactions with `trade_date <= snapshot_date`.
- Latest instrument price where `price_date <= snapshot_date`.
- Previous instrument close before that latest price date for latest-price movement.
- Latest valuation FX where `rate_date <= snapshot_date`, plus historical valuation FX needed to derive transaction-date USD cost basis.
- Price selection uses the newest eligible date. Within one date it prefers `manual`, then another exact price, then an estimated price, with provider name and timestamps as deterministic tie-breakers. FX records use deterministic provider ordering.
- Dashboard quote cache rows are never used for snapshot valuation or repair.

For the configured non-listed FundRock source, current valuations and formal snapshots use eligible as-of prices without an effective-date cutoff: automatically priced FundRock targets may use the latest eligible published unit price on/before any snapshot date, including historical weekdays. Jobs, transaction-triggered recalculation, repairs and read-only simulation use the same rule; historical execution authorization is controlled separately from valuation eligibility. The actual valuation winner must be an unadjusted, non-estimated FundRock record. Selected manual prices and disabled automatic targets retain legacy behavior. Carried NAVs retain their actual date in `FUND_NAV_AS_OF` notices with `priceDate` in account/header warnings JSON. These informational notices do not mark monthly reviews unhealthy or populate generic missing-data remediation panels. Missing all eligible NAVs still prevents publication. This exception does not extend Adminis weekday carry, relax other securities/Kernel weekday rules, or prove that acquisition history was recovered. For eligible listed-market closures from 2026-12-20, the existing account warning JSON records `MARKET_CLOSED_AS_OF` with venue, ledger date, actual close date, price kind and calendar version. No price row is fabricated. The [currency series](specs/2026-12-14-currency-allocation-design.md#fx-history-001) is reconstructed in memory with per-account six-decimal USD and ten-decimal saved-rate checks. No currency table is persisted. Removing the cutoff does not request catch-up or rewrite stored snapshots. See [local implementation evidence](releases/2026-11-28-fundrock-nav-date-limit-fix.md) for separate deployment and data-operation boundaries.

Missing latest price or required FX makes affected aggregate market-value fields unavailable (`null`) rather than partial. Missing previous price only makes daily-change fields unavailable. Unavailable cost basis only makes cost and unrealized-gain fields unavailable.

When a valuation-impacting transaction is created, updated, or deleted through the API, existing snapshots with `snapshot_date` on or after the affected trade date are recalculated and upserted. If a transaction update changes trade date, recalculation starts from the earlier old/new trade date.

Standalone API, job, and repair snapshot writes use the service-role-only `upsert_portfolio_snapshot(jsonb,text)` revision guard. Atomic transaction commits use its private replacement helper while holding the ledger lock. Both paths serialize writes for each date, upsert the header, and atomically replace the complete account set, including an empty set. Failure rolls back both. Aggregate input fields remain accepted for compatibility but are not stored. The all-account view derives USD totals and warning multisets; purpose-filtered history aggregates matching account rows through the shared calculation. Closing a security position to zero resets its remaining cost and cost-availability flags, so a reopened position does not inherit missing historical FX from a closed position.

## Monthly Family Review

The monthly family review combines a derived API/UI report with a small persisted workflow record. Derived financial values are not duplicated into monthly report rows. The app stores only one `monthly_reviews` row per non-future `YYYY-MM` month for family notes and review completion metadata.

The report reuses stored portfolio snapshots for month-start and month-end values, manual principal transactions and net scoped transfers for net invested cash, manual cash adjustments for month-end reconciliation, and dividend transactions as API-compatible income data. The web monthly review intentionally does not render a separate dividend section; dividend generated cash affects snapshots and cash balances and therefore remains part of the residual valuation movement. Buy/sell generated cash legs are shown only as linked settlement context under their parent trade activity; dividend generated cash legs are not returned as linked rows in the monthly summary DTO.

Monthly bridges require a snapshot exactly on the day before the month and on the closing date. Completed months close at calendar month-end; the current month closes at the last completed app business date, with transactions limited to that same date. An older valid boundary snapshot retains its actual date, saved FX, and asset values with a `SNAPSHOT_DATE_MISMATCH` warning; it is not treated as initialization. Incomplete boundaries withhold full-month profit, reconciled attribution, and contribution percentages while requested-period activity remains visible. Exact repaired boundaries restore those calculations. Formal snapshot eligibility follows the [weekday/weekend recovery contract](specs/market-data-and-snapshot-recovery.md): sources requiring exact-date weekday inputs remain pending when publication is late; eligible FundRock NAVs use the scoped as-of exception while retaining their actual NAV date.

For correctly dated snapshots, each account uses its own valuation availability. An unavailable portfolio total caused by one account does not hide other accounts' known values or gains; portfolio-dependent contribution percentages remain unavailable.

For the initialization month, when no earlier portfolio snapshot exists, manual `opening_balance` transactions and market-valued `opening_position` transactions are treated as a synthetic month-start baseline at both portfolio and account level. Opening balances use their cash amount. Opening positions use quantity, the latest available instrument price on or before the opening date, and valuation FX; `gross_amount` remains carrying cost and is not used as market value. Opening rows are not counted again as in-month net principal flow for the bridge or its `Principal flow details`, so `Asset change` and `Valuation movement` remain meaningful without double-counting opening assets. If a security opening lacks price or FX data, the synthetic baseline is unavailable and the report surfaces a data-quality warning.

Account changes compare account snapshot rows from the selected start and end snapshots, then subtract account-level principal flow and cash adjustments to derive account valuation movement. Contribution percentage divides account valuation movement by the sum of absolute account-level valuation movements, so in-month principal changes do not inflate contribution shares. A missing account row on one side is displayed as zero so accounts opened or closed during the month remain explainable. Rows with unavailable snapshot values or missing account-level FX remain unavailable and surface data-quality warnings rather than partial values.

`monthly_reviews` stores `month`, `family_notes`, `review_status`, completion metadata, and audit timestamps/user ids. `review_status` is either `in_progress` or `complete`; completed rows must have `completed_at` and `completed_by_user_id`, while reopened rows clear both fields. Data quality remains computed from the monthly summary warnings and snapshot warnings, so a completed review can still show that current data needs attention after later data changes.

Print/export for monthly review is browser-native and does not persist generated report files.

## Seeded Instruments

Initial seed data under `supabase/seed/001_seed_instruments.sql` populates the shared instrument master list only. It includes metadata such as short display name, market region, exchange, currency, asset type, price-source configuration, source URL, and source verification timestamp.

The seed is idempotent using the stable identity `market_region + exchange + symbol`.

Seeded instruments:

- AMD
- QQQM
- VOO
- VGT
- SMH (US)
- SMH.L
- CNDX.L
- 01810.HK
- 00700.HK
- 161128
- 159501
- 513500
- FS_NASDAQ_100
- FS_TOTAL_WORLD
- FS_US_500
- KERNEL_SP500_UNHEDGED

The three seeded Foundation Series PIE instruments are configured for the FundRock unit price job through `price_source = 'custom'`, enabled price updates, and stable `price_source_symbol` values. `KERNEL_SP500_UNHEDGED` is seeded with `price_source = 'kernel_estimate'`, `USF.NZ`/`NZX` proxy metadata, and automatic updates disabled. Seed data does not include anchors, transactions, current prices, FX rates, or portfolio snapshots. Holdings are calculated from transactions rather than seeded or persisted separately; dashboard values require separately stored price and FX records.

## Financial Values

PostgreSQL `numeric` is used for persisted money, quantity, price, FX rate, tax, and percentage values. Float/double types are not used for authoritative financial values. Use decimal libraries, database numeric calculations, or documented integer minor units for important authoritative calculations; avoid careless TypeScript floating-point arithmetic.

## Integrity

The schema uses UUID primary keys, `created_at`, `updated_at`, check constraints for enum-like values, useful indexes, and natural uniqueness:

- instruments: unique by `market_region, exchange, symbol`
- instrument prices: unique by `instrument_id, provider, price_date`
- exchange rates: unique by `from_currency, to_currency, rate_type, provider, rate_date`
- Kernel NTA retries: new actual roots are unique by target/date/value/source/observed precision independently of NTA; legacy actual payloads retain their original uniqueness; derived revisions are unique by source anchor, mapping version and announcement. Actual same-date corrections remain append-only.
- valuation exchange rates: constrained to `to_currency = 'USD'`
- portfolio snapshots: unique by `snapshot_date`
- portfolio account snapshots: unique by `snapshot_date, account_id`
- monthly reviews: unique by `month`
- adjustments: `adjustment_direction` is required only for adjustment transactions
- opening entries: `opening_position` and `opening_balance` are stored in transaction history, not in a separate starting-holdings table

Tax-specific tables are intentionally deferred until tax-assist requirements are clearer.

## RLS

RLS is enabled as a defensive layer.

- Active `viewer` or `admin` users can read shared business tables.
- Application admins mutate through Lambda. Direct privileges vary: legacy core-table policies are not a universal grant; spending/education revoke authenticated writes and use service-only mutation RPCs.
- Error-tracking tables deny anon/authenticated access; Lambda authorizes those reads and writes as admin.
- Lambda API remains the primary business authorization layer.
- Frontend must not write business tables directly.

## Spending imports

See [daily income/spending specification](specs/spending.md). The empty-table redesign migration is `20260926090000_redesign_spending_imports.sql`; the original deployed migration remains unchanged.

`spending_accounts` stores supported bank format, account currency and optional identity suffix. `account_statements` stores import/document batches, exact-version CSV/PDF references, encoding/parser version, server preview/token, commit decisions and audit counts. `statement_rows` stores account, nullable batch/record number, calendar transaction date, signed numeric(20,6) amount, classification, tag/notes, immutable source metadata/fingerprint and edited status.

Income/refund amounts are positive; spending is negative. Excluded/review rows do not enter income/spending totals. SQL aggregates exact decimal-string results over all filtered rows, independently by currency. There is no statement month, is_spending switch, original amount/currency, balance or reconciliation field.

A partial unique index prevents the same account/source hash from being committed twice. Account locks serialize import commits, undo and row edits. Preview tokens and duplicate-count rechecks prevent stale/concurrent imports; imported source identities remain immutable. Undo preserves source/audit metadata. Manual rows have null statement_id and row_number. Account format/currency/identity is locked by transaction rows or committed/undone/document batches. Pending-only corrections invalidate previews; see [spending](specs/spending.md#scope-and-model).

Backup version 4 includes the new shapes and exports row amounts as strings. Older backups with empty spending tables restore without conversion; nonempty legacy spending tables are rejected. Source bytes remain in separately retained S3 versions. Viewer/admin access and API-only writes remain enforced.
### Spending suffix/cancellation additions (2026-10-01)

The additive migration adds nullable four-digit statement_rows.account_number_last4 and counterparty_account_last4, indexed with account_id and immutable after import. Account statements add nullable total_count and cancelled_at, and the cancelled status. Total count includes valid and invalid parsed transaction records; it is independent of surviving rows after edits/deletion/undo. Known account-number metadata is suffix-only, while source-file objects retain original bytes. Existing pending approvals are invalidated; completed import linkage and fingerprints are preserved.

statement_rows.counterparty_name is nullable source text (up to 1000 characters), populated from CCB debit 对方户名 and immutable after import. Historical known names are backfilled from metadata; descriptions are not retroactively changed.

## Investment Overview Performance

Dashboard and investment holdings share one current portfolio valuation service. The authoritative performance DTO contains netInvestment, investmentProfit, profitPercentageOfAssets, inceptionDate, and principal warnings. All amounts use Decimal and decimal strings. Cumulative profit includes closed losses and gains and recorded income/costs through portfolio balances; live price movement is not added a second time. Matching internal deposits and withdrawals cancel in family net principal. Reporting-currency FX effects are included. Records before an imported opening position/balance cannot be reconstructed.

The ratio is cumulative profit divided by current investment assets, including pooled cash; it is unavailable when assets are missing or non-positive. It is an asset composition indicator, not an investment return rate. Holdings headline performance covers all investment accounts regardless of table filters; the current-position table retains unrealized P&L and excludes closed positions.

Distribution amounts retain missing/negative rows. Pie charts and percentages are hidden when totals are missing/non-positive or any allocation is missing/negative; known amounts are never renormalized into a misleading complete portfolio. Account allocations contain securities only plus one pooled-cash row.

## API Error Tracking

Migration `202610120001_api_error_tracking.sql` adds operational tables `api_error_groups` and `api_error_events`. Groups retain redacted summaries, unique fingerprints, observed first/last UTC instants and counts, status, recurrence, resolution time, notes and the latest human editor/time. Event rows retain only source identifiers, UTC occurrence time, request ID and a legacy flag; the `(log_group, log_stream, event_id)` primary key prevents duplicate observations. Full logs remain in CloudWatch.

`observe_api_errors(jsonb)` serializes overlapping group updates and increments counts only after inserting a new event. `update_api_error_status` changes state and actor metadata under a row lock. Both functions use invoker security and are callable only by `service_role`; RLS is enabled and anon/authenticated clients have no access. Lambda authorizes all access as admin. Saved summaries and metadata have no 30-day deletion policy and are intentionally outside the financial-ledger backup table list; Supabase database backup/recovery governs these operational records.

## Account Performance and Price Reads (2026-10-12)

Account headline investment profit uses dashboard principal semantics scoped to the account and valuation business date. Missing historical principal FX makes profit unavailable independently of available asset values. Position unrealized calculations are unchanged. Current holdings include cash, so account detail has no duplicate cash table.

`latest_price_candidates(jsonb)` batches the former per-instrument top-20 price candidates. Existing provider preference and two-distinct-price-date selection remain in shared code. The migration adds a read function only; persisted financial amounts and historical snapshots are unchanged.

Backup consistency does not imply uniformly exact numeric encoding or verified recovery. Current format limitations and operator acceptance are maintained in [backup and restore](operations/backup-restore.md#exact-numeric-values).

## Application identities

The app_users table owns stable UUIDs and normalized unique login emails. Profiles, user_roles and all audit identity foreign keys reference app_users. user_roles.access_revision supports conditional access changes. DynamoDB stores credentials, opaque sessions and rate limits independently; no financial ledger data is stored there. Final cutover revokes direct private-table/view/RPC access from public, anon and authenticated while preserving trusted service_role access. See [Auth](auth.md).

## Instrument activity

Instrument `active` is independent of `priceUpdateEnabled` and defaults to true for existing rows and omitted create input. Updates preserve activity when omitted. Inactive instruments remain in historical reads, holdings, snapshots, and management. New transactions and reassignment cannot select them; an existing transaction may retain its original inactive instrument. Disabled cash settlement instruments reject new settlement work. Automatic quote requests, scheduled price ingestion, and derived estimates exclude inactive targets. Fresh cached quotes may be read until normal expiry, then existing stored-price fallback applies. Re-enabling restores eligibility without changing price configuration.

Migration `20261101100000_instrument_active.sql` was applied and verified on TEST on 2026-11-01; other environments require separate application before deploying readers that select this column. Backups use version 11, preserve explicit activity, and normalize older supported backups without activity to true after validating their original checksums.

An explicitly requested historical `catchupFrom` is persisted in the repair watermark before readiness checks or work selection. Subsequent ordinary invocations resume it across batch limits, process failures, and upstream deferral without requiring the operator to repeat the date. The maintenance deadline starts before job/readiness work, and publication checks the remaining budget.

## Acquisition and snapshot availability additions

See [the recovery contract](specs/market-data-and-snapshot-recovery.md). `price_acquisition_state` stores recoverable source/instrument/date requests, ownership leases, cooldowns and intervention state; `price_acquisition_attempts` records attempts; `instrument_price_revisions` retains source correction provenance. `dashboard_instrument_quotes.quote_at` retains the source occurrence instant separately from acquisition. `portfolio_snapshot_headers.is_available` excludes invalidated values from usable history while retaining audit rows. `snapshot_pending_dates` records missing dated inputs and fair retry selection. Private snapshot replacement handles pending/ready publication in the transaction/revision guard; quote publication verifies lease ownership in the same transaction. Backup format 13 includes durable recovery state and resets ephemeral leases on restore. The two new migrations were subsequently applied and verified on TEST under explicit rollout authorization; see [rollout evidence](releases/2026-11-04-market-data-recovery-test.md).

Independent actual-anchor schema `20261104110000_kernel_pending_actual_anchors.sql`, the two actual roots and a real-export format-14 file/restore preflight and compatible application delivery are verified on TEST. See [rollout evidence](releases/2026-11-04-kernel-independent-anchors-test.md). See [implementation plan](plans/2026-11-04-kernel-pending-anchors.md).

## Investment classification

Migration 20261106120000_investment_groups.sql adds investment_groups (UUID/name/canonical name_key and actor/time audit), investment_group_members (instrument_id primary key, group_id index/FKs) and resource_revisions (scope_key primary key, nonnegative bigint revision). Only investment_groups is initialized as a purpose at revision zero, without resetting it on conflict. Groups and membership are classification only, with RLS and server-only access. A single SQL read snapshot supplies configuration. The active-admin write RPC locks, compares, mutates and increments once in one transaction. Missing revision fails closed; deleting a group cascades only membership. Cash membership and conversion of classified instruments to cash are rejected. Deleting an otherwise deletable classified instrument invalidates classification revision.

Lock order is financial coordination row (share lock only for group writes), investment_groups purpose row, then instrument rows. Existing financial statement locks precede instrument mutation locks. Classification writes do not increment financial revision or touch snapshot/repair/market data. Canonical trimming is defined in SQL with the ECMAScript trim character set; the name trigger derives the lowercase key, ignoring caller keys. Only classification-purpose coordination is added; migration of existing revision mechanisms is deferred to the design TODO. Backup format 16 preserves all three tables and exact revisions; see [restore procedure](operations/backup-restore.md#investment-groups-format-16). The [TEST schema-first application](releases/2026-11-06-investment-groups-test-schema.md) was separately authorized and verified; registration and compatible automatic application delivery subsequently passed under [issue #134 delivery evidence](releases/2026-11-06-investment-groups-test-delivery.md).
