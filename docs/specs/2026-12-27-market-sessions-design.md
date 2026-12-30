# Observed market sessions and valuation on missing prices

**Status** — Design confirmed on 2026-12-27. [Issue #161](https://github.com/bluewuxi/family-ledger/issues/161) · [Implementation plan](../plans/2026-12-27-market-sessions.md). The December 30 revision covers scheduled TEST comparisons only. Financial activation remains pending.

## Decision and boundary

Replace annual holiday maintenance with observed sessions for six venues. Use Yahoo Finance and Eastmoney to answer whether trading occurred on a completed venue date. Keep the existing weekend rule, venue identities, local time zones and close confirmation windows. Store the evidence so a later replay can explain both the original decision and any correction.

The [current snapshot rules](market-data-and-snapshot-recovery.md#formal-snapshot-eligibility), [calendar and fund decisions](2026-12-22-investment-market-calendars-design.md) and [time policy](../time-policy.md) remain in force until a separately approved effective date per environment. Preserve the old calendars, versions, dated exceptions and prior mappings for earlier dates. This design does not reopen historical repairs or change the acceptance scope of [#160](https://github.com/bluewuxi/family-ledger/issues/160).

The household needs completed valuations more than advance holiday forecasts. Two existing providers remove six annual notice parsers and a recurring release. The cost is persistent evidence, follow-up checks and occasional administrator review. Both providers could share upstream failures. An inferred holiday remains reversible. No monthly calendar job, paid feed, trading halt crawler, new service or direct NZ equity integration is required.

## Evidence by venue

| Venue | Benchmark | Primary | Secondary | Session time zone |
| --- | --- | --- | --- | --- |
| NASDAQ | Nasdaq Composite | Yahoo `^IXIC` | Eastmoney `100.NDX` | America/New_York |
| NYSE_ARCA | S&P 500 proxy | Yahoo `^GSPC` | Eastmoney `100.SPX` | America/New_York |
| LSE | FTSE 100 | Yahoo `^FTSE` | Eastmoney `100.FTSE` | Europe/London |
| NZX | S&P/NZX 50 Gross | Eastmoney `100.NZ50` | Yahoo `^NZ50` | Pacific/Auckland |
| SSE | Shanghai Composite | Eastmoney `1.000001` | Yahoo `000001.SS` | Asia/Shanghai |
| SZSE | Shenzhen Component | Eastmoney `0.399001` | Yahoo `399001.SZ` | Asia/Shanghai |

Resolve by configured pricing venue and provider symbol. Keep benchmarks outside holdings and `instrument_prices`. Validate identity, date, expected currency and source conventions. After the regular confirmation window, a positive finite open, high, low, close or trading volume in a verified daily record establishes activity. A close is optional for session evidence. Reject empty placeholders, carried data and invalid values. Preserve dates with activity but no close separately. Such evidence supplies no valuation price. Use unadjusted daily data. For Eastmoney use the explicit K-line date and ordered fields, never the UTC date of a last-update timestamp. Apply the exchange time zone to Yahoo timestamps and collapse identical duplicates. Contradictory duplicates require review. Match historical dates directly without the live US/UK quote shift.

An unchanged close still proves a dated bar. Price equality between providers is unnecessary. For example, on 2026-12-23 the NZX samples had different closing levels but agreed on the date. This design does not validate benchmark performance or authorize substituting an index for a holding. S&P 500 activity alone cannot resolve an Arca-specific incident. Check a venue-listed control such as SPY or direct venue evidence if disputed. Keep the two US venue keys separate.

## Session decisions

### TEST history comparison approved December 30

Scheduled `comparison-v1` checks evaluate a lower-cost inference against the annual calendar. Keep financial decisions on the existing calendar. Stop when a valid primary bar proves trading. Otherwise fetch the secondary, including after failure or invalid history. A valid target bar on either feed wins. Retain weekend and disputed Arca safeguards. Without positive evidence, an outage, invalid response, completely empty history or missing predecessor leaves the weekday pending.

Request the preceding open date through the target in one range per feed. Require activity on the same predecessor on both feeds and no subsequent activity through the target. Use the stored open day first and the reviewed legacy opening only for initial seeding with observed activity. A dated partial bar counts. Do not compare index levels. Once the regular close plus 30 minutes has passed, one qualifying pair permits `CLOSED` by `DUAL_SOURCE_INFERRED` on the first check. Do not wait for the 06:30 retry window to confirm a closure. Retain real cache indicators for analysis. Neither independent publication nor freshness is certified. Shared delays can still produce a false closure.

Only pending comparisons need a scheduled retry. Once a comparison is inferred closed, do not enqueue overlap checks or attempt automatic corrections. Record disagreements with the legacy calendar for evaluation. No comparison updates prices, carry, fund timing or snapshots.

### Financial activation requirements

Treat HTTP cache metadata as a veto on negative evidence only. Reject a reused response, a response dated before its request, or uncertain cache metadata. A current Date with Age zero or a revalidation directive still needs independent upstream freshness and completeness evidence. Neither different response bodies nor separate hosts prove independent upstream publication. A verified positive bar remains usable.

Evaluate a date only after its local close confirmation window. Retain the [app cutoff and scheduled event date](../time-policy.md) separately. Use the normal full-session cutoff even on abbreviated days. For offline comparison use 16:45 Europe/London. Verify provider lag before activation. Future or still-open dates cannot supply negative evidence. Weekends follow the existing weekend policy. Escalate credible contradictory trading evidence.

| Evidence for a completed weekday | Decision |
| --- | --- |
| Valid primary bar for the target date | `OPEN`. Skip the secondary in the ordinary path. |
| Primary absent or unavailable, secondary has that date | `OPEN`. Record any primary failure separately. |
| Both lack the date but a listed holding has verified same-date trading activity on that venue | `OPEN`. Investigate the benchmark gap. |
| Two healthy histories omit the date on first observation | `PENDING`. Schedule a delayed check through existing maintenance. |
| Both still omit the date and all safeguards below hold | `CLOSED` with reason `DUAL_SOURCE_INFERRED`. |
| Only one usable absence, freshness unproven or confirmation still due | `PENDING`. Retry within bounds. |
| Both requests fail, identity is invalid or evidence is irreconcilable | `ERROR`. Surface the cause and retry or request review. |

For an Arca-specific dispute, allow an earlier proxy decision to return to pending for a venue control. Preserve actual venue trades against automatic downgrades. Require two successful source-specific histories on **both** observations. Each must cover the requested range, include the last verified open predecessor and pass freshness and integrity checks. For negative evidence only, assume 30 minutes of publication delay after the regular venue close, even on shortened days. This is a planning allowance, not a measured service guarantee. Keep the existing confirmation window for positive activity. Require at least 15 elapsed minutes between actual observation instants and distinct, independently verified source observations for each feed. A retry, request ID or new local timestamp cannot establish cache freshness. A prior verified close can precede several consecutive holidays. Keep the intervening dates accountable. A missing predecessor, stale feed, empty payload, truncation, outage, rate limit or parsing failure cannot establish closure. Seed the first predecessor from reviewed legacy coverage and an observed bar. If inconclusive, keep the day pending until corroborated by later history or administrator review.

Only actual trading evidence qualifies. Exclude unconfirmed quotes, carried prices, fund publications, stale repeats stamped with a retrieval date and synthetic estimates. A later verified trade supersedes an inferred closure. Contrary evidence against an administrator or official decision raises a conflict for review. Preserve competing evidence. Unresolved venue status cannot justify blanket carry or presumed suspension. Exact eligible prices remain usable independently. Block only valuations still missing a required input.

Keep inferred closures eligible for venue checks even when every security request is suppressed or the venue is used only for fund timing. During subsequent scheduled maintenance, overlap successful index history windows with recent inferred dates. Include each such date through at least the next verified open session and its follow-up review. If coverage still fails, retain a visible unresolved recheck rather than silently dropping it from the window. A late valid bar changes the inferred date to open, reopens affected security requests, withdraws unsupported closure carry and revisits dependent fund expectations. Apply the same correction path to older evidence discovered later.

## Listed securities

Apply to automatically priced, exchange-traded stocks and ETFs, including a LOF only when configured as such a listing. Retain existing eligibility for inactive instruments, manual prices, FX and non-listed funds. Use one decision for availability, calculation, recovery and provenance.

| Situation | Snapshot treatment |
| --- | --- |
| Eligible exact close | Use it first, including after intraday resumption. A partial quote cannot substitute. |
| Weekend or closed venue | Preserve weekend handling or carry through verified closures with `MARKET_CLOSED_AS_OF` for weekday closures. |
| Open venue, successful security lookup with no daily close | Default to presumed full-day suspension. Publish with `INSTRUMENT_ASSUMED_SUSPENDED_AS_OF`. |
| Confirmed suspension | Carry with `INSTRUMENT_SUSPENDED_AS_OF`. Suppress redundant recovery for confirmed dates and keep checking for resumption. |
| Open venue, transport or parsing failure | Retry first. Once bounded retries are exhausted, allow a visibly provisional valuation with `PRICE_SOURCE_UNAVAILABLE_AS_OF`. Keep recovery outstanding. Never count the outage as a suspension. |
| No valid prior close, unresolved price or mapping conflict, unsafe corporate action or missing required FX | Withhold affected publication and show the blocker. Escalate delisting or an unresolved split rather than extending stale quotes. |

Use the last eligible unadjusted, non-estimated close of the same security, source, symbol and currency. Walk back only through justified gaps. A holiday after a suspension retains the original close and the intervening reasons. Never skip an unresolved earlier gap or use a future price. No carry creates a price row. Use the snapshot day's quantities, transactions, cash and FX. Never repeat a prior daily return. Keep provisional and presumed states visible in account and family results, including affected monthly reporting.

Count consecutive missing **open sessions**. Recheck silently on days 1–2, show a maintenance reminder on days 3–5 and request administrator review from day 6. Weekends and closures neither add to nor reset the count. An exact close ends the streak. A confirmed range has explicit bounds and can be revoked. Revisit unresolved dates through bounded recovery even after trading resumes.

For example, a close of 10 on March 1 can support March 2–4 while missing. If March 2 later closes at 10.50, revalue March 2–4 from that observation. An exact March 5 close of 11 takes precedence. Include dependent return comparisons at the boundary. A real trade during a confirmed suspension requires conflict review.

## Fund publication

Keep [fund mappings and publication conventions](2026-12-22-investment-market-calendars-design.md#actual-nav-publication-and-scheduled-acquisition). T is the valuation date. Count qualifying dates strictly after T using the same local date label across NZX and the configured underlying venue. Deduplicate identical venues. A closure on either venue skips the day once. Count an abbreviated open session. Where an unknown session could change the answer, defer the precise date and overdue alert. Zero lag adds no waiting days.

| Product | Joint sessions | Expectation and acquisition |
| --- | --- | --- |
| Foundation US 500 and Total World | NZX and NYSE_ARCA | T+1 around 19:00 Auckland, daily FundRock document check at 20:00 |
| Foundation NASDAQ 100 | NZX and NASDAQ | Same Foundation rule |
| Kernel S&P 500 actual | NZX and NYSE_ARCA | Dashboard availability no earlier than T+2. Admin entry only, no entry deadline. |

At 19:00 Auckland the US session with the same date may not have begun. Always check FundRock at 20:00 Pacific/Auckland, including weekends, without waiting for that session. Accept verified NAVs on their real dates even if the schedule is unresolved. Show the lag and waiting state until the date is established. Evaluate Foundation lateness only after the joint due date is known and the existing grace window has elapsed. Never turn missing manual Kernel entry into a deadline or acquisition request.

For T = 2026-12-24, if December 25 and the weekend are closed and NZX is closed on December 28, joint openings on December 29 and 30 give T+1 and T+2. The NAV date stays December 24. An absent new file can be normal. Preserve eligible FundRock and Kernel carry, actual versus estimated labels, same-date Foundation US 500 derivation, protected anchor history and idempotent retries. Preserve strict Adminis and FX rules. Never let the lag alone authorize carry or manufacture NAVs.

## Persistence and correction

Use PostgreSQL `market_sessions` with one current decision per `(exchange, session_date)`. Keep status, method, primary and secondary outcomes, requested bounds, observed dates, predecessor, checked and confirmed instants, revision and rule version. Retain immutable decision history, mapping identity, sanitized evidence and administrator reason and actor. Store instrument-specific gaps and bounded confirmations separately from venue status. Reuse existing recovery and warning storage where it preserves this information. No independent halt management subsystem is needed.

Read a consistent revision per calculation. Atomically guard changes against stale writers, record the evidence revision in snapshot provenance and enqueue affected post-cutover work through existing revision-guarded maintenance. Recompute session dependencies, carried dates, joint expectations, account and family totals and affected reports. Reopen suppressed requests where necessary. If a correction removes the only eligible basis, invalidate affected results until resolved. Identical evidence may advance check time without advancing the financial revision or enqueueing duplicate work. Store true price date, snapshot date, venue, source, reason and actual or estimated kind. Preserve [authoritative arithmetic](../data-model.md#financial-values), [snapshot consistency](../data-model.md#portfolio-valuation-snapshots) and [backup and restore](../operations/backup-restore.md) including revisions and pending work.

## Operations and presentation

Reuse [scheduled jobs](../deployment.md#scheduled-jobs). Collect once per venue and target date in the 06:10 Shanghai Tuesday–Saturday batch. Recheck pending sessions in the existing 06:30 Shanghai maintenance window. If the first observation was late, defer until at least 15 minutes have elapsed. Leave unresolved dates pending for later maintenance. Do not create another schedule. The 06:30 daily snapshot consumes available decisions and can leave unresolved inputs pending for catch-up. Do not block other venues or mutate state from valuation reads. Continue the separate FundRock invocation. Retire annual expiry reminders and calendar review only after acceptance.

Replace the expiry panel with market status, source outcomes, check times, history and inferred versus confirmed labels. Show consecutive missing sessions, price basis, retry status, fund lag, publication state and actual NAV date. Provide admin actions for one or all venue checks, dated corrections with impact preview, security retries and confirmation or revocation. Enforce [server permissions](../auth.md#enforcement) on every action. Full viewers get sanitized read-only diagnostics. Preserve selected-account restrictions and scoped warnings. Follow [API](../api.md), [investment presentation](investment-overview.md) and [UI guidelines](../frontend-guidelines.md).

The [acceptance matrix](../plans/2026-12-27-market-sessions.md#acceptance-matrix) covers known observations and failure modes. Historical bars alone cannot prove live latency, provider independence, or that an absent security actually halted.
