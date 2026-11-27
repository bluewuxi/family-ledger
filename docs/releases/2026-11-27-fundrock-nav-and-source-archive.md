# FundRock NAV Compatibility, Evidence Archive, and Snapshot Audit

Subsequent operator work: the separately authorized [November 28 Adminis Nasdaq NAV backfill](2026-11-28-adminis-nasdaq-nav-backfill.md) applied nine dates with provenance and no snapshot recalculation. The status below records the earlier implementation/audit boundary; source-archive infrastructure and application deployment remain unperformed.

Subsequent local correction: [date-independent FundRock NAV eligibility](2026-11-28-fundrock-nav-date-limit-fix.md) supersedes the prospective gate described below. Valuation eligibility is no longer tied to historical execution authorization; no new historical recalculation was performed by that correction.

Status: local implementation, final validation, independent review and read-only audit complete. Commit, push, deployment, AWS configuration application/registration, historical NAV backfill, and snapshot recalculation have not been requested. The user approved the [plan](../plans/2026-11-27-fundrock-date-parsing-and-source-archive.md), daily source-document handling, rolling 90-day retention, and FundRock as-of snapshot eligibility on November 27. Final verification completed after the Auckland calendar advanced to November 28; the audit input window remains May 22-November 26.

## Local scope

- Parse `M/D/YY` explicitly as 2000-2099 while retaining four-digit/ISO formats and calendar/future-date validation.
- Process one shared daily-at-most NAV document for enabled funds; preserve per-fund dates/results. Deduplicate raw bytes in S3 and retain separate observations with rolling 90-day evidence.
- Prepare a private S3 bucket, scoped jobs permissions, and daily 20:00 Auckland source-only schedule locally. These independent infrastructure/configuration changes are not live.
- The new FundRock snapshot rule is prospective from November 27, preserving strict legacy eligibility for the reserved earlier backlog in normal writers. The actual selected record must be an unadjusted/non-estimated FundRock NAV; manual precedence and disabled-target behavior remain intact. `FUND_NAV_AS_OF` informational notices retain actual `priceDate` in account/header warning JSON. Monthly health ignores routine carry and retains both boundary dates; generic account remediation panels exclude these notices. No migration or existing-record rewrite is performed.
- Other sources keep current eligibility rules. Missing weekday prices are not automatically identified as holidays; no trading calendar is included.

## Read-only TEST audit

A repeatable-read read-only export and local simulation covered May 22-November 26, 2026: 189 completed dates. Exact inputs/simulations remain in ignored `.local/fundrock-implementation/snapshot-audit-2026-11-27.json` (SHA-256 `e48b278ff006aa5e4add9ed4e8ce51c68169bf6dd31d99d840735c6a7d1149b0`). This is private evidence, not repair authorization.

After review, the same original export was resimulated offline with explicit historical-policy selection and actual source-record checks. Final private manifest: `.local/fundrock-implementation/snapshot-audit-final.json`, SHA-256 `78693ffd49d31bd7d2fbc006d53058d69eed99fdb283ec9b7d7c3010a649a0a4`, including calculation-file hashes. Counts/dates below were unchanged. No additional live mutation or historical publication occurred.

| Classification | Dates |
| --- | ---: |
| Published and numerically consistent | 165 |
| Computable under FundRock as-of rule; review before rebuilding | 11 |
| Still missing other required source inputs | 13 |

Newly eligible dates: June 1, July 10, November 6, November 16-20, and November 23-25. The eight November 16-25 outage-period dates currently rely on stored November 13 NAVs, not recovered official history. June 1 uses May 29; July 10 uses July 9; November 6 uses November 5. No values were written.

Remaining blockers: May 25, June 19, July 3, August 31, September 7/25, October 1/2/5/6/7/26, and November 26. They concern US securities, SMH.L, A-share instruments, or Kernel; no valuation-FX currencies are missing in this audit. These are missing-input observations, not asserted public holidays. The export contains 351 failed snapshot job records; retries/batches mean this is not 351 distinct missing dates.

## Validation and acceptance

Focused parser and snapshot checks were observed failing before implementation, then passing. Archive fixtures cover shared fetching, raw identity, observations, HTTP/transport/storage failure, partial fund results, exact gzip/hash round trips, concurrent create, retention renewal, UTC rollover, and expiry-race recreation. Handler/deployment fixtures cover source scopes and prepared infrastructure.

Independent review identified and corrected mandatory-archive behavior without bucket listing, bounded 409/412/delete races, prospective historical gating, actual valuation-source provenance, independent per-fund writes/deferred correction reporting, acquisition-time capture, and informational monthly/account presentation. Focused regressions were observed failing and then passing. Re-review confirmed the material fixes; a legacy adjusted-price fallback and disabled-target regression were also corrected before final validation.

| Final verification | Result |
| --- | --- |
| `corepack pnpm lint` | Passed |
| `corepack pnpm typecheck` | Passed, including new archive/audit tooling |
| `corepack pnpm build` | Passed for shared, API, jobs, and web |
| Reviewed `verify:checks` core profile | 15 checks passed |
| Explicit reviewed focused selection | 15 checks passed: FundRock provider/ingestion, stock/ETF ingestion, source archive, snapshot availability/catchup, price recovery/acquisition/correction, account detail, monthly summary, Phase 3 bilingual copy/client/state and raw resources |
| `corepack pnpm sam:validate` | Basic template validation passed; no live application |
| `corepack pnpm verify:docs` and `git diff --check` | Passed |

Change-based planning conservatively reported unmapped implementation paths and blocked live/operator/disposable-DB entries; explicit affected fixture selection and manual contract review covered this task. No blocked live/operator check was bypassed, no shared mutation was used as a test, and no database schema was changed. Detailed local logs remain ignored under `.local/fundrock-implementation/`.

Deployment: not requested; no live S3 retention/new schedule claimed. Historical repair: not authorized/executed. Visual acceptance: pending for the added provenance notice; synthetic bilingual checks do not constitute authenticated visual acceptance.
