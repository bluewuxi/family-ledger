# Education Reserve and Shared Cashflow Specification

**Status:** Maintained product specification. Historical delivery and acceptance evidence lives in [TEST release history](../releases/test-release-history.md#education-reserve-and-shared-cashflow-release-2026-10-04); the [implementation plan](../plans/education-reserve-unification-plan.md) records the original cutover and is not a current release procedure.

## Objective

Define the business rules, UI boundaries, calculation semantics and repeatable acceptance criteria for the family's multi-currency education reserve and its shared cashflow view alongside daily spending.

## Scope and exclusions

- **In scope:** Manual multi-currency education reserve tracking (opening balance, contribution, expense, refund, withdrawal, currency exchange), shared Family cashflow navigation and scoped querying across daily and education activity, and single-resource account visibility.
- **Excluded:** Bank statement imports for education records, automatic recurring postings, converted total display and historical converted spending (deferred), and automatic cross-domain transfer linking or reconciliation (deferred).

## Cross-layer contracts

- [Auth — Account scope](../auth.md#account-scope)
- [API — Account visibility and education reserve contracts](../api.md#account-visibility-and-management)
- [Data model — Education reserve](../data-model.md#education-reserve)
- [Local testing — Validation](../local-testing.md#validation)
- [Roadmap — Account visibility status](../roadmap.md#account-visibility-deployed-to-test)

## Account visibility

The single education reserve is one grantable resource across currencies. Unauthorized reserve reads return not found; legacy education history follows the same authorization boundary. Combined cashflow SQL applies spending-account grants and education access before aggregation and pagination, keeping domain totals separate.

## Product rules

- Education reserve is one logical, multi-currency family fund. It can represent several dedicated bank accounts without storing their names, identities, or individual balances.
- Dedicated education funds and their activity are excluded from daily spending and investment assets, returns, holdings, and reports. Each amount has one domain owner.
- Education records are manual. Bank imports and automatic recurring postings are out of scope. A copy action can simplify recording monthly living allowances after payment.
- The education screen answers: how much remains, how much has been spent, and what it was spent on.
- Shared queries may select daily activity, education activity, or both. Selecting both keeps domain summaries separate and never adds education to investment totals.

## UI

Use one [Family cashflow](ui-internationalization.md#ui-glossary) navigation entry with three tabs for daily transactions, education activity, and shared querying. Reuse filters, record tables, amount formatting, drawers, pagination, and empty/loading states.

- Education: show `Remaining education reserve` and `Lifetime net education spending` by currency, followed by records. Support manual opening balance, contribution, expense, refund, withdrawal, and currency exchange.
- Expense categories: tuition, accommodation, living allowance, and other. Living allowances count as used education funds when transferred to the student; do not also count the student's downstream purchases.
- Daily: retain existing CSV/PDF import, classification, tags, and charts.
- Shared record/report view: the Cashflow report tab within Family cashflow provides Cashflow scope buttons for All, Daily, and Education. Keep this distinct from transaction classification and expense category. Preserve each tab's filters in the URL and apply them to pagination and every summary/chart.
- Current balance and lifetime education spending remain clearly labeled. Date filters affect records and a separately labeled period spending summary, not the meaning of current balance.
- Mobile controls stack with 44px minimum tap targets. Tables remain horizontally scrollable.

Do not force both domains into an identical input form: education has a fund and currency, while daily imports have bank-source metadata.

## Calculation and reporting semantics

Compute authoritative results with exact decimal arithmetic in API/shared code:

`balance[currency] = opening + contributions + refunds - expenses - withdrawals - exchange out + exchange in`

`net education spending[currency] = expenses - refunds`

Show gross expenses and refunds in detail so the net figure remains explainable. Opening balances and contributions are not income; withdrawals and exchanges are not education spending.

Native-currency totals are primary. Converted balance display remains deferred. Any future authorized implementation must use existing FX data with its date and a reference-value label. Missing FX produces an unavailable converted total, never a partial total. Historical spending stays grouped by currency; historical converted spending is deferred.

Validate refund references against the same fund, currency, and category, and reject linked refunds exceeding the referenced expense. Standalone refunds are allowed for pre-cutover expenses and must be visibly identifiable; explain any resulting negative period net spending. Lock concurrent mutations before validating these constraints. Permit negative balances with a clear warning so delayed contribution entry does not prevent recording actual payments.

Cross-domain transfers are not consumption or investment loss. The current implementation records the education leg manually and uses the existing source-domain transfer/exclusion semantics for the source leg. It does not automatically create a matching source entry. Explicitly instruct the user to record the source leg when that source is tracked, and verify the appropriate source semantics: an investment withdrawal reduces assets and net principal together, without creating investment loss; an imported daily-bank transfer is excluded from consumption. Record the education contribution once. Cross-domain transfer linking and reconciliation are deferred.

For a combined activity view, normalize DTOs with `domain`, `sourceId`, date, currency, amount, record kind, category, and notes. Use `(domain, sourceId)` as identity. Aggregate and paginate on the server with stable ordering. Keep separate domain totals; do not concatenate independently paginated results in the frontend. Do not mix daily ledger deposit/withdrawal rows with imported spending rows into one consumption total.

<a id="acceptance-and-validation"></a>

## Acceptance Criteria

### Business Acceptance Criteria

- **Discriminating example (native balance and net spending):** Opening CNY 100,000, spending CNY 20,000, and refunding CNY 1,000 yields CNY 81,000 remaining and CNY 19,000 net used.
- **Multi-currency isolation and exchanges:** Independent HKD contributions do not change CNY totals. Currency exchanges change both currency balances atomically and leave lifetime net education spending unchanged.
- **Deferred FX conversion boundary:** Converted balance display and historical converted spending remain deferred. Any future authorized conversion uses existing FX data with its date and a reference-value label; missing FX yields an unavailable converted total, never a partial converted total.
- **Domain separation:** Contribution and withdrawal rows never inflate daily income/consumption or investment gain/loss. Education expenses never appear in default daily reports.
- **Scoped filtering and reporting:** Purpose, date, currency, and category filters produce consistent rows, counts, charts, and period summaries; current balance and lifetime totals retain their explicit meanings.
- **Failure and concurrency boundaries:** Viewer mutation attempts fail at the API. Concurrent stale edits fail without partial updates. Linked refunds exceeding the referenced expense or mismatched on fund/currency/category are rejected, and refund constraints remain valid under concurrent edits/deletes.
- **Daily regression preservation:** Existing CSV imports, duplicate detection, undo, attachments, and daily classifications remain functional.

### Applicable Global Acceptance Criteria

- Follow [Validation](../../AGENTS.md#validation), [Review](../project-workflow.md#review), [Verification entry point](../local-testing.md#verification-entry-point) (focused education, spending, purpose-read-path, backup and time-policy checks plus `corepack pnpm typecheck` and `corepack pnpm build`), [Authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance) (real-user login and all five required viewports) and [Completion reporting](../operations/project-workflow-procedures.md#completion-reporting).
- **Verification limits:** Synthetic fixtures and disposable-database checks do not establish deployed state or authenticated responsive layout acceptance.

## UI glossary

See the [shared UI glossary](ui-internationalization.md#ui-glossary) for navigation and actions.

| English | Simplified Chinese |
| --- | --- |
| Remaining education reserve | 剩余教育储备 |
| Lifetime net education spending | 累计教育支出 |
| Tuition | 学费 |
| Accommodation | 住宿费 |
| Living allowance | 生活费 |
| Other | 其他 |
| Cashflow scope | 收支范围 |
| All | 全部 |
| Daily | 日常 |
| Education | 教育 |
