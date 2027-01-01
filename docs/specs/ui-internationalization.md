# UI Internationalization Foundation

**Status:** Maintained product specification. Bundled Chinese/English support is available in ordinary builds. Phases 1–5 are locally implemented; their dated evidence retains its original acceptance limits and Phase 5 waiver. The [language-menu refinement evidence](../releases/2026-11-27-language-menu-and-bilingual-ux.md) records the current menu, validation, plural and title changes; new authenticated menu/shared-shell acceptance is complete at both languages/themes and all five measured viewports, with isolated scenario limits recorded separately.

## Objective

Define the maintained bilingual (`zh-CN` / `en`) resource structure, formatting helpers, language-menu behavior, deterministic error localization and shared UI/financial glossaries across Family Ledger.

## Scope and exclusions

- **In scope:** Bundled `zh-CN` (default) and `en` (`en-NZ` display locale) resources, browser-local `family-ledger.uiLanguage` persistence, explicit locale formatting helpers, shared language-menu placement and accessibility, reactive route titles, reason-only error localization, and the canonical UI and financial glossaries.
- **Excluded:** Automatic OS/browser language detection, cross-tab or cross-device language synchronization, translation of original brand artwork or user-entered/provider source text, and changes to [Shanghai 06:00 time policy](../time-policy.md), financial calculations or server permissions.

## Cross-layer contracts

