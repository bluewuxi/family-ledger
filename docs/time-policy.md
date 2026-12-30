# Date and Time Policy

For the [dated Kernel rule](specs/2026-12-22-investment-market-calendars-design.md#manual-actuals-and-dated-estimates), T+2 is the earliest authenticated dashboard publication day. Manual entry has no deadline. After activation, the 20:00 Auckland check derives estimates on the Foundation valuation date even when acquired later. Retain the original USF convention for legacy evidence.

This document owns cross-layer date/time conventions for API, jobs, shared calculations, and UI defaults/display. Persistence-specific market-data and snapshot behavior belongs in the [data model](data-model.md#market-data-foundation); Scheduler configuration and event context belong in [deployment](deployment.md#scheduled-jobs).

## Instants and calendar dates

For [fund timing](specs/market-data-and-snapshot-recovery.md#fund-publication-timing), count joint openings strictly after valuation using the same calendar label in each venue. Zero preserves the valuation day. Foundation expects publication around 19:00 Pacific/Auckland. The daily 20:00 document check proceeds independently. Apply the 21:00 grace boundary on the known due date. Kernel has an earliest dashboard date and no entry deadline. Never delay USF, shift a price date or authorize carry from publication timing. For automatic quote hints resume at the next eligible venue-local day boundary subject to cooldown.

- Store instants as UTC ISO strings / PostgreSQL `timestamptz`. Never store viewer-local formatted timestamps as data.
- Store dates without a time as PostgreSQL `date` / `YYYY-MM-DD` strings, including `trade_date`, `settlement_date`, `price_date`, `rate_date`, and `snapshot_date`.
- Display human timestamps in the viewer's local time zone and make that clear in UI text where ambiguity matters. This display preference does not change persisted dates or portfolio business-day calculations.

## App business dates

Portfolio business-day logic is global, not viewer-local: use `Asia/Shanghai` with a `06:00` cutoff through shared helpers such as `getAppBusinessDate` in `packages/shared`.

Use shared time helpers for app business dates and UI date defaults. Avoid ad hoc `new Date().toISOString().slice(0, 10)`, which yields a UTC calendar date rather than the app business date.

Scheduled snapshot defaults must derive from scheduled time, not Lambda execution/retry time. The completed snapshot-date convention is defined in [Portfolio Valuation Snapshots](data-model.md#portfolio-valuation-snapshots); the required timezone-aware Scheduler settings and `<aws.scheduler.scheduled-time>` payload are defined in [Scheduled Jobs](deployment.md#scheduled-jobs).

The existing reliability release configured daily snapshot maintenance at 06:30 Shanghai; the main security-price/FX schedules remain Tuesday-Saturday. The local FundRock change prepares a separate daily 20:00 `Pacific/Auckland` NAV-document check, excluding FundRock from the main price batch after independent configuration application. This is a publication check, not intraday/exchange-session polling or a claim of live activation. Catch-up and repair never exceed the completed date derived from the original scheduled time. Manual snapshot dates must be real calendar dates and completed by that same bound. Activation and initial historical catch-up are separately authorized operator work.

## Provider dates

For [observed sessions](specs/2026-12-27-market-sessions-design.md#session-decisions), count missing activity only from regular close plus 30 minutes. Keep 06:10 and 06:30 Asia/Shanghai. Use actual UTC check instants at least 15 minutes apart, even if the initial job ran late. Keep the scheduled business date on retry. In the TEST comparison trial a qualifying pair of histories can establish an inferred closure at 06:10. The 06:30 retry applies to pending comparisons, never to inferred closures.

At an explicitly configured effective date, apply [listed carry](specs/market-data-and-snapshot-recovery.md#formal-snapshot-eligibility) to covered automatic listings. Before that boundary each intervening weekday must meet its own historical rule. Keep the original close date, including across weekend and closure boundaries. A recheck can reopen an inferred date from positive activity without a closing price. A security valuation still requires its own eligible price basis.

For [local market session comparisons](plans/2026-12-27-market-sessions.md#2026-12-27-local-implementation), use the venue date and regular confirmation window even on shortened days. London uses 16:45 Europe/London for comparison only. Validate each UTC observation separately. After that window, verified same-day activity can establish an open day without a closing price. Keep price eligibility independent. Preserve the existing calendar and valuation rules until explicit cutover.

Market-data dates (`price_date`, `rate_date`, and quote dates) are provider/exchange dates. Do not derive them from viewer-local time or confuse acquisition timestamps with the provider date.

See [Market Data Foundation](data-model.md#market-data-foundation) for confirmed closes, published unit prices, explicit estimates, live quote caches, and expected FundRock publication lag. See [investment overview](specs/investment-overview.md#dashboard-composition-and-trends) and the [Dashboard Read API](api.md#dashboard-read-api) for daily-change eligibility and exchange-session mapping. Match provider dates to the app business date without an additional US or UK offset. For example, at 02:30 Shanghai on December 30, December 29 US and UK quotes still count. At 06:00 they stop contributing. A usable valuation price does not automatically qualify as current-day movement.

## Verification

When adding date/time behavior, document new semantics and update focused verification such as `corepack pnpm verify:time-policy`. Run the other affected checks listed in [local testing](local-testing.md#validation), including snapshot/trend checks when applicable. Changing an existing business-date contract requires explicit user authorization under [Project Workflow](operations/project-workflow-procedures.md#client-and-skill-compatibility).

Kernel USF NTA announcement title dates are valuation dates and map to the same Kernel date, including Monday. Publication instants only determine whether the evidence was available at fetch time. Missing dates are never shifted or filled. Historical NZX opening-session mapping remains separate; see [market data](data-model.md#market-data-foundation).

## Authentication instants

Session, temporary-password and rate-window expiry use server UTC instants/epoch seconds, independent of portfolio business dates. A full session lasts twelve hours; temporary credentials last twenty-four hours and restricted sessions at most ten minutes. DynamoDB TTL is asynchronous cleanup, never an authorization check.

## Simplified market availability (local implementation)

[Snapshot recovery](specs/market-data-and-snapshot-recovery.md) adds a reviewed listed-market calendar from 2026-12-20. Match the historical session date directly, as for live US/UK quotes. Check [venue coverage](../packages/shared/src/marketCalendar.ts) by November and review corrections before updating the version. Weekend snapshot classification uses the already-resolved app snapshot date, while live acquisition suppression uses each source market local date. Weekday holidays can leave pending dates; no absence is proof of a holiday. Weekends use as-of closes and current-date ledger activity. Weekday formal dates require correctly dated inputs, including late fund/estimate publications. Historical fallback never chooses a future snapshot; source price dates, requested dates, actual snapshot dates, and acquisition instants remain distinct.

Configured automatic FundRock targets are the scoped exception: an eligible published FundRock NAV may be carried on/before any historical or newer snapshot date. No effective date or audit-only mode restricts that valuation rule. Preserve the actual NAV date; approval to execute historical recalculation remains a separate operator boundary. Adminis receives no weekday carry exemption. The [bounded historical rules](specs/market-data-and-snapshot-recovery.md#formal-snapshot-eligibility) preserve the general listed start date and permit the October 23 Kernel actual NAV only for October 26 after verification of the USF title gap.
