# Language Menu and Bilingual UX Refinement Implementation Plan

> **For agentic workers:** Use the repository-native [workflow](../project-workflow.md#workflow-selection) when implementation is authorized. Preserve task scope and applicable validation/review gates; delegation and delivery require their own authorization.

**Status:** Implemented locally. Automated validation, independent review, follow-up fixes and scoped authenticated/isolated acceptance are complete; see the [execution record](../releases/2026-11-27-language-menu-and-bilingual-ux.md) for measured coverage and limits. Commit, push and automatic TEST delivery were subsequently authorized; [issue #141](https://github.com/bluewuxi/family-ledger/issues/141) tracks the identified commit and workflow verification.

**Goal:** Replace repeated language buttons with one consistent lightweight menu, preserve immediate whole-application translation, and address the four findings from the bilingual interface review under the subsequently approved placement policy.

**Architecture:** Keep the bundled i18next/react-i18next resources, existing language singleton, explicit display helpers and browser-local preference. Build one shared language-menu component; remove ordinary modal/drawer controls without removing their reactive translations. Add only allowlisted workflow error reasons to existing API envelopes, correct count-sensitive copy, and give the forced-password screen precedence over protected-route titles.

**Tech stack:** Existing React 19, strict TypeScript, Vite, i18next, react-i18next, lucide-react and reviewed pnpm verification scripts. No new dependency, translation service, server preference, database migration or infrastructure change.

**Spec:** [Maintained internationalization contract](../specs/ui-internationalization.md), [approved internationalization design](../specs/2026-11-07-ui-internationalization-design.md), [frontend guidelines](../frontend-guidelines.md), and the approved decisions recorded below. Implementation must reconcile the maintained contracts with these decisions; this plan does not claim they have already been updated.

## Authorization and baseline

- Checkout: `D:\Projects\family-ledger`; branch: `test`; planning baseline: `2de321972ee3e78462582e476f014f6289a2a082`. The tracked working tree was clean before this plan was written.
- Original planning authorization covered only this plan and its documentation-map entry. The user subsequently requested implementation on 2026-11-27; application code, focused checks, reviewed metadata and maintained documentation are now within scope.
- Future implementation authorization does not itself include issue creation, commit, push, deployment, migrations, data repair, preference writes against real users or other shared-data mutation.
- Execution-only authorization on 2026-11-27 additionally covered temporarily saving the current user’s light theme and restoring dark for acceptance. Both saves completed and reload confirmed restoration. This is not standing authorization for future preference writes.
- The current TEST database contains real family records. Use synthetic transport for all mutation, password and exceptional-state scenarios. Local ports do not isolate TEST data.
- This plan does not inherit the historical Phase 5 visual waiver. New UI work requires the current login/readiness and viewport procedure unless the user explicitly waives or defers that new scope.
- The earlier review ran all 14 existing internationalization checks successfully and separately reproduced the count, title and lost-error-specificity findings. That is historical review evidence, not execution validation for this plan.

## Required reading and handoff context

Every implementer/reviewer must receive the actual scoped working/index diff, relevant new files, starting branch/HEAD, existing changes and validation evidence. Read these applicable instruction files explicitly: [root](../../AGENTS.md), [web](../../apps/web/AGENTS.md), [API](../../apps/api/AGENTS.md), [shared](../../packages/shared/AGENTS.md), and [scripts](../../scripts/AGENTS.md) before work in their areas.

Read [project workflow](../project-workflow.md), [architecture](../architecture.md), [Auth](../auth.md), [API response contract](../api.md#response-contract), [financial values](../data-model.md#financial-values), [time policy](../time-policy.md), [spending](../specs/spending.md), [education reserve](../specs/education-reserve.md), [investment overview](../specs/investment-overview.md), [local testing](../local-testing.md), and [roadmap](../roadmap.md). Use the [documentation map](../README.md) for ownership. Read the [Phase 5 evidence](../releases/2026-11-13-ui-internationalization-phase-5.md) as historical evidence, not as authorization or a substitute for new acceptance.

## Approved decisions and scope reconciliation

| Review item | Final disposition | Owning tasks |
| --- | --- | --- |
| Lost actionable validation details, originally P2 | Add safe deterministic reasons; retain compatible fallback for legacy and genuinely ambiguous failures. | 3 |
| Drawers without switches, originally P2 | The earlier severity was overstated. Replace the requirement to add drawer buttons with a consistent global entry policy and removal of duplicate ordinary-overlay controls. | 1, 2, 6 |
| English singular/plural errors, P3 | Correct actual count-sensitive messages and verify 0/1/multiple at real callers. | 4 |
| Forced-password title mismatch, P3 | Derive the title from the displayed authentication state before protected-route identity. | 5 |
| Newly approved menu design | Use one lightweight language menu, consistent placement, native language names and accessible operation. | 1, 2, 7 |

### Entry placement and visual treatment

| Surface | Required presentation |
| --- | --- |
| Expanded desktop sidebar | One row in bottom utilities, above Logout: Languages icon, native name of the active language, small chevron. No permanent button border or filled background; use existing warm neutral theme tokens, hover treatment and visible focus. |
| Collapsed desktop sidebar | One icon trigger with an accessible name and tooltip; no stacked language buttons or tiny language abbreviations. |
| Mobile | One icon trigger on the right of the existing mobile header. Remove the duplicate sidebar language entry at the mobile breakpoint. Preserve the menu opener, brand and 44px targets without squeezing or overlap. |
| Login, recovery/reset alias, standalone password change and startup/session failure | One menu in the panel's top-right header area, in normal layout flow. Keep back navigation and headings readable; do not absolutely position it over content. |
| Ordinary drawers and confirmations | No language control. Text, errors and accessible labels continue to subscribe to global language. Modal focus containment, dismissal and pending/dirty protections remain intact. |
| Long workflows | Account creation and statement import retain the shared application-shell entry. Do not add another control inside their business forms. |

The menu lists only [Chinese and English](../specs/ui-internationalization.md#language-and-format-strings) in their own languages, displays a check for the active selection, and closes after selection. Switching is immediate and browser-local; it is independent of Settings' Save action. Do not add a Settings-only navigation requirement, another toolbar, a floating control or an account-level preference.

### Global constraints

- Preserve `zh-CN` default and `en`, with display locales `zh-CN` and `en-NZ`; storage key remains `family-ledger.uiLanguage`. No system detection or cross-tab synchronization.
- Retain `initializeI18n()`, `setUiLanguage()`, `useUiLanguage()` and ordinary-build language availability. Preserve exact-loopback DEV gates for diagnostic fixtures.
- Language selection must not reload/remount the app, navigate, submit a form, invalidate data caches, refetch ledger data, clear selection/drafts, alter original revisions or replay a pending/uncertain operation.
- Preserve exact input strings, calculation outputs, report currency, gain colors, viewer timezone and Shanghai 06:00 business-date semantics. User/provider/source content and original branding remain unchanged.
- Ordinary overlays need no user-accessible switch while open. Their lack of an entry is not a missing feature under this policy. Keep reactive rendering; do not capture a separate language at overlay opening or weaken focus containment to reach a background control.
- Transient full-screen loading states need no additional language entry; they must resolve using the latest language. Terminal startup/session failures must offer the standalone entry.
- Language choices use their native labels, without flags. Mark the language-name text with `lang="zh-CN"` and `lang="en"`; translate the trigger/menu's surrounding accessible labels.
- Repository prose, identifiers and comments remain English. Chinese is limited to product names, exact UI text and source quotations under root instructions.

## Approaches and implementation choices

The user selected a lightweight global menu after comparing direct `Chinese / English` links, a compact menu and a Settings-only preference. Direct links remain simple but keep both choices visible everywhere; Settings-only reduces clutter but makes recovery from an unfamiliar language harder. The compact menu provides a consistent discoverable entry with less permanent visual weight.

Implementation choices below are engineering proposals within that direction, not claims that the user selected a browser API:

- Replace `LanguageSwitch.tsx` with `LanguageMenu.tsx`; migrate all imports rather than keep two production controls.
- Use a non-modal popup with menu-radio semantics and existing icons. Prefer a native manual popover kept in the component's DOM subtree, avoiding clipping by the collapsed desktop sidebar. Position it from the trigger rectangle, opening above a bottom-sidebar trigger and below a header trigger, and clamp it inside the viewport.
- Feature-detect the popover methods. If unavailable, provide a styled native select using the same two options, native selected indication and immediate change handler. Do not add a browser-support requirement, positioning package or custom portal focus system solely for this control.
- The popup has no dimmed backdrop. Implement outside-pointer dismissal and keyboard handling explicitly; manual popovers do not provide automatic light dismissal. Reposition/close safely on resize, scrolling, breakpoint changes and unmount.
- The mobile navigation drawer and header language popup are mutually exclusive. Opening navigation closes/disables the language popup without restoring focus into the now-inert header. Keep the existing navigation focus boundary; users close navigation before opening the header language menu. There is no nested language popup inside mobile navigation.
- Keep error-detail additions reason-only. The existing `{kind: "workflow", reason}` shape is sufficient for the selected fixed-limit validations; no submitted values or arbitrary field/message payloads are needed.

Reference rationale: [GOV.UK language navigation](https://design-system.service.gov.uk/components/language-navigation/), [USWDS language selector](https://designsystem.digital.gov/components/language-selector/), [W3C navigation guidance](https://www.w3.org/International/quicktips/#navigation), and [MDN popover behavior](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using). Existing project contracts remain authoritative.

## File and responsibility map

| Area | Planned files and responsibility |
| --- | --- |
| Menu | Create `apps/web/src/components/LanguageMenu.tsx`; remove `components/LanguageSwitch.tsx` after all consumers migrate. Update `src/styles.css` and both `i18n/resources/*/common.ts` for treatment and accessible labels. |
| Application and standalone placement | `components/Layout.tsx`, `App.tsx`, `pages/LoginPage.tsx`, `ForgotPasswordPage.tsx`, `ChangePasswordPage.tsx`, `components/StartupFailure.tsx`. Reset-password alias continues to use the recovery component. |
| Duplicate overlay removal | `pages/AccountsPage.tsx`, `InstrumentsPage.tsx`, `TransactionsPage.tsx`, `SettingsPage.tsx`, `components/ConfirmationDialog.tsx`, `components/investments/InvestmentGroupEditor.tsx`. No switches are added to spending/education drawers. |
| Menu coexistence | `components/CurrencySelect.tsx` currently exempts `.language-switch` from outside-click dismissal. Update that narrow ownership check to the new menu, retaining open currency selection across language-only interaction. |
| Workflow error contract and producers | `packages/shared/src/workflowErrorDetails.ts`; `apps/api/src/services/spendingValidation.ts` and `educationReserveService.ts`. Existing root exports and HTTP serialization should remain sufficient; change them only if an actual compiler/serialization gap is demonstrated. |
| Workflow error presentation | `apps/web/src/i18n/uiErrors.ts`, both `i18n/resources/*/errors.ts`, and `components/spending/SpendingAccountsDrawer.tsx` for account-specific error contexts; leave generic repository SQL error mappings unchanged. |
| Count-sensitive copy | Both language versions of `dashboard.ts`, `common.ts`, `transactions.ts`, `spendingImport.ts`; `i18n/investmentCopy.ts`, `components/ValuationStatus.tsx`, `DistributionPanel.tsx`, `PaginationControls.tsx`, `pages/TransactionsPage.tsx`, and `components/spending/SpendingImportWorkspace.tsx`. |
| Titles | `components/RouteDocumentTitle.tsx`; consume current Auth context without changing authentication behavior. `App.tsx` is the displayed-screen reference. |
| Existing verification | `apps/web/verify-i18n-client.ts`, `verify-i18n-phase2.ts`, `verify-i18n-phase2-client.ts`, `verify-i18n-phase3.ts`, phase3 accounts/state checks, phase4 inventory/client/cashflow checks; `scripts/verify-spending.ts`, `verify-education-reserve.ts`. Extend existing checks instead of creating a framework. |
| Synthetic browser entries | Existing `src/fixtures/I18nPhase2Fixture.tsx`, `I18nPhase3Fixture.tsx`, `I18nPhase4Fixture.tsx`, `SpendingImportFixture.tsx`, and their CSS where needed. Fixture controls must be clearly distinguished from production placement. |
| Verification registration | `scripts/verification/registry-data.json` only after reviewing effects and changed dependency fingerprints. No package-script addition is expected. |
| Maintained documentation | `docs/specs/ui-internationalization.md`, `docs/frontend-guidelines.md`, `docs/api.md`, `docs/local-testing.md`, `docs/README.md`, `docs/roadmap.md`; create dated execution evidence under `docs/releases/` during implementation. |

## Review focus

1. Opening mobile navigation while the header language popup is open: the popup closes, focus enters navigation, and no focus returns to the inert header. Escape on the language popup alone closes only that popup. Tasks 1, 2 and 6.
2. Language-only interaction while a currency popup, dirty draft or pending write exists: original values, request identity and cache state survive. Tasks 1, 2 and 6.
3. Legacy, unknown, unrelated or malformed workflow details: fallback remains localized and safe, without displaying submitted/server text or claiming a precise database cause. Task 3.
4. Exactly one item, multiple independent counters and plural-aware typed adapters: the actual UI uses correct grammar without raw keys or Chinese fallback. Task 4.
5. Restricted sessions entered through arbitrary protected URLs: title matches the password-change screen in both languages without mounting private providers or changing permissions. Task 5.

## Task 1: Implement the shared lightweight menu

**Files:** Create `components/LanguageMenu.tsx`; update `styles.css`, both `common.ts` resources, `verify-i18n-phase2-client.ts` and `verify-i18n-client.ts`. Paths are relative to `apps/web/src` unless a verification filename is given.

**Interfaces:** `LanguageMenu({compact = false, placement = "below", disabled = false, className}: {compact?: boolean; placement?: "above" | "below"; disabled?: boolean; className?: string})`. Consume existing `useUiLanguage()` and `setLanguage(language): Promise<void>`. `disabled` closes the popup without returning focus and prevents reopening. Do not introduce another language store. Keep the old component until Task 2 completes consumer migration.

- [x] Add focused failing assertions for one trigger, two native language options, active-state indication, language attributes and translated accessible names. Rendering in English must not produce a Chinese-only trigger name.
- [x] Cover Enter/Space and ArrowDown opening, current-option focus, ArrowUp/ArrowDown/Home/End movement, Enter/Space selection, Escape close/return, and Tab/Shift+Tab exit without trapping the whole page. Verify disabling an open menu closes it without focus restoration, unlike an explicit Escape.
- [x] Implement the popover and feature-detected native-select fallback described above. Keep the popup in the trigger's DOM subtree; do not require CSS anchor-positioning support. Reserve the same 44px minimum trigger target in compact and expanded modes.
- [x] Select the same language as a no-op apart from closing the menu. Await/observe the existing setter; expose localized failure feedback if switching fails, without unhandled promises or arbitrary error text. Preserve the existing serialized language-change behavior.
- [x] Add geometry/interaction checks for a bottom trigger, collapsed sidebar, narrow viewport and near-edge trigger. The menu must fit, remain above scrolling containers, close on outside activation, and clean up listeners/observers on unmount.
- [x] Run the affected reviewed client/resource checks. Use the real browser fixture for focus and geometry; synthetic rendering does not prove browser focus or clipping. Record each level separately.

**Exit:** One reusable control changes language without transport or state reset and supports keyboard, both themes and fallback operation.

## Task 2: Unify placement and remove ordinary-overlay controls

**Files:** All placement/overlay/coexistence files in the map; existing Phase 2/3/4 and import fixtures; corresponding render/harness/inventory checks. Remove `LanguageSwitch.tsx` after migration.

**Interfaces:** Use Task 1's `LanguageMenu`. Existing route, drawer and language-provider APIs remain unchanged. Expanded sidebar uses `placement="above"`; standalone/mobile headers use `placement="below"`.

- [x] Add a failing inventory assertion that production switch ownership is limited to the authenticated shell and standalone auth/failure surfaces. Cover expanded/collapsed/mobile modes and assert exactly one visible shell entry, not a hidden duplicate tab stop.
- [x] Place the desktop row above Logout in the existing bottom utilities. Move mobile ownership to `MobileAppHeader` and keep the navigation drawer free of a duplicate control. Reuse the current 820px breakpoint; inspect actual 820/821px boundary behavior. Render only the appropriate shell menu at that breakpoint, and pass `disabled={mobileSidebarOpen}` to the mobile header menu. Closing the language popup when navigation opens must not override navigation's initial focus or make the header interactive while inert.
- [x] Use a consistent panel-header layout for login, recovery, change-password and startup failure. Add the same entry to terminal session-error rendering in `App.tsx`. Preserve startup operation outside AuthProvider, recovery alias behavior and back-link semantics.
- [x] Remove imports/rendering from account/instrument/transaction drawers, investment-group editor, general confirmations and extra-password recovery. Do not add buttons to spending or education drawers. Do not change their dirty-dismissal, pending-operation, initial-focus or return-focus rules.
- [x] Update `CurrencySelect`'s language-control outside-pointer exception to recognize the new component and popup. Verify an open currency menu retains its selected currency and remains open across language-only selection; outside non-language interaction still dismisses it normally.
- [x] Update fixture imports and existing module mocks, hardcoded-text exceptions and production-marker assertions. Keep synthetic diagnostic language controls explicitly fixture-owned. Remove obsolete `.language-switch` CSS and references after a repository-wide search.
- [x] Add handler/state regressions for retained route/query, filter, page, selected ID, draft, original revision and pending action. Exercise a global setter in isolated harnesses to verify open overlays still retranslate; do not claim ordinary users can reach a background control while a modal is open.
- [x] Verify ordinary browser flows use the shell entry before opening a short modal. Language selection must never dismiss a modal, discard a draft or bypass the existing focus trap.
- [x] Run Phase 2 client, Phase 3 state/accounts, Phase 4 inventory/client/cashflow and foundation checks through the reviewed runner, after effect review where dependencies changed.

**Exit:** Entry locations are consistent, ordinary overlays contain no duplicate controls, and all existing pages/components remain immediately reactive.

## Task 3: Preserve actionable spending and education validation reasons

**Files:** `workflowErrorDetails.ts`, `spendingValidation.ts`, `educationReserveService.ts`, `uiErrors.ts`, both `errors.ts` resources, `components/spending/SpendingAccountsDrawer.tsx`; `scripts/verify-spending.ts`, `scripts/verify-education-reserve.ts`, `apps/web/verify-i18n-phase4-client.ts`; API response documentation.

**Interfaces:** Preserve `WorkflowErrorDetails = {kind: "workflow"; reason: WorkflowErrorReason}`, `invalid(message: string, reason?: WorkflowErrorReason): never`, `describeUiError(error, context)` and `translateUiError(descriptor, language)`. Extend the allowlisted reason union and descriptor/resource keys; add `spendingAccountSave` and `spendingAccountDelete` to the error-context union and fallback table. Add only an optional final `reason?: WorkflowErrorReason` argument to `textValue()` for the account-suffix guard, preserving existing calls and validation order. Do not add a free-form message descriptor.

Add these deterministic reason mappings at the existing validation branches. Keep the current accepted values, branch order, status/code/message and financial rules unchanged:

| New reason | Producer / existing condition | English guidance |
| --- | --- | --- |
| `CASHFLOW_AMOUNT_FORMAT` | `amount()` rejects syntax, more than 14 integer digits or more than 6 decimal places | Enter a decimal amount with up to 14 integer digits and 6 decimal places. |
| `SPENDING_AMOUNT_SIGN` | `normalizeRow()` rejects non-negative spending or non-positive income/refund | Spending must be negative. Income and refunds must be positive. |
| `EDUCATION_AMOUNT_POSITIVE` | Education source/target amount is not greater than zero | The amount must be greater than zero. |
| `EDUCATION_EXCHANGE_CURRENCY_SAME` | Education exchange source equals target | Choose different source and target currencies. |
| `CASHFLOW_DATE_INVALID` | `dateValue()` rejects format or a nonexistent date | Enter a valid calendar date in YYYY-MM-DD format. |
| `CASHFLOW_DATE_RANGE_INVALID` | Either cashflow filter parser rejects start after end | The start date must be on or before the end date. |
| `CASHFLOW_CURRENCY_INVALID` | `currency()` rejects an unsupported value | Choose a supported currency. |
| `SPENDING_CLASSIFICATION_INVALID` | `classification()` rejects the classification | Choose a valid transaction classification. |
| `SPENDING_ACCOUNT_FORMAT_INVALID` | `normalizeAccount()` rejects source format | Choose a supported bank format. |
| `SPENDING_ACCOUNT_SUFFIX_INVALID` | Account or suffix-filter validation rejects non-four-digit identity | Enter exactly four digits for the account suffix. |
| `EDUCATION_ENTRY_TYPE_INVALID` | Education entry type is unsupported | Choose a valid education record type. |
| `EDUCATION_CATEGORY_INVALID` | An expense/refund has an invalid category, or another type supplies a category | Choose an education category only for an expense or refund. |

- [x] Write a failing end-to-end fixture for positive spending `10` and income `1.1234567`: real API validation -> existing serialized envelope -> real client detail parser -> semantic descriptor -> Chinese and English rendering. Neither case may render account-identity-lock guidance.
- [x] Add boundary assertions for signed zero, allowed sign by classification, `0.000001`, 14 integer digits, 15 integer digits, 6/7 decimals, exponent syntax, zero/negative education amounts, invalid calendar dates, reversed date ranges, suffixes and same-currency exchange. Verify valid normalized results remain byte-for-byte unchanged.
- [x] Extend the shared reason parser and producer calls. Preserve old password-reset/statement reasons. Attach the suffix reason to both its existing `textValue` length/type guard and the four-digit guard without reordering validation or matching the human label. Reconstruct allowlisted details only; discard unknown reasons and extra payload fields. No input values, credentials, SQL messages, row contents or user names may enter details.
- [x] Map new reasons only in their applicable spending/education/cashflow contexts, before generic HTTP-400 fallback. Cover save/delete/read contexts deliberately; a reason unrelated to the active workflow must not produce misleading specific guidance. Do not intercept statement-specific mapping or investment error descriptors.
- [x] Add paired Chinese resources, including `消费金额须为负数，收入及退款金额须为正数。` and `请输入有效十进制金额，最多 14 位整数、6 位小数。`; retain descriptors in state so existing errors retranslate without another request.
- [x] Separate generic spending save/delete fallback from account-specific limitations. Change SpendingAccountsDrawer to use the new account contexts; keep SpendingRowDrawer and bulk classification in the existing row contexts. Use a distinct `spendingAccountInvalid` resource for account maintenance and neutral transaction guidance for `spendingInvalid`. Unknown row failures must not imply that the user tried to change bank format/currency/suffix; ambiguous account failures must not claim a lock was confirmed.
- [x] Keep ambiguous repository SQLSTATE failures generic. Do not infer a locked account, refund limit, missing reference or conflict subtype by matching server/database message text. More precise database-origin reasons would be separately scoped work if they require schema/RPC changes.
- [x] Verify legacy envelopes without details, unknown/malformed details, mismatched contexts, permission/session failures and unknown write outcomes retain safe localized behavior and existing retry guidance. Run reviewed spending, education, Phase 4 client, investment-error and resource checks.

**Exit:** Known deterministic failures identify the corrective action in both languages; unknown failures remain honest and safe. No validation, persistence or authorization behavior changes.

## Task 4: Correct count-sensitive English copy and typed callers

**Files:** Count-related resources/callers listed in the map; `apps/web/src/i18n/typecheck.ts`; existing resource, Phase 3 and Phase 4 checks.

**Interfaces:** Continue using i18next cardinal plural families. English uses `_one`/`_other`; Chinese uses `_other`. All variants share interpolation parameters. Keep the raw validator independent of runtime fallback.

| Surface / key | Required change |
| --- | --- |
| `dashboard.warningCount` | `{{count}} notice; expand to review` / `{{count}} notices; expand to review`. |
| `dashboard.members` | `{{count}} security · {{names}}` / `{{count}} securities · {{names}}`. |
| `common.pagination` | Select by `count = pagination.total`; `Page {{page}} of {{pages}} · {{count}} record/records`. Keep the existing zero-record display and pagination arithmetic. |
| `transactions.pagination` | Select by `count = total`; `{{count}} record/records · page {{page}} / {{pages}}`. |
| `spendingImport.confirm` | `Confirm import ({{count}} record)` / `Confirm import ({{count}} records)`. |
| Import messages with independent counters | Rewrite `previewSummary`, `undoPrompt`, `counts`, `countsUnparsed` as complete resources using count-neutral labels, such as `Transactions: {{rows}}; errors: {{errors}}.` Preserve recovery, duplicate and retention guidance. Do not build sentences by concatenating noun fragments. |

- [x] Add failing assertions using real call sites for counts 0, 1, 2 and a larger total. Confirm exact singular outputs for one warning, group member, paginated record and import selection; exercise mixed import counters such as one transaction and two errors.
- [x] Convert the selected resources, removing obsolete unsuffixed members of plural families. Keep both languages' parameter sets aligned. Preserve intentionally invariant abbreviations (`sec`, `min`) and count-neutral labels; do not force every string containing `count` into a plural family.
- [x] Add a typed `dashboardCountCopy` presentation adapter with overloads: `("warningCount", language, {count: number})` and `("members", language, {count: number; names: string})`, returning `string`. Use it in ValuationStatus and DistributionPanel. Keep `dashboardCopy` for ordinary keys rather than expanding it into a general resource framework.
- [x] Pass numeric `count` at pagination/import callers, update the changed interpolation names, and preserve page/limit/offset, selected row IDs, kept/skipped decisions and import token/payload. A label change must not alter the calculated count.
- [x] Add compile-time assertions for a missing `count`, a string `count` and missing member `names`; retain resource mutation tests rejecting an incomplete plural family or parameter mismatch. Verify real outputs contain neither raw keys nor Chinese fallback in English.
- [x] Run resource, Phase 3, Phase 4 cashflow/client, transaction-table and spending checks through the reviewed runner. Visually recheck changed compact labels during Task 7.

**Exit:** Actual UI output is grammatical at singular and plural quantities, with unchanged numbers and operations.

## Task 5: Make titles follow the displayed forced-password screen

**Files:** `components/RouteDocumentTitle.tsx`, `apps/web/verify-i18n-phase2.ts`, `verify-i18n-phase2-client.ts`, and affected startup/client mocks. Inspect `App.tsx` and Auth context; no authentication change is needed.

**Interfaces:** Preserve `routeTitleKey(path, search)`. Add pure `resolveDocumentTitle(pathname: string, search: string, language: UiLanguage, mustChangePassword: boolean): string`, using explicit language. `RouteDocumentTitle` consumes `useAuth().session` and the global language subscription.

- [x] Reproduce the mismatch using a restricted synthetic session at `/dashboard`: visible heading is Change login password while the current title is Wealth journey. Repeat at `/accounts/new`, a detail route and an unknown protected path.
- [x] Add the precedence rule: explicit guest login/recovery/reset routes retain their guest titles; otherwise a forced-password session gets the change-password title before any protected-route title. Explicit `/change-password` retains that title for a full session too.
- [x] Include `session?.mustChangePassword` and current language in reactive title inputs/dependencies. React to restoration/credential-state changes without navigation or data fetching. Keep product-only unknown-route fallback for ordinary sessions.
- [x] Preserve startup failure's independent title ownership outside the router. Update fixture Auth mocks rather than wrapping startup in private/authenticated providers.
- [x] Test both languages, delayed session restoration, forced -> ordinary state transitions, recovery alias, group tab, account/holding/import detail precedence and unknown routes. Title text must match the displayed screen; language changes must not mount private providers or issue requests.
- [x] Run Phase 2 and startup/client checks plus reviewed Auth/session-read checks.

**Exit:** Browser titles describe the screen actually displayed, including forced password change at arbitrary protected URLs.

## Task 6: Verify integrated state preservation and the final ordinary artifact

**Files:** Existing fixtures/checks and `scripts/verification/registry-data.json` after effect review; create an execution-date release record under `docs/releases/`.

**Interface:** Evidence rows contain surface, scenario, role, language/theme, viewport, real-authenticated or isolated, assertions/observations, request counts, command or evidence reference, and result/remaining gap.

- [x] Record the execution baseline and all pre-existing changes. Run a failing focused check before changing each behavior in Tasks 1-5, then record its passing result. Do not change code solely to make a structural literal test pass.
- [x] Review all changed verification entry points, imports, dynamic bundles and subprocesses. Update only justified effect fingerprints/metadata, retaining isolated transport and fail-on-unhandled-request behavior. A stale/blocked runner entry must be reviewed; never bypass it by direct execution.
- [x] Exercise both switch directions on every independent route family: guest/recovery/change-password/failure, Dashboard, monthly review, holdings/detail, accounts/create/detail, instruments/groups, transactions, each family-cashflow tab, import/detail, Settings, maintenance tabs and About. Preserve source names and exact numeric inputs.
- [x] Reuse pending/uncertain transaction and import tests, partial account opening, Settings/access conflict and synthetic password scenarios. Check original keys/tokens/revisions/payloads, pending disabled states, translated final notices and unchanged ordered request logs across switching. Attribute scheduled polling separately.
- [x] Programmatically switch the global language in isolated open-modal tests to confirm reactive errors/content and stable focus/drafts. The production absence of an in-modal entry is intentional; do not weaken the modal to make this test interactive.
- [x] Run root `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`, docs validation and `git diff --check`. Run the reviewed core profile, all 14 existing i18n checks, spending, education, transaction-table, loading and group-client checks; see commands below. Inspect every result and report blocked/unrun checks.
- [x] Serve the final production build locally. Verify Chinese default, stored-English first render, invalid/unavailable storage behavior, login/logout persistence, metadata/titles, final menu placement and no remote translation fetches. Confirm DEV fixtures/diagnostics are absent from the ordinary artifact and runtime configuration precedence is unchanged.
- [x] Compare the final artifact's initial/main JS and CSS sizes to a same-toolchain baseline where available. Investigate unexplained growth or switching stalls; do not treat old historical bundle sizes as controlled measurements.

Required execution commands, after reviewing current effect classifications:

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --profile core
corepack pnpm verify:checks -- run --check verify:i18n --check verify:i18n-resources --check verify:i18n-client --check verify:i18n-phase2 --check verify:i18n-phase2-client --check verify:i18n-investment-errors --check verify:i18n-phase3 --check verify:i18n-phase3-client --check verify:i18n-phase3-state --check verify:i18n-phase3-accounts --check verify:i18n-phase4 --check verify:i18n-phase4-client --check verify:i18n-phase4-cashflow --check verify:i18n-phase5
corepack pnpm verify:checks -- run --check verify:spending --check verify:education-reserve --check verify:transaction-table --check verify:loading --check verify:investment-groups-client
corepack pnpm verify:docs
git diff --check
```

**Exit:** Required safe checks and final artifact checks have explicit evidence; no fixture or automated result is described as real authenticated visual acceptance.

## Task 7: Perform new visual acceptance, reconcile documentation and hand off

**Files:** Maintained documents in the map and the execution release record. Update specifications with their corresponding code changes; do final semantic reconciliation here.

- [x] Obtain current user agreement, provide the local URL and wait for real login and target-page readiness under [authenticated acceptance](../local-testing.md#authenticated-browser-acceptance). Keep both auth-bypass flags disabled. Use existing user roles; do not provision/reset users or change grants for acceptance.
- [x] Inspect Chinese/English and light/dark at `320x740`, `393x852`, `430x932`, `768x1024` and `1440x1000` (record actual desktop dimensions). Cover each changed entry placement and representative body/count/error/title surfaces. Check 820/821px additionally for the responsive ownership boundary; those checks do not replace the five required sizes.
- [x] Inspect the expanded/collapsed desktop sidebar and open mobile navigation: menu shape, hover/focus, 44px targets, popup bounds, scroll/clipping, active mark, language pronunciation markup and exactly one visible entry. At 320px verify brand/menu/language alignment and reachable footer actions.
- [x] Use keyboard to switch, Escape-close and Tab-exit the menu. On mobile verify that opening navigation closes any language popup, keeps the header inert and focuses the navigation close control. After navigation closes and returns focus to its opener, the header language menu becomes usable again. Escape on the language popup alone closes that popup and returns focus to its trigger. Verify language selection does not accidentally submit or navigate.
- [x] Inspect ordinary account/instrument/transaction/group dialogs and Settings recovery: no language controls, no blank reserved space, and unchanged initial/return focus and dirty/pending behavior. Use synthetic browser fixtures for forms, saves and all error cases; actual family records remain read-only.
- [x] Inspect single/multiple warning/member/record/import labels, precise validation guidance and the forced-password title in isolated browser scenarios. Record ordinary authenticated title/menu/state behavior separately; synthetic restricted sessions do not certify real-login acceptance.
- [x] Update `ui-internationalization.md` and frontend guidelines with placement and overlay policy, active-menu accessibility, plural behavior and the continued global-reactivity contract. Update API documentation with additive reasons and compatibility; no schema/data-model change should be necessary.
- [x] Update local testing for menu keyboard/fallback scenarios, applicable fixture controls and the new acceptance scope. Reconcile directly affected stale internationalization status summaries in the documentation map/spec/roadmap using implementation evidence; preserve dated historical records and their original waivers.
- [x] Self-review the complete task scope across starting HEAD, working/index diffs and relevant untracked files. Check source and display ownership, privacy, response compatibility, translation completeness and the absence of incidental formula/auth/provider changes. Review unresolved findings without declaring them passed.
- [x] Run documentation semantic/link checks and `git diff --check` after final edits. Repeat code/focused checks only when later edits warrant them. Restore viewport overrides and record actual implementation, deployment and visual status separately.

**Exit:** The approved UI direction and four review dispositions have clear acceptance evidence. If login, a browser capability or a viewport is unavailable, report the exact pending/blocked scope. A new user waiver is recorded as user-waived, never passed.

## Dependency order, completion and delivery boundaries

Execute Task 1 before Task 2. Tasks 3, 4 and 5 are independently reviewable but should be implemented sequentially in the shared checkout to avoid overlapping resource/test changes. Task 6 integrates Tasks 1-5; Task 7 closes visual/documentation evidence. No subagent or parallel-write workflow is required by this plan.

Completion requires a single consistent entry policy, working immediate translations, no ordinary-overlay duplication, actionable deterministic validation, correct count grammar, correct state-aware titles, required safe checks and accurately reported new visual acceptance. Implementation must stop short of issue creation, commit, push or deployment unless separately authorized.

On completion report: (1) implementation changes and actual checks, (2) deployment not requested or separately evidenced status, (3) visual acceptance passed/pending/blocked/user-deferred/user-waived with exact scope. Keep unimplemented plan items unchecked; do not convert historical review passes into current execution passes.

The original planning-only validation boundary above has been superseded by the implementation request. Apply the code, artifact, documentation and new browser-acceptance requirements in Tasks 6–7.