- [Frontend guidelines](../frontend-guidelines.md)
- [Time policy](../time-policy.md)
- [API — Response contract](../api.md#response-contract)
- [Investment overview](investment-overview.md) and [Data model — Financial values](../data-model.md#financial-values)
- [Local testing — Authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance)
- [Dated design rationale](2026-11-07-ui-internationalization-design.md)

## Language and resources

Support `zh-CN` (default) and `en`, mapping display locales to `zh-CN` and `en-NZ`. No system detection. Persist validated choices under `family-ledger.uiLanguage` in browser-local storage, independently of login/logout or server preferences. Storage getter/read failures use Chinese; write failures retain the in-memory choice. No cross-tab synchronization.

Ordinary builds support the browser-local language choice. Development diagnostics and synthetic fixture entries require Vite DEV and an exact loopback hostname of `localhost`, `127.0.0.1`, or `[::1]`.

Bundle nested string resources in namespaces `common`, `format`, `preview`, `auth`, `navigation`, `errors`, `investmentGroups`, `investment`, `dashboard`, `holdings`, `monthlyReview`, `accounts`, `instruments`, `transactions`; use typed semantic camelCase keys, complete sentences, safe text interpolation and Chinese fallback. Raw-resource verification, independent of fallback, checks shape, symmetric semantic keys, non-empty strings, parameter sets and cardinal plural categories from `Intl.PluralRules`. Plural families require locale-specific suffixes; optional `_zero` has matching parameters. Context/ordinal variants are unsupported. Only plain `{{identifier}}` interpolation is supported in Phase 1 resources; formatted, unescaped, dotted-path and malformed tokens fail validation instead of being ignored.

`common.productName` is `金财屋` / `Family Ledger`. Use language names in their own language, without flags. See the [UI glossary](#ui-glossary) for labels and format strings.

See the [financial glossary](#financial-glossary) for metric identities and definitions.

## Formatting and callers

All public number helpers accept trailing `locale: DisplayLocale = "zh-CN"`. Preserve existing precision (price four, amount three, whole zero, percent one), signs, grouping, missing `--`, invalid text and observed negative zero. Percent inputs are percentage points; callers retain the suffix. Exact spending formatting remains its separate decimal-string algorithm and em-dash fallback.

`formatLocalDateTime(value, fallback = "-", timeZone?, language = "zh-CN")`, `formatLocalDateTimeNote(value, fallback, language = "zh-CN")`, `formatAppBusinessDayCountdown(now = new Date(), language = "zh-CN")`, and `formatHoursMinutes(totalMinutes, language = "zh-CN")` use explicit language. `formatCalendarDate(value, fallback = "-", language = "zh-CN")` retains valid ISO Chinese dates; English uses `DD Mon YYYY`; invalid text is preserved and null uses fallback. Never interpret a date-only value as a viewer-zone instant.

Pure helpers never read mutable global language. Migrated React callers subscribe with `useUiLanguage`, pass explicit locale/language and include it in memo dependencies. Keep currency codes explicit, parsing/sorting independent, and ratio versus percentage-point semantics intact. Chart axes retain the existing K/M thresholds, and whole-money chart tooltips retain Math.round semantics. Language does not change [Shanghai 06:00 or viewer timezone](../time-policy.md), calculations, permissions or server preferences.

## Coverage ledger

| Scope | Coverage |
| --- | --- |
| New `src/i18n` resources/provider/preview; moved time sentences; explicit formatting | Phase 1 only; raw resources and fixtures cover foundation, not untranslated pages |
| Login/recovery, shell, shared errors and complete business pilot | Phase 2, migrated as described below |
| Investment workflows and charts | Phase 3, migrated as described below |
| Other workflows | Phase 4, migrated as described below |
| Integrated acceptance and public switch | Phase 5 local candidate. See [release evidence](../releases/2026-11-13-ui-internationalization-phase-5.md). |
| Original artwork in `apps/web/public` | Preserve original brand lettering; not translated artwork |
| User/source content in existing workflows | Preserve entered names, notes, instrument/provider identifiers and quotations; surrounding application text migrates with its workflow |

Review changed preview/provider JSX, accessible labels and moved time sentences for application-owned hardcoded text. Explicit self-language labels are intentional. Do not apply a blanket CJK ban or exempt all Chinese strings. Startup failure copy and page-specific titles remain Phase 2. Storage-denied adapter fixtures do not certify existing auth/theme storage behavior.

## Phase 2 migrated coverage

Local preview includes login, administrator-contact recovery and its reset-route alias, self-service/forced password change, session/startup failure, shell navigation/branding/footer, route document titles, shared loading/empty/pagination/back-link/currency/drawer copy, and the investment-group maintenance pilot. Phase 3 migrated investment workflows. Phase 4 migrated Settings administration, password reset and extra-password controls.

Error state stores typed semantic descriptors. Mapping uses client codes/statuses and additive shared parser reasons, never arbitrary error messages. Unknown group mutation outcomes instruct users to reload and check before retrying; no write is replayed. Shared parser messages, accepted inputs, HTTP contracts and original-revision writes are unchanged. Group 400 responses retain combined name/member guidance. Existing errors retranslate during render without requests.

Navigation uses stable English group IDs and typed label keys. The singleton owns html.lang and application-name metadata; the router owns route-specific document titles, with specific create/detail routes preceding parent routes and product-only fallback for unknown paths. Bootstrap failure owns its title outside the router.

Pilot delete/conflict-reload confirmations use a native modal dialog with reactive text, initial Cancel focus and return focus. The underlying drawer is inert, and its capture/focus handlers ignore the topmost confirmation. Dirty departure still uses native window.confirm translated at invocation; it blocks interaction, so live switching is not claimed. Browser-controlled beforeunload text remains an explicit exception.

Language changes preserve stable routes/queries, component keys, original revisions, drafts, selection, pending actions and open currency menus. Ordinary overlays have no local language entry; their text and errors remain globally reactive without weakening focus containment. Caller-supplied shared-control labels and source names remain owned by their workflows.

See [investment group labels](#investment-group-labels) for resource ownership.

## Phase 3 investment coverage

| Surface | Presentation and exceptions |
| --- | --- |
| Dashboard and account charts | Valuation status, ranges, carried dates, tooltips, gain and principal curves, recent trades, pooled cash and group distribution. Row codes identify pooled and ungrouped rows. |
| Holdings overview and detail | Filters, totals, price provenance, negative positions, missing cost, missing current or prior price and missing valuation FX. Provider and instrument names retain their source text. |
| Monthly review | Asset bridge, account contribution, transactions, cash adjustments and notes. Warnings cover carried boundaries, missing opening or closing snapshots, unavailable opening or closing values, missing opening prices and missing principal, adjustment or dividend FX. |
| Accounts and instruments | Directory, opening steps, account detail, trading password actions, security configuration and group entry. Account warnings retain instrument, currency, date and snapshot origin where supplied. Original opening-entry notes are ledger data. |
| Transactions | Filters, balances, exact input fields, generated cash legs, drawers and uncertain write guidance. Switching language preserves the original create payload and operation key. |

Market value uses available valuation inputs. Carrying cost comes from position history, and unrealized gain or loss compares current market value with carrying cost. Closed-position outcomes contribute to lifetime investment profit. Principal flows and valuation movement are separate parts of the monthly bridge. Cash settlement legs and estimated prices retain their existing financial meanings. See the [investment formulas](investment-overview.md) and [financial values contract](../data-model.md#financial-values).

Investment errors use optional allowlisted facts from the [API response contract](../api.md#response-contract). Unknown outcomes ask the user to check the ledger. Native confirmations use the language at invocation. Date and month inputs retain browser formatting and ISO values. Artwork, provider names, user notes and other stored labels retain their source text.

## Phase 4 remaining workflow coverage

Family cashflow, spending and statement imports, education reserves, Settings, user access, maintenance and About use the same bundled language resources. Gross spending is the total of spending charges before refunds. Net spending subtracts refunds and cashback. A null tag identifies the untagged bucket. Non-null tags and source descriptions retain their original text. Education labels distinguish remaining reserve, lifetime net education spending and the filtered period total. Maintenance distinguishes provider calendar dates from viewer-local run times and a delayed backup from a failed backup.

Import previews expose optional structured diagnostics. Legacy previews keep their record numbers, warning counts and blocking errors, with localized recovery guidance. An uncertain confirmation retains its original token and choices for explicit retry. Access forms keep their original policy revision. Existing messages retranslate without replaying requests. The app preserves browser-owned prompt text, original branding and diagnostic source text.

## Language menu and display consistency

One shared lightweight menu owns display-language selection. Expanded desktop navigation places it in bottom utilities above Logout; collapsed navigation uses one icon trigger with a translated accessible name and tooltip. At the existing 820px mobile breakpoint, only the header entry is mounted. Opening mobile navigation closes/disables the header menu without returning focus into the inert header. Navigation retains its own initial/return focus.

Login, recovery/reset alias, standalone password change and terminal startup/session errors place the same menu in a normal-flow top-right panel header. Ordinary drawers, confirmations and Settings recovery have no entry or reserved space. Account creation and imports use the shell entry. Loading states need no extra entry. Fixture-only controls are labeled separately and do not establish production placement.

The manual popover contains exactly native-name choices with language markup, menu-radio checked state and no backdrop. It opens at the active choice, supports arrows/Home/End, Enter/Space, Escape with trigger focus return, ordinary Tab exit and outside dismissal. Positioning is clamped to the viewport; resizing/scrolling closes it. Browsers without popover methods use a native select. Same-language selection closes without changing preference. A failed serialized request reports failure to its caller while leaving the queue usable for a later attempt. Switching remains immediate and independent of Settings Save.

English count-sensitive warnings, group members, pagination and import confirmation use cardinal one/other families; Chinese uses other. Pagination supplies its existing numeric total as count. Independent import counters use complete sentences with count-neutral labels. Counts, selected row IDs, tokens and operations are unchanged. The typed dashboard count adapter requires numeric count and member names where applicable.

Router titles derive from explicit display language and current session state. Guest login/recovery routes keep their titles using the router’s case-insensitive/trailing-slash matching semantics; otherwise a forced-password session takes precedence over any protected path, including unknown paths. Ordinary unknown routes retain product-only titles. Bootstrap failure retains independent title ownership outside AuthProvider.

Deterministic cashflow validation uses the reason-only [API contract](../api.md#response-contract) and context-specific semantic errors. Amount format/sign, date/range, currency, classification, account format/suffix and education type/category/positive amount/exchange currency identify corrective action. Reasons for fields absent from the active form are ignored; malformed legacy month filters and category filters retain safe filter guidance. Generic row failures do not imply an account identity lock; ambiguous account failures only mention possible restrictions. Legacy/unknown/unrelated details retain localized fallback and unknown-outcome guidance. No arbitrary server text is rendered.

## Acceptance Criteria

### Business Acceptance Criteria

- **Language persistence and fallback:** Default language is `zh-CN`; English maps to display locale `en-NZ`. Choices persist under `family-ledger.uiLanguage` independently of auth/server preferences; storage read failures fall back to Chinese and write failures retain the in-memory selection.
- **Resource and interpolation integrity:** Raw-resource verification (independent of fallback) enforces symmetric semantic keys across `zh-CN` and `en`, non-empty strings, matching parameter sets, valid `Intl.PluralRules` cardinal suffixes (`one`/`other` for English, `other` for Chinese) and plain `{{identifier}}` interpolation only (malformed or dotted tokens fail validation).
- **Formatting and business-rule invariance:** `formatCalendarDate` renders valid ISO dates in Chinese and `DD Mon YYYY` in English without interpreting date-only values in viewer timezones; number/currency/percent helpers preserve precision, signs, `--` missing markers and explicit currency codes without altering Shanghai 06:00 cutoffs, calculations or permissions.
- **Language menu and reactive switching:** Desktop navigation mounts the shared menu above Logout (icon trigger when collapsed); at 820px and below only the header entry mounts and closes when mobile navigation opens. Switching updates visible copy, route titles and existing semantic errors immediately without replaying requests or losing drafts, revisions, selection or open filters.
- **Deterministic error localization:** Error states map typed client/API reason codes without rendering arbitrary server error strings; unknown write outcomes instruct the user to check the ledger without automatic retry.
- **Known acceptance limits (explicit gap):** Full end-to-end authenticated bilingual walkthroughs for all legacy Phase 1–5 workflows retain their dated release limits and Phase 5 waiver; do not claim unperformed workflow checks as passed.

### Applicable Global Acceptance Criteria

- Follow [Validation](../../AGENTS.md#validation), [Review](../project-workflow.md#review), [Verification entry point](../local-testing.md#verification-entry-point) (i18n raw-resource, formatting, error and state fixtures plus `corepack pnpm lint`, `corepack pnpm typecheck` and `corepack pnpm build`), [Authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance) (both languages, both themes, real-user login and all five required viewports for meaningful UI changes) and [Completion reporting](../operations/project-workflow-procedures.md#completion-reporting).
- **Verification limits:** Storage-denied adapter fixtures and isolated `/fixtures/i18n-*.html` pages do not substitute for authenticated browser acceptance or certify unrelated auth/theme storage behavior.

## UI glossary

| English | Simplified Chinese |
| --- | --- |
| Overview | 概览 |
| Wealth journey | 财富足迹 |
| Monthly review | 月度回顾 |
| Investment | 投资 |
| Holdings | 持仓总览 |
| Transactions | 交易记录 |
| Investment instruments | 投资标的 |
| Family | 家庭 |
| Family cashflow | 家庭收支 |
| Daily transactions | 日常交易 |
| Education activity | 教育收支 |
| Cashflow report | 收支查询 |
| Accounts | 账户管理 |
| Data maintenance | 数据维护 |
| Settings | 设置 |
| About | 关于 |
| Log in | 登录 |
| Forgot password? | 忘记密码？ |
| Change login password | 修改登录密码 |
| Refresh users | 刷新用户 |
| Filtered results | 筛选结果 |
| Search | 查询 |
| Reset | 重置 |
| Next | 下一步 |
| Confirm creation | 确认创建 |
| Securities accounts and cash | 证券账户与现金 |
| Security distribution | 证券分布 |
| Group distribution | 分组分布 |
| Currency allocation | 货币分布 |
| Manage groups | 管理分组 |
| Securities | 证券列表 |
| Asset trend | 资产趋势 |
| Asset snapshots | 资产快照 |

### Investment group labels

| Chinese | English | Resource owner |
| --- | --- | --- |
| 分组管理 | Group management | investmentGroups.groups |
| 配置成员数 | Configured members | investmentGroups.count (configured directory count, admin only) |
| 成员证券 | Member securities | investmentGroups.members |
| 未分组 | Ungrouped | investmentGroups.ungrouped |
| 重新加载并检查 | Reload and review | investmentGroups.reload |

### Language and format strings

| Language | Menu label |
| --- | --- |
| English | English |
| Chinese | 中文 |

Display each language name in its own language, without flags.

| Key | Parameters | Chinese | English |
| --- | --- | --- | --- |
| `format.localTimeNote` | value | `{{value}}（本地时间）` | `{{value}} (local time)` |
| `format.businessDayCountdown` | date, duration | `交易日 {{date}} 将于 {{duration}} 结束` | `Business day {{date}} ends in {{duration}}` |
| `format.hoursMinutes` | hours, minutes (zero-padded) | `{{hours}}小时 {{minutes}}分` | `{{hours}}h {{minutes}}m` |

## Financial glossary

The glossary identifies the metrics independently of individual resource namespaces. Scope and formulas follow [investment](investment-overview.md), [API](../api.md#dashboard-read-api), and [data model](../data-model.md#financial-values).

| Chinese label | English term | Metric identity | Definition and owner |
| --- | --- | --- | --- |
| 总资产 | Total assets | portfolio.totalAssets | Current scoped investment valuation including pooled cash; [API](../api.md#dashboard-read-api) |
| 资产净值 | Net assets | trend.netAssets | Valued investment assets on the trend date; [investment](investment-overview.md#dashboard-composition-and-trends) |
| 累计净投入 | Cumulative net investment | trend.cumulativeNetInvestment | Manual openings/deposits minus withdrawals at exact transaction-date FX; internal flows cancel; [investment](investment-overview.md#portfolio-performance) |
| 投资盈利 | Lifetime investment profit | portfolio.lifetimeInvestmentProfit | Current investment net assets minus all manual net investment, including closed-position effects; [investment](investment-overview.md#portfolio-performance) |
| 投资收益 | Account investment profit | account.investmentProfit | Account total assets minus account cumulative net investment, not allocated to positions; [investment](investment-overview.md#account-detail) |
| 期间盈利 | Period investment profit | trend.periodInvestmentProfit | Change in assets minus net investment from the first valid period point; no period return percentage; [investment](investment-overview.md#dashboard-composition-and-trends) |
| 未实现盈亏 | Unrealized gain/loss | position.unrealizedGainLoss | Non-cash holding valuation minus available carrying cost; [data model](../data-model.md#derived-holdings) |
| 最新变动 / 本日变动 | Latest change / Current business-day change | position.latestChange / portfolio.businessDayChange | Preserve context-specific wording; dashboard is eligible current-price movement at current quantities, excluding cash/FX flows; [API](../api.md#dashboard-read-api) |
| 可用现金 | Available cash | account.availableCash | Available native/reporting cash balances in the relevant account scope; [investment](investment-overview.md#account-detail) |
| 价格 | Price | position.price | Native-currency price with provider/exchange date; [data model](../data-model.md#market-data-foundation) |
| 数量 | Quantity | position.quantity | Ledger holding quantity, not a monetary amount; [data model](../data-model.md#financial-values) |
| 汇率 | Exchange rate | valuation.exchangeRate | Explicit currency-pair valuation conversion, independent of language; [data model](../data-model.md#market-data-foundation) |
| 估值日期 | Valuation date | valuation.date | Calendar date of valuation, distinct from acquisition instant; [time policy](../time-policy.md) |

### Monthly review

The [monthly summary](../api.md#monthly-summary-read-api) defines the bridge. Net principal flow covers the selected month. Cumulative net investment covers the history through a trend point.

| English | Simplified Chinese |
| --- | --- |
| Opening assets | 月初资产 |
| Closing assets | 月末资产 |
| Asset change | 资产变化 |
| Net principal flow | 净投入 |
| Cash adjustment | 现金校准 |
| Valuation movement | 估值变动 |
| Principal flow details | 净投入明细 |
