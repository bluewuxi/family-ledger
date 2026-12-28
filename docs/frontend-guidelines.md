# Frontend Guidelines

This document owns shared UI language, responsive layout, and navigation conventions. Page-specific behavior belongs in the relevant [product specification](README.md#maintained-sources). Browser verification follows [authenticated browser acceptance](local-testing.md#authenticated-browser-acceptance); completion reporting follows [Project Workflow](operations/project-workflow-procedures.md#completion-reporting).

## Language and terminology

The [internationalization contract](specs/ui-internationalization.md) owns typed resources, ordinary-build language selection and the loopback-development-only diagnostic preview. The migrated scope includes authentication, shell/shared controls, investment workflows/charts, family cashflow, statement imports, Settings, maintenance and About. Ordinary builds default to Simplified Chinese and support a browser-local English choice. Preserve stable IDs, drafts, overlays and requests when translating presentation; use semantic error descriptors and whole sentences. Native departure prompts translate at invocation; pilot delete/reload dialogs retranslate while open.

The UI defaults to Simplified Chinese and uses the product names `金财屋` / `Family Ledger`. Use established navigation and action labels from the [UI glossary](specs/ui-internationalization.md#ui-glossary). Check the [financial glossary](specs/ui-internationalization.md#financial-glossary) and the owning specification before choosing a metric label.

Tax features use cautious wording such as Tax assistance, Tax estimates, or Tax records. Do not promise compliance through labels such as Automatic tax filing, Accurate tax filing, or Tax filing system. The project's limited tax scope is defined in [AGENTS.md](../AGENTS.md#product-and-scope).

## Mobile layout

Treat mobile layout as a first-class requirement for every web UI change.

- Mobile navigation is closed by default after login and opens as an overlay drawer. Desktop sidebar collapse controls must not appear on mobile.
- Use readable Simplified Chinese text, avoiding tiny labels and cramped helper text. Controls must provide at least `44px` tap height.
- Prefer stacked controls, wrapped actions, and clear spacing on narrow screens. Text and controls must not overlap or depend on hover-only affordances.
- Keep data-heavy pages as horizontally scrollable tables unless the task explicitly requests a mobile card/list redesign.
- Drawers, dialogs, filters, pagination, tabs, and footer content must fit common phone widths without clipping important actions.

The required viewport sizes and user-login handoff are maintained in [local testing](local-testing.md#authenticated-browser-acceptance). Page specifications add their own acceptance criteria; they do not replace these shared requirements.

### Reading and interacting on phones

- Lead with current value and lifetime profit. Give daily movement and cash less weight. Start with 26–32px primary figures, 18–22px secondary figures, 15–16px body text, 13–14px supporting text, 12–16px panel padding and 8–10px radii. Stack before truncating amounts.
- Keep brand, focus, selected, warning, gain and categorical colors distinct. Check both themes on actual surfaces including selected rows. Aim for 4.5:1 for text and 3:1 for essential marks. Include signs, outlines and pressed state.
- Use segments for two or three short views, labelled native selects for longer lists and disclosure for optional filters. Show applied criteria while collapsed. Use switches for immediate preferences and checkboxes for independent form values. Render static currency codes as text.
- Provide 44×44px compact targets, keyboard equivalents and visible focus. Preserve vertical scrolling and pinch zoom. Keep chart readings outside the plot on phones.
- Use tabular figures. Wrap context first and preserve signs, currency, precision, dates and unavailable states. Keep the full dataset for interaction even when axis labels are sparse.
- At each [acceptance viewport](local-testing.md#authenticated-browser-acceptance), read a specific valuation, locate a small allocation and refresh a filtered record in both languages and themes. Check zoom, focus, scrolling and action reachability.

## Shared back navigation

- All existing page-level return-to-parent links use the shared `PageBackLink` component: a small left arrow followed by the destination name, muted text, no button border, background, or shadow.
- Place the link above the page title and align its left edge with the title. Highlight its text on hover, retain a visible keyboard focus outline, and provide a minimum `44px` click/tap area. The accessible name includes the return action.
- Apply this pattern to account detail (`Accounts`), holding detail (`Holdings`), and administrator-contact password recovery (`Log in`). Preserve each destination route. Dedicated actions such as `Back to editing` remain action buttons.

## Accessible interaction and states

Settings groups the user-access heading, management actions, feedback, and user table in one panel. The extra-password form is a separate panel. Administrators find `Change login password` immediately before `Refresh users`; viewers retain their self-service password link in user preferences. Extra-password recovery guidance appears only after activating `Forgot password?`, in a dismissible modal dialog with keyboard focus containment and return.

For changed UI, provide labeled inputs, perceivable field validation, keyboard-operable controls, visible focus, dialog focus entry and return, readable contrast, and explicit loading, empty, and failure states. Apply this baseline proportionally; it does not certify an audit of existing pages. Preserve the required [authenticated acceptance procedure](local-testing.md#authenticated-browser-acceptance).

## Workspace composition and workflows

Use warm near-white and warm charcoal canvases, quiet neutral surfaces, fine borders, restrained brown/gold actions, and tabular financial numerals in both themes. Authenticated pages do not use decorative tree, star, glow or strong gradient backgrounds. Retain the original logo files and brand lettering; a light backing may support original artwork in dark mode. Reserve substantial shadows for overlays.

Group navigation as Overview (Wealth journey, Monthly review), Investment (Holdings, Transactions, Investment instruments), and Family (Family cashflow, Accounts). Place Data maintenance and Settings in bottom utilities. Reach About through Settings and retain its direct route. Desktop collapse preferences and initially closed mobile navigation remain unchanged.

Aggregate labels describe the metric without reminders about partial account visibility. Neutral empty states must not disclose hidden accounts. Headline investment metrics remain independent of table filters; label table summaries Filtered results.

Short edits and record details use labelled drawers with focus containment/return, Escape/backdrop/close dismissal, pending-save protection and confirmation after meaningful edits. Keep one scrolling content region and an accessible action footer. Phones use full-width drawers and horizontally scrolling tables.

Statement import uses /daily-expense/import and /daily-expense/import/:statementId, retaining spending query parameters for return navigation. Account creation uses /accounts/new with basic information, opening assets and review stages; basic edits remain in drawers. In-progress workflows protect departure and never automatically replay writes. Account and opening-asset requests remain separate; partial success must be explicit.

## Shared language entry

Use the shared LanguageMenu with bundled native-name choices, translated accessible names, checked active state and language markup. Desktop bottom utilities place it above Logout; collapsed navigation uses an icon with a tooltip. Mobile mounts exactly one entry at the right of the header at 820px and below. Opening navigation disables and closes that popup without focus restoration into the inert header. Keep brand, navigation opener and language targets readable at 320px, with 44px minimum targets.

Standalone auth and terminal failures use a normal-flow top-right panel header. Ordinary drawers, confirmations and Settings recovery contain no language controls or blank reserved space, but continue to react to global language changes. Do not weaken focus containment or add a floating entry. Long workflows use their shell entry. Use cardinal plurals for a single count and complete count-neutral sentences for independent counters. Preserve original inputs, source names, state and request identity.

## UI glossary

Use the [shared navigation and action labels](specs/ui-internationalization.md#ui-glossary). The examples below distinguish acceptable tax terminology from claims to avoid.

| Usage | English | Simplified Chinese |
| --- | --- | --- |
| Allowed | Tax assistance | 税务辅助 |
| Allowed | Tax estimates | 税务估算 |
| Allowed | Tax records | 税务记录 |
| Avoid | Automatic tax filing | 自动报税 |
| Avoid | Accurate tax filing | 准确报税 |
| Avoid | Tax filing system | 税务申报系统 |
