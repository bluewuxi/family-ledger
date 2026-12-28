# Fund classification, investment calendars and price acquisition

**2026-12-26 · Stage F repair design confirmed** · [Issue #160](https://github.com/bluewuxi/family-ledger/issues/160) · [Implementation plan](../plans/2026-12-22-investment-market-calendars.md#stage-f-repair-plan)

The household wants a reliable daily portfolio value even when markets close on different days. A user should be able to see which calendar applies, why a price came from an earlier date and whether a missing price still needs attention.

The design confirmed through December 23 remains the baseline. The [Stage F repair](#stage-f-repair) is required before PROD promotion. Its proposed changes to Kernel sourcing, timing and daily valuation apply only from an approved cutover. The [existing rollout boundary](2026-12-14-market-closures-design.md#rollout-boundary) and [current snapshot contract](market-data-and-snapshot-recovery.md#formal-snapshot-eligibility) remain in force. Both environments activated the repair. The [P6.1 plan](../plans/2026-12-22-investment-market-calendars.md#kernel-replay-repair) addresses revision changes on identical inputs.

## Migration approval for issue 160

The F3.1 design replaces the compressed migration inventory for **new registrations** with the independently verified 40-character Git commit SHA. At F3.0 the TEST record occupied all 4096 bytes. Appending the Foundation migration to that sample produced 4176 bytes. Git already stores the exact approved tree, so the SSM value remains fixed in size as migrations grow. Keep the operator, timestamp, evidence and previous parameter version in the release record. The SHA attests to a reviewed source revision. Only independent database verification establishes what was applied.

- Resolve the approved and target commits locally. Require the approved commit to be the target or its ancestor. Compare their complete `supabase/migrations/` trees directly, including file modes and all nested paths. No merge-base substitution, branch-name approval or migration filtering. The release checkout must match the triggering commit. Reconstruct the approved file hashes from Git and retain the independent comparison against checked-out bytes.
- Missing history, invalid objects, unexpected files, migration differences and Git failures stop publication before backend work. A code-only descendant may reuse the approval. A rebase that loses the approved ancestor needs renewed verification, even if file contents match.
- Existing Brotli and gzip approvals stay readable through complete manifest comparison. Never reinterpret a failed SHA check as a legacy approval. CI has no registration authority. Recheck the migration record under the environment lock. Existing operating procedures coordinate infrastructure changes. Preserve independent infrastructure, delivery, target and runtime gates.
- Keep the existing parameter, ownership, IAM and environment isolation. F3.1 changes only local code, checks and documentation. The [operator procedure](../test-auto-deployment.md#independent-changes) governs any later TEST registration. No other environment is activated by this decision.

## Stage F repair

### One evening job for both funds

Use the NZD unit NAV of the unhedged [Foundation Series US 500 Fund](https://investnow.co.nz/pie-etfs/) (`FS_US_500`) as the sole new reference for [Kernel S&P 500 Unhedged](https://kernelwealth.co.nz/funds/sp-500-unhedged) (`KN_SP500`). Both have unhedged S&P 500 exposure. Fees, distributions and valuation times can differ. Keep Kernel estimates visibly distinct from actual NAVs. The TEST comparison in the [plan](../plans/2026-12-22-investment-market-calendars.md#stage-f-repair-plan) supports this choice but also shows gaps in reference dates.

1. Keep the daily 20:00 `Pacific/Auckland` FundRock job. Retrieve and parse the shared document once, persist each eligible Foundation NAV with its reported date, then derive Kernel estimates from committed US 500 rows in the same invocation. Keep other Foundation outcomes independent. No second download, new schedule, separate Kernel polling or intraday requests.
2. Remove USF acquisition and fallback for the new regime from the morning standard batch, manual refresh and historical gap recovery. Preserve other securities, FX and daily snapshot schedules. NZX may still supply calendar evidence. It supplies no new Kernel price input.
3. Track ingestion and estimation outcomes separately. A failed derivation must preserve successful NAV writes and leave durable work for the next evening run, even with an unchanged document. Recheck pending work against stored inputs independently of new inserts. Report real failures. Identical successful replays create no duplicate estimates, revisions or snapshot work.
4. A manual Kernel actual save remains independent of the evening job. Persist the actual immediately, pair against stored NAVs when possible and reconcile the affected interval without a network call. Resume missing pairs when the exact reference arrives.

### Manual actuals and dated estimates

T is the valuation date. Foundation normally publishes at T+1. Kernel's authenticated dashboard can show the actual NAV **no earlier than T+2** under the joint business calendar. Only an admin enters it manually. The displayed time is indicative. There is no entry deadline, scheduled dashboard access or inference of a missing price from elapsed T+2. A month without entry alone causes no warning, recovery request or blocked snapshot. Estimate availability follows the Foundation observation, independently of T+2.

For each available reference date D from cutover, select the latest effective actual Kernel anchor A on or before D, resolving actual revisions first. Use the same verified NZD FundRock product at A and D. Require exact dates, matching source identity, positive unadjusted actual unit NAVs and unambiguous revisions. Exclude hedged products, buy/sell prices, Adminis substitutions and carried inputs from the ratio.

```text
Kernel estimate(D) = Kernel actual(A) × Foundation NAV(D) ÷ Foundation NAV(A)
```

Use [authoritative arithmetic](../data-model.md#financial-values), rounding once half-up to ten decimal places. Keep actual, manual and transaction protections. Record the calculation version, anchor revision, both reference identities, dates and values, estimate kind and acquisition time. No chaining, interpolation or second currency conversion. Keep the newest actual usable even if unpaired. Missing same-date evidence blocks new estimates in that interval. Never bypass it with an older anchor. A later paired anchor starts a new interval.

### Daily valuation and corrections

For a completed ledger day S, both families use the latest eligible value dated on or before S. Preserve [Foundation eligibility](market-data-and-snapshot-recovery.md#formal-snapshot-eligibility). For Kernel accept a verified actual or valid estimate under the applicable rule, with actual precedence on the same date. Exclude superseded intervals and conflicting winners. Keep each holding's own date. Do not require matching dates across holdings.

- On weekdays, weekends and holidays, ordinary publication delay or a skipped file date permits carry. Retain the original date, source and actual/estimated kind in account and family provenance. Never create a price row for a carried day or present a carried return as fresh daily movement. Use the day's own positions, cash, transactions and required FX.
- A usable carry completes the snapshot without creating a Kernel historical fetch, `HISTORY_UNSUPPORTED` or a retry. Distinguish expected delay from overdue Foundation data, failed processing and unresolved pairing. Surface the latter separately. Missing all eligible prices, unresolved conflicts or required FX still block publication.
- Late NAVs, reference corrections and actual entries change only dependent estimates and completed snapshots from cutover. A corrected anchor denominator can affect its whole interval up to the next actual. A changed valuation can affect later carries and adjacent daily changes. Use revision-checked invalidation and the next normal maintenance run. Never publish a partially refreshed dependency set. No change means no rewrite.

### Identical Kernel replays

An unchanged reconciliation with no dirty marker must return zero and leave the ledger revision, prices, timestamps, evidence, audit and snapshot queue unchanged. PostgreSQL statement triggers fire even for zero rows. Under the existing ledger and state locks, compare eligible estimates with the computed basis and issue only nonempty deletes, updates and inserts. Keep the global revision trigger and all existing guards. Do not skip comparison solely because the stored basis matches. A missing estimate may need repair. Actual, transaction-linked and pre-cutover prices remain protected.

Use function-local UTC and ISO date formatting for stable acquisition timestamps and evidence keys across sessions. Keep the original calendar date and scheduled time policy. A genuine evidence change can leave the rounded price unchanged. Persist its basis and audit without rewriting the price. Clearing a dirty marker remains a real state transition. The guarantee covers reconciliation and excludes normal scheduled job bookkeeping.

### Historical boundary

Freeze the valuation-date boundary separately per environment. TEST candidate **2026-12-24** assumes December 23 remains the last protected valuation. Recheck before activation. If later estimates or completed history would be overwritten, stop and review a later boundary. PROD independently qualified at revision 5718 and activated the same date at P5. Existing gaps before a revised boundary require a separate decision.

Preserve every earlier estimate, actual, anchor, USF observation, pairing, revision and snapshot. Resolve historical reads and replay by dated configuration, including the October 26 USF evidence. Do not globally replace the old mapping, retire old estimates on a new anchor save or start historical catch-up. Read a pre-cutover actual and matching Foundation NAV as calibration evidence only. Clip all resulting writes to the new interval. Reject operations that would change protected history, including backdated entry. Guard late corrections and retries at the write boundary.

Example for the proposed TEST boundary: if December 23 is the last eligible price for each fund, use those values for December 24 and 25 until newer eligible inputs arrive. The final valid legacy estimate may carry unchanged across the boundary without fetching USF or serving as an anchor. A late December 24 NAV can update December 24 and dependent days. If the next NAV is December 29, it cannot fill December 24 or 25. December 23 and the 14 repaired dates remain unchanged.

## Instrument configuration

Use `mutual_fund` (Off-exchange fund) for funds valued from published unit prices or their approved daily estimates. Retire `pie_fund` from the active type list. Listed shares and exchange-traded funds retain `stock` and `etf`. A fund's underlying listing does not turn the fund itself into a listed security.

The user confirmed four `pie_fund` rows and zero `mutual_fund` rows in each of PROD and TEST. Recheck counts and identities per environment before conversion. Under that condition, rename the stored type in place and tighten `instruments_asset_type_check`. Preserve IDs, group memberships, transactions, prices, anchors and snapshot history. No merging of instruments, new PIE flag or tax inference is required. The new type alone cannot identify PIE status for future products.

| Field on `public.instruments` | Storage and default | Meaning |
| --- | --- | --- |
| `underlying_exchange` | Nullable `text`, default NULL | One additional reviewed exchange code for a fund. NULL adds no second calendar. |
| `price_publication_lag` | `smallint NOT NULL DEFAULT 0 CHECK (price_publication_lag >= 0)` | Expected business days from valuation to publication of the instrument's own price. 0 adds no waiting days (T+0), 1 means T+1 and 2 means T+2. Reference feeds keep their own timing. |

These are the only new columns. Keep the instrument identity constraint, `exchange`, `price_source_exchange`, provider symbols and update controls intact. The existing admin instrument form edits the two values. Validate codes and nonnegative whole days on the server. Creation defaults an omitted lag to 0. Partial updates preserve omitted values. Send 0 to reset the lag. Only the underlying exchange can be cleared with null. Reject null, fractional, negative and out-of-range lag values. Reject a second venue on a listed instrument. Legacy records without these fields start with no underlying exchange and zero additional waiting days.

## Calendar selection

Resolve at most two calendars per instrument in the shared calculation. Keep reviewed annual exchange dates and platform mappings in versioned code. Derive the effective rule from the instrument fields without a calendar association table, stored mode or real-time quote switch.

| Mode | Selection | Expected behavior |
| --- | --- | --- |
| Listed security | Resolve the listing through the configured pricing exchange, falling back to the instrument exchange when absent. Check the venue and provider pair. | Use that exchange's full-day closures only. A London or Shanghai ETF tracking US equities still needs a close when its listing trades on a US holiday. |
| Fund with a verified primary calendar | Resolve the fund platform or reference market to its publication calendar. Add the optional underlying venue. Collapse duplicate calendars. | With one calendar follow that market. With two, either full-day closure interrupts normal publication. Count a shared holiday once. |
| Unmapped, manual or disabled target | Retain the existing source and update policy. | No inferred holiday exemption. A shared issuer, feed, currency, region or index does not select a second venue. |

### Listed securities

| Pricing venue | Provider | Examples |
| --- | --- | --- |
| NASDAQ | Yahoo Finance | AMD, QQQM, SMH |
| NYSE_ARCA | Yahoo Finance | VGT, VOO |
| LSE | Yahoo Finance | CNDX.L, SMH.L |
| SZSE | Eastmoney | 159501, 161128 |
| SSE | Eastmoney | 513500 |

Add reviewed SSE coverage independently of SZSE. An unknown venue, conflicting mapping, expired calendar or missing year cannot establish closure. Shortened sessions still require their close. Use venue-local session dates without a second live-quote time shift.

### Combined fund calendars

| Product | Instrument code | Configured source symbol | Underlying exchange | Publication markets |
| --- | --- | --- | --- | --- |
| Foundation Series US 500 | `FS_US_500` | `FS_US_500` | `NYSE_ARCA` | US and NZ |
| Foundation Series NASDAQ 100 | `FS_NASDAQ_100` | `FS_NASDAQ_100` | `NASDAQ` | US and NZ |
| Foundation Series Total World | `FS_TOTAL_WORLD` | `FS_TOTAL_WORLD` | `NYSE_ARCA` | US and NZ |
| Kernel S&P 500 | `KN_SP500` | `USF.NZ` | `NYSE_ARCA` | US and NZ |

These are the initial configuration targets, not a permanent symbol allowlist. Configure only existing, verified rows. Total World participates because the underlying fund is US-listed. Its constituent countries add no calendars. Preserve Foundation's INVESTNOW platform and FundRock source. Resolve the applicable NZ publication calendar separately. Kernel retains its KERNEL platform. USF.NZ in this table identifies the legacy reference only. After cutover resolve the Foundation reference separately from the publication calendar. The user confirmed the underlying codes above for both environments. Verify row identities before applying them. A generic US market label cannot substitute for a verified venue. Do not infer a fund's NZ business-day convention solely from its platform name.

Current configuration alone cannot reproduce earlier settings. Restrict historical exceptions to approved dates and versioned input mappings. Review affected dates before changing an active calendar mapping. If a change would reinterpret past snapshots, preserve the prior rule for replay and require a reviewed effective date before enabling it. Lag changes affect publication expectations and eligible direct-source retries only.

## Actual NAV publication and scheduled acquisition

The user confirmed the following expected publication times. Use `Pacific/Auckland` for both 19:00 expectations, including daylight saving. Keep the clock and zone in the source rules. These are planning estimates. Actual source evidence determines availability.

| Product | Actual NAV expectation | Acquisition under the proposed repair |
| --- | --- | --- |
| Foundation Series US 500, NASDAQ 100 and Total World | Lag 1, T+1 around 19:00 | The daily 20:00 Auckland `fundrock` job checks the shared NAV document. |
| Kernel S&P 500 | Lag 2, dashboard availability from T+2 at the earliest | Manual actual entry only. The 20:00 FundRock job derives estimates when eligible US 500 inputs exist. |

Keep both families out of intraday polling. The joint calendars govern publication planning. The [manual actual rules](#manual-actuals-and-dated-estimates) govern Kernel.

Start from the valuation date T. Count eligible days after T, skipping weekends and full closures in either applicable market. T+0 adds no waiting day. Market close confirmation, source publication times and update permissions still apply. Zero never guarantees a same-day price, enables intraday fund quotes or changes a manual instrument into an automatic target. A time-zone change alone adds no lag day. For US Monday 2026-12-21, expect Foundation on December 22 at 19:00 and Kernel dashboard availability no earlier than December 23 Auckland time. Both retain December 21 as their valuation date. If T is Friday and Monday is closed in either market, the next two jointly open days determine T+1 and T+2. Unknown coverage cannot justify suppressing retrieval. Accept early eligible Foundation releases.

## Price requests

| Path | Rule |
| --- | --- |
| Dashboard, holdings, account detail and their refresh actions | Exclude `mutual_fund` from intraday requests and cached intraday winners. Use the latest eligible stored NAV or approved estimate through the requested date, show its actual date and price kind, and show unavailable when missing. Listed instruments can refresh when their source supports it. |
| Scheduled or admin source acquisition | Use lag only for redundant early checks of directly published prices and their overdue diagnostics. Preserve scheduled FundRock checks, dependent Kernel estimation, late releases, corrections and explicit authorized retrieval. |
| Daily snapshot | Keep the existing bulk lookup for distinct held instruments per ledger date. Apply formal eligibility independently of current display values. Eligible fund carry satisfies the daily requirement. Other missing required inputs stay pending. |
| Historical recovery | Skip verified non-sessions and already satisfied requests. Retain a supported predecessor lookup, genuine gaps, correction checks and failure history. |

Deduplicate equivalent requests within the authorized scope, combine consecutive history ranges for one security where supported and parse a shared FundRock document once. Keep distinct provider, venue, symbol, currency, query kind and date requirements separate. Preserve per-instrument outcomes, retry limits, cache freshness and partial success. Consider native multi-symbol requests or bounded parallel provider work only after capability and workload checks. No new external source or schedule is required.

## Publication and valuation

Keep four dates distinct under the [time policy](../time-policy.md). The ledger date identifies the portfolio, the valuation date identifies the price, the publication instant determines when evidence becomes available and the fetch instant records acquisition. Derive the last completed ledger day from the original event using the 06:00 Asia/Shanghai cutoff (11:00 NZDT or 10:00 NZST). The 06:30 Shanghai snapshot targets the preceding ledger day. Never reuse the dashboard's US/UK daily movement offset to shift a snapshot or fund valuation date again.

1. **Select the actual winner.** Preserve source precedence, currency, symbol, price kind and adjustment checks. An eligible exact-date price wins, including on an expected publication holiday. Never discard a newer disqualifying winner to expose an older convenient row.
2. **Determine what the closure explains.** A closed publication day can delay an earlier valuation. It does not by itself prove that a valuation was skipped. Map each product's US session, NZ publication day and provider valuation label using reviewed source evidence. Missing evidence leaves the ordinary eligibility rule in force. Continue collecting late data and corrections.
3. **Apply the correct price rule.** A listed closure can use only the immediately preceding open session's eligible unadjusted, non-estimated close. Apply [daily fund valuation](#daily-valuation-and-corrections) first where eligible. For other funds with a verified non-valuation day, use the immediately preceding eligible valuation session under its product rule. Walk back across evidenced closures and weekends, including year boundaries. Stop at unknown coverage or a missing required open day.
4. **Rebuild the ledger day.** Use that day's real positions, transactions, cash and required FX with authoritative arithmetic. Preserve existing weekend behavior. Publish only a complete result under the revision guard. Record the actual input date, source, price kind, affected market(s) and rule version for any new closure carry. Keep the ledger date unchanged.

### Source safeguards

- **Foundation.** Preserve the [FundRock as-of rule](../data-model.md#portfolio-valuation-snapshots) and `FUND_NAV_AS_OF` provenance even outside holidays. An Adminis import keeps its identity. Any new narrowly scoped closure treatment for an Adminis winner needs an explicit contract decision before use. Prefer a verified dated input. Never relabel a price or silently extend the FundRock exception.
- **Kernel.** Use the [dated boundary](#historical-boundary). Before cutover retain the existing same-date USF rules, blocked intervals and only the explicit historical exception below. From cutover use the [Foundation ratio](#manual-actuals-and-dated-estimates) and preserve price kind when carrying.
- **Recovery.** Avoid requesting a close for a verified closed session. Seek a missing required predecessor when supported. Preserve outstanding source failures, retry history and newer repair tokens. A zero-work retry says nothing about coverage. Do not suppress real failures or remove pending rows manually.

## Historical scope

The [earlier assessment](../plans/2026-12-14-market-closures-and-currency-allocation.md#historical-candidates-under-review) identified 13 distinct 2026 ledger dates. The following predecessor dates are candidates for comparison. They do not authorize publication.

| Ledger dates in 2026 | Affected calendar or product | Candidate price date |
| --- | --- | --- |
| May 25 | US listings | May 22 |
| June 19 | US listings and SZSE, checked independently | June 18 |
| July 3 | US listings | July 2 |
| August 31 | LSE | August 28 |
| September 7 | US listings | September 4 |
| September 25 | SZSE | September 24 |
| October 1, 2, 5, 6, 7 | SZSE | September 30 |
| October 26 | Kernel S&P 500, NZ closure | October 23 actual anchor |
| November 26 | US listings and Foundation NASDAQ 100, US closure | November 25 closes and NAV |

Keep the 2026-12-20 listed-policy start for all other earlier dates. Scope exceptions to reviewed date and venue or product pairs. Evaluate every other required holding normally. For October 26 confirm that the USF series skipped the valuation. For November 26 establish the actual winning NAV and its eligibility independently of the US closes. Keep any unresolved day visible. Subsequent edits and replays must reproduce approved results.

### Stage A decision for issue 160

The [TEST comparison](../plans/2026-12-22-investment-market-calendars.md#stage-a-implementation-plan) supports a bounded extension of snapshot eligibility. This design supersedes the open historical questions above for local implementation. The existing live rules remain in force until separately reviewed activation. The scope is the 13 distinct ledger dates in the table above. December 22 is an ordinary valuation date with a late USF announcement. Exclude it from this change. No additional fetch, retry schedule, benchmark switch, migration or repair is proposed.

**One decision per held instrument.** Reuse the shared calendar and the valuation price selector. Resolve each account's actual holding, source mapping, currency and winning price at the ledger date before granting any exception. Keep eligible exact-day inputs first. Reject a conflicting, adjusted, ambiguous or superseding disqualifying winner. Never search backwards for a more convenient record. Preserve normal rules for all other inputs, including FX. A partial or unvalued account blocks publication of the date. Apply the same decision to preview, generation and replay, with the same input revision and calendar version. Keep requests for missing real inputs separate from eligibility.

**Listed securities.** Promote only the table's exact venue and date pairs after approval. US means NASDAQ and NYSE_ARCA. June 19 tests the US and SZSE independently. November 26 also needs the separate fund check. Require covered full closure, matching computed predecessor, exact source symbol, unadjusted and non-estimated close from Yahoo Finance for US/LSE or Eastmoney for SZSE. Preserve the actual date in `MARKET_CLOSED_AS_OF`. An absent predecessor stays missing at its true date. Do not extend the exception to SSE, another venue or every day before December 20.

**October 26, KN_SP500.** Require a unique NZD Kernel target mapped to NZX USF.NZ and NYSE_ARCA, the reviewed NZX closure and the [USF announcement sequence](https://api.nzx.com/public/company/USF000000/announcements/2026/all.json). Titles jump from October 23 (482416) to October 27 (482489). The October 23 observation was published on October 27 local time. Use title dates. Require the winning October 23 unadjusted, non-estimated Kernel Anchor price to match the effective actual root for the same instrument, date and exact unit value. Reject a derived estimate, unresolved revision, blocked interval, missing root or contrary announcement. Preserve actual NAV kind, source and October 23 date in the closure notice. Existing pairing safeguards remain intact. No synthetic NTA or October 26 row.

**November 26, FS_NASDAQ_100.** Require a unique active NZD InvestNow target with automatic custom pricing, matching source symbol, NZX and NASDAQ calendars and the November 25 predecessor. Apply ordinary FundRock eligibility first. If the normal winner is the November 25 Adminis (growth series) record with source symbol 195714, permit this one closure only when an independently verified November 25 FundRock record for the same instrument, currency and exact product symbol corroborates it. Both must be actual, unadjusted NAVs and exactly equal under decimal comparison. Reject missing or conflicting evidence, duplicate ambiguous revisions, an intervening winner or revoked source mapping. Keep Adminis as the ordinary selector result. Use the verified equal FundRock record as the closure valuation basis for this pair under the approved Stage A rule. Keep the date pending without that evidence. Pass that same FundRock input to valuation and eligibility and retain the ordinary selection in the audit. Record both roles, the original November 25 date, NAV kind, closure venue and rule version in auditable provenance. Never label the Adminis row as FundRock or extend ordinary FundRock carry to Adminis. The US closes alone cannot clear this date.

**Scope and reversibility.** Use a versioned, finite rule in shared code. Avoid a global effective-date change or manual edits to stored warnings. Validate the above evidence again on each replay against current winners and protected source records. Invalidate the exception on evidence drift and surface a specific blocker. Historical approval grants no rights to mutate prices, anchors, acquisition attempts or the pending queue. Keep automatic writers isolated until the separate recovery gate is satisfied.

### Recovery and acceptance for issue 160

The [recovery plan](../plans/2026-12-22-investment-market-calendars.md#separately-authorized-historical-recovery) tracks the 13 historical dates separately from the December 22 Kernel repair. Stage B is cancelled. TEST completed C, D and E. TEST completed F3.7 and resumed scheduled observation. The approved holiday release decision moves the full scheduled cycle to post-release verification. F4 and P7 may run in parallel. Both remain mandatory for issue closure.

### PROD release criteria

Before publication prove that original inputs are protected and the affected derived values can be reconstructed. Preserve transactions, cash movements, imported records, FX, actual and manual prices, dated observations, anchor lineage, revisions and acquisition attempts. The four reviewed fund classifications and their calendar settings are explicit metadata changes. Preserve IDs, relationships and download switches. Keep all completed historical valuations and their stored warnings unchanged. Capture prior unavailable rows and pending evidence before replacing any approved gaps. A successful recalculation alone does not authorize replacement.

Require a verified restorable backup, a bounded writer-free window, exact per-date previews at one revision and a tested rollback or forward recovery path. A missing reference, unexplained amount change, uncertain write or failure to isolate unrelated history stops the rollout. After activation keep the frozen boundary and repair only affected derived data from proven inputs. Code rollback alone cannot undo database changes. A delayed NAV may extend observation without blocking publication. It cannot prove derivation.

| Stage | Approval boundary and acceptance evidence |
| --- | --- |
| D · Read-only comparison | Evaluate all 13 dates under current and proposed rules at one consistent input revision. Explain each account and family delta, including daily changes, month boundaries, trends and currency conversion. Distinguish missing headers, unavailable results and unchanged dates. Keep unresolved inputs blocked. |
| E · Targeted recovery | After separate authorization, replace only approved, changed snapshots with complete evidence. Preserve original transactions, prices, anchors, exchange rates, dates, sources and failure history. Require 13 available dates, zero pending among those 13 and no unrelated changes. An unchanged replay must produce zero additional writes. |
| F · Scheduled acceptance | Verify one complete normal scheduled cycle per environment after repair, from evening ingestion and derivation through morning FX, prices and snapshots. Require no failures, retries, missing completed dates, pending dates or repeated writes to unchanged history. A final successful retry, dry run or manual replay cannot count. |

Before restoring either writer, check whether its normal recovery path could process deferred or unrelated history. Keep it isolated if that work cannot be excluded within authorization. Record genuine publication delays separately from closures. One successful cycle is sufficient. A failed or incomplete observation leaves acceptance open. Close the issue only after independently documented TEST and subsequently authorized PROD acceptance. This design does not activate either environment.

## Maintenance and visibility

Show the effective rule and its markets on the instrument page. In Data Maintenance, show coverage end, days remaining, version, source link, review date and affected products under [existing access limits](../auth.md#account-scope). Report calendar gaps, expected publication delays, unresolved inputs, scheduled attempts and complete ledger dates separately.

Review next-year coverage from October 1 and start the annual update on November 1. Check official venue notices, exceptional closures and reopenings. Prioritize 2027 SSE and SZSE coverage and extend NZ history for the October candidate. Preserve prior versions and predecessor coverage across years. Where a notice is pending, retain the warning and the strict fallback.

Use the existing coverage read to calculate reminders. At 60, 30 and 7 days remaining show increasing severity with text as well as color. At zero days the last covered day remains valid. After expiry or with no coverage show an explicit gap. A combined rule inherits the most urgent dependency. Review historical impact before activating corrections. No automatic scraping, new scheduler or new market-data subscription is planned.
