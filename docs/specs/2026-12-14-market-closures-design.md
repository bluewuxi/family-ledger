# Market closures and complete daily snapshots

**Status:** Approved on 2026-12-14 for prospective use from 2026-12-20. [Implementation plan and PROD observations](../plans/2026-12-14-market-closures-and-currency-allocation.md). Earlier dates retain the original rules. No historical publication has been authorized.

## Product outcome

A family member can tell which day a portfolio represents and which prices came from an earlier market session. An operator can distinguish a scheduled run that succeeded, an expected closure, an outstanding source issue and a complete ledger day. Each has a separate count and date basis.

The baseline [snapshot policy](market-data-and-snapshot-recovery.md#formal-snapshot-eligibility) handles weekends and eligible FundRock NAVs. Every other automatically priced weekday position still needs its own eligible dated input. A single national holiday list would miss cross-market closures and conceal missing prices on open venues. Use reviewed exchange calendars bundled with the shared calculation. This costs a yearly review and a code release for corrections, with no new service, runtime feed, scraper or database table.

## Decisions

### MD-CALENDAR-001

Maintain explicit full-day closures by pricing venue and local session date for the configured markets. Each calendar carries its coverage interval, official source, review date and version. Start with [Nasdaq](https://www.nasdaq.com/market-activity/stock-market-holiday-schedule), [NYSE Arca](https://www.nyse.com/trade/hours-calendars), [SZSE](https://www.szse.cn/disclosure/notice/general/t20251222_618087.html), [LSE](https://www.londonstockexchange.com/en/resources/markets-products/business-days) and [NZX](https://www.nzx.com/announcements/463713). Require a reviewed calendar before extending to other venues such as HKEX. Validate real dates, unique keys, complete coverage declarations and cross-year predecessor searches. Review the coming year by November, flag uncovered active markets and expiring coverage in the existing operator diagnostics, and revisit exceptional closure or reopening notices. Retain older versions as evidence.

Resolve the provider exchange from trusted instrument configuration. Match the historical price date required for the snapshot, without a second US/UK live-session shift. Currency, domicile, underlying index, public holidays alone, stale quotes, missing rows, acquisition reasons and transport errors cannot establish closure. A shortened session still needs a close. Unmapped venues, contradictory evidence and uncovered years keep the ordinary strict weekday gate. Preserve weekend treatment and [scheduled completion semantics](../time-policy.md#app-business-dates).

### MD-VALUE-001

For every required nonzero holding, first apply existing winner precedence, currency, source eligibility and adjustment checks. A valid exact-date price wins. For a covered closed weekday with no such price, accept only the eligible close from the immediately preceding open session of that venue. Walk back over verified closures and weekends only. Stop on unknown coverage, a missing open day or an invalid winner. Never skip a newer disqualifying winner to find a convenient older value. Keep manual and disabled sources under their existing rules.

Reconstruct that day's actual holdings, linked cash, transactions and as-of valuation FX. Keep exact transaction-date FX requirements. Require every input for publication, including those of open markets. Preserve the current behavior for missing comparison closes. Never clone a snapshot, insert a synthetic price, shift a later observation backwards or alter daily movement. Publish through the [existing revision guard](../data-model.md#portfolio-valuation-snapshots). Apply identical rules in jobs, transaction plans, recalculations, simulations and recovery.

- **Kernel.** Reserve a separate opt-in for verified NZX closures of the USF reference series. Require evidence the reference has no valuation for the closed session. Use the prior open date's valid actual anchor or valid version-2 derived estimate with its original kind. Preserve winning-root and pairing protections. Never generate an NTA or bypass a blocked estimate interval. An exact actual remains eligible independently of pairing.
- **FundRock and Adminis.** Keep the [current NAV boundary](../operations/market-data-source-archive.md#manual-api-backfill-scope). A US closure alone establishes nothing about NZ fund publication. For November 26 seek eligible dated evidence first. If none exists, keep the date pending. Any exception for the November 25 Adminis winner requires an explicit new decision covering provenance and repeatable recalculation. The [withdrawn proposal](../plans/2026-11-28-verified-fund-nav-eligibility.md) stays withdrawn.

### MD-STATUS-001

Record a scoped informational `MARKET_CLOSED_AS_OF` notice in existing account warning JSON with instrument, venue, snapshot date, actual price date, price kind and calendar version. Deduplicate on replay. Show the actual dates in both languages in snapshot details and relevant monthly boundaries. Preserve the existing `FUND_NAV_AS_OF` notice. A valid closure snapshot is an exact ledger date. A [fallback read](market-data-and-snapshot-recovery.md#reads-and-reports) carries the prior ledger and its actual date. Keep those visibly distinct for reports and [currency history](2026-12-14-currency-allocation-design.md#fx-history-001).

Avoid creating new retrieval work for dates known to have no session. If the required previous close is missing, expose the missing open session for recovery. For mixed blockers, retain all genuine pending reasons. Preserve historical acquisition attempts, source revisions, manual prices and failed runs. Distinguish expected non-trading requests from unresolved open sessions in diagnostics, including already published days. Never report a retrieved price simply because the snapshot is usable. Suppress obsolete probes only for verified closures under the approved policy. Reassess on a corrected calendar or a later actual input. No blanket status updates.

Report the latest scheduled event and attempts, completed-through target, latest available date, earliest unresolved date, counts of available, pending and other invalid/missing dates, plus source gaps separately. Partition completed calendar dates once, giving pending priority over invalidated headers. A conflicting available/pending state fails reconciliation. Keep global diagnostics restricted under [account scope](../auth.md#account-scope). A retry with no work cannot establish complete history. Keep real failed-run signaling, bounded fair recovery, original event time and newer repair tokens.

## Acceptance examples

| Rule | Input | Expected outcome |
| --- | --- | --- |
| MD-CALENDAR-001 | US and Shenzhen closed June 19, another venue open | Check both calendars independently. A missing open-market price still blocks the date. |
| MD-CALENDAR-001 | [NZX December 24 versus December 25](https://announcements.nzx.com/attachment/482895.pdf), 2026 | Require the shortened session's own input on the 24th. The 25th can use the 24th only under the applicable approved series rule. |
| MD-VALUE-001 | Shenzhen October 1–7, 2026, with a cash deposit on October 5 | Use the September 30 close for closed weekdays, include the deposit only from October 5. Missing September 30 blocks weekday carry. October 8 needs its own close. |
| MD-VALUE-001 | October 26 Kernel, November 26 US and NZ fund, December 11 late NTA | Separate reference decision, remaining NAV blocker and normal publication lag respectively. None permits a fabricated row. |
| MD-STATUS-001 | Correction arrives after publication or a calendar is amended | Produce a dated impact diff, re-evaluate under revision protection and retain the audit trail. A changed input cannot clear a newer repair token. |
| MD-STATUS-001 | Hidden account, incomplete month, missing FX or no predecessor | Never disclose hidden instruments. Preserve scoped fallback, unavailable values and existing monthly reconciliation limits. |

## Rollout boundary

Apply prospective coverage from 2026-12-20 inclusive. Kernel stays on its existing exact weekday rule pending separate reference evidence and opt-in. Until a specific historical scope is approved, the policy must leave earlier dates under existing rules even when scheduled retries, transaction edits or historical tools revisit them. Use the same versioned eligibility decision for every writer. Treat enabling earlier dates as a live repair effect because the next normal run can write them. Coordinate that change with the reviewed repair window and all writers. Keep the approved historical decisions reproducible on future recalculation. Release alone cannot authorize a catch-up, historical exception, change of schedule or data mutation.
