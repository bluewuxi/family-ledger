# Verified Fund NAV Eligibility Implementation Plan

> **For agentic workers:** Use the repository-native [workflow](../project-workflow.md#workflow-selection) when implementation is authorized. Preserve task scope and applicable validation/review gates; delegation and delivery require their own authorization.

**Status:** Superseded; withdrawn following the user's scope clarification. No implementation or snapshot recalculation was performed.

**Replacement:** [Manual API backfill scope](../operations/market-data-source-archive.md#manual-api-backfill-scope).

The Adminis inputs are manually obtained evidence for specified historical dates. Preserve their original dates, true provider and audit provenance without introducing special weekday carry eligibility. This decision does not create prices for later dates, change ordinary current/weekend as-of selection, or authorize recalculation. If a later weekday selects an older Adminis row, the existing gate can still leave that snapshot pending; the declined proposal is not a prerequisite to accepting the historical price repairs.

**Goal:** Let an eligible non-listed Foundation Series fund use its latest verified NAV regardless of whether the acquisition channel was FundRock or an approved Adminis backfill, while retaining the actual NAV date and true source.

**Architecture:** Keep the existing fund-configuration policy and price-selection order. Derive a small internal NAV-evidence context from trusted FundRock records or validated existing Adminis price-revision provenance, then evaluate the actual valuation winner against that context. Database reads remain in API/jobs repositories; shared validation/calculations remain pure. Reuse existing audit storage rather than add a schema migration or a provider integration.

**Tech stack:** Existing strict TypeScript, `decimal.js`, Supabase server clients, shared snapshot calculations, and reviewed fixture scripts.

**Spec/contract owners:** [Market data and snapshot recovery](../specs/market-data-and-snapshot-recovery.md), [market data](../data-model.md#market-data-foundation), [snapshot persistence](../data-model.md#portfolio-valuation-snapshots), [investment overview](../specs/investment-overview.md#snapshot-recovery), [time policy](../time-policy.md), [architecture](../architecture.md#code-organization), and [workflow](../operations/project-workflow-procedures.md#client-and-skill-compatibility). This draft proposes a narrow amendment to the current FundRock-provider-only qualification; it does not change those maintained contracts yet.

## Confirmed context and scope

The existing `withSnapshotEligibility` first selects the same newest price used for valuation, then permits weekday NAV carry only when `price.source === 'FundRock'` and the selected row is unadjusted/non-estimated. A newer, correctly labeled Adminis price therefore wins valuation but does not qualify for carry. For example, a November 27 snapshot selecting a verified November 25 Adminis NAV remains pending under the current code.

The authorized [Nasdaq](../releases/2026-11-28-adminis-nasdaq-nav-backfill.md) and [US 500](../releases/2026-11-28-adminis-us500-nav-backfill.md) repairs inserted nine dates each, with all supplied source records and conversion rules retained in `instrument_price_revisions.after_value.provenance`. Their provider remains `Adminis (growth series)`. Those price repairs did not authorize snapshot recalculation or a change to the prospective policy boundary.

Current checkout: `test`, starting HEAD `9192a953fab034da6664e8acb5ec8e074ccd775b`, with the prior FundRock implementation and repair documentation still uncommitted. Future implementation must re-inventory the working tree and review the actual working/index/untracked scope. Root `AGENTS.md`, `packages/shared/AGENTS.md`, `apps/api/AGENTS.md`, `apps/jobs/AGENTS.md`, and `scripts/AGENTS.md` apply to their respective tasks.

## Proposed approach and alternatives

Recommended: validate the already-persisted Adminis operator evidence and pass a compact, internal verified-NAV context to the shared gate. This preserves provenance and needs no migration or financial data rewrite.

Adding `Adminis (growth series)` to a provider-name allowlist alone would also admit unaudited/misclassified rows. Adding a general persisted price-kind/approval framework would require schema, backup and operator work disproportionate to this correction. Neither is included. The recommendation is a planning decision awaiting approval, not a previously approved product contract.

## Global constraints

- Fund identity comes from the existing configured FundRock source symbols (`FS_NASDAQ_100`, `FS_US_500`, `FS_TOTAL_WORLD`) and current instrument IDs, not an editable name or the broad asset type `fund`. Only automatically enabled targets receive the existing exception.
- Preserve `FUNDROCK_NAV_AS_OF_START_DATE = '2026-11-27'`. Ordinary writers retain prior eligibility before that date. `historical_review` remains a pure, explicit simulation option; do not expose it through an ordinary write path.
- Select the actual valuation winner using the existing latest-date/manual/exact/estimated/tie-break ordering, then classify it. Never filter an unsuitable winner away and carry an older verified price instead. Do not introduce provider preference changes.
- Preserve manual/transaction-owned price behavior, disabled/manual-only instruments, estimated/adjusted price protections, other securities/Kernel weekday rules, FX requirements, and pending/missing-input behavior.
- Retain `price_date` as the original NAV date. Keep existing `FUND_NAV_AS_OF.priceDate` notices and account/header propagation; preserve informational treatment in account/monthly views. No new UI or public API fields are planned.
- Keep raw inputs and evidence server-side. No browser-supplied eligibility assertion, service secret, raw source payload, or revision JSON enters ordinary API responses/logs.
- No price/provider relabeling, new Adminis API adapter/login, additional backfill, calendar integration, migration, infrastructure/S3 activation, or automatic historical adoption is included.

## Evidence contract

Introduce `packages/shared/src/publishedFundNav.ts` with pure typed validation and a compact result. Proposed internal interfaces:

```ts
interface SourcePriceRevision {
  id: string;
  instrumentId: string;
  provider: string;
  priceDate: string;
  createdAt: string;
  afterValue: unknown;
}

interface PublishedFundNavEvidence {
  priceRecordId: string;
  instrumentId: string;
  priceDate: string;
  currency: CurrencyCode;
  closePrice: string;
  provider: string;
  sourceSymbol: string | null;
  kind: 'fundrock_published_nav' | 'verified_adminis_growth_series';
  revisionId: string | null;
}

function classifyPublishedFundNav(input: {
  instrument: Instrument;
  price: PriceRecord & { sourceTransactionId: string | null };
  revisions: readonly SourcePriceRevision[];
}): PublishedFundNavEvidence | null;
```

The existing trusted FundRock ingestion path remains eligible with its current source/flags/configuration checks; old FundRock prices must not newly require an archive or audit record that was never collected. Adminis qualification requires matching persisted operator provenance, not the provider label alone:

1. Bind the evidence to the current price row ID, instrument ID, source/provider, source symbol, currency, NAV date, and exact numeric price. Reject transaction-owned, adjusted, estimated, nonpositive, malformed, or mismatched evidence. Re-read the current row when building context; do not accept an old proof for a replaced row.
2. Require the recorded authorized-operator-backfill origin and the supported conversion version `adminis-growth-10000-nav-4dp-v1`, divisor `10000`, four places, half-up rounding, and preserved local-date semantics. Accept the two recorded excerpt-origin variants without inventing an original HTTP acquisition time.
3. Locate the applicable original source row in the retained source records; validate its positive decimal string, NZD currency/flags, unique source date, matching `sourceRow`, and `+13:00` local date. Recompute the approved four-place NAV with Decimal and compare exact numeric values, not JavaScript floats or textual padding.
4. Keep original fund names as audit evidence, but do not make future eligibility depend on the mutable instrument display/legal name. The persisted instrument/price bindings carry the approved association.
5. Keep the US 500 endpoint/security ID unknown. Their absence does not invalidate the already-reviewed import; do not substitute Nasdaq security 195714. Preserve all existing source fields unchanged.
6. Retain the recorded source SHA-256 as an artifact reference. It hashes the original normalized local source file, whose object-key order is not preserved by JSONB. Do not falsely recompute that byte checksum with `JSON.stringify` of JSONB or require an operator-local file at runtime. Runtime qualification verifies the per-row binding and decimal derivation described above.
7. Consider applicable revisions for the selected price record in deterministic revision order. A later applicable retirement, conflicting update, invalid provenance, or ambiguous verification must not be bypassed by finding an older favorable proof. No matching proof means no carry exemption; a database read failure is a dependency failure, not permission to assume verification.

Add a required internal `verifiedFundNavs: readonly PublishedFundNavEvidence[]` context to `withSnapshotEligibility`; callers with no applicable evidence pass an empty array. Making the field required lets typechecking identify missed writers/fixtures. Missing context at runtime grants no new carry exemption; do not retain a hidden provider-name fallback in the gate. Evidence must match the selected row's full identity/value, including source symbol, before granting carry. Keep this separate from public `PriceRecord`/request DTOs; it is constructed by trusted server loaders and offline audit adapters only. The classifier requires current transaction ownership explicitly because the public `PriceRecord` does not contain that field; absence of ownership data must not be interpreted as null. Existing FundRock fixtures receive evidence derived from their configured current unowned price/flags, without requiring historical audit/archive records. Plain exact-date prices retain existing eligibility without requiring carry evidence. Keep new shared modules pure and avoid adding runtime import cycles through the package barrel.

## Task 1: Reproduce the failure and implement the shared policy

**Files:** create `packages/shared/src/publishedFundNav.ts`; modify `packages/shared/src/index.ts`, `packages/shared/src/snapshotAvailability.ts`, `scripts/verify-snapshot-availability.ts`, and `scripts/verify-portfolio-snapshot-calculation.ts`.

**Interfaces:** the classifier above consumes current instrument/price plus mapped revisions and returns compact evidence. `withSnapshotEligibility` consumes that evidence alongside its existing inputs; its valuation/warning output contract stays unchanged.

- [ ] Add a synthetic regression: enabled configured fund, older FundRock NAV on November 13, verified Adminis NAV on November 25, snapshot November 27. Observe the current pending result; the intended result is ready with the Adminis value and `FUND_NAV_AS_OF.priceDate = '2026-11-25'`.
- [ ] Implement classification and winner-bound carry qualification without changing selection order or date boundary. Reuse Decimal and existing fund identity logic; export the new pure contracts.
- [ ] Cover the evidence and policy matrix below before proceeding. Existing FundRock and exact-date behavior must remain green.

## Task 2: Supply the same evidence to every server snapshot writer

**Files:** modify `apps/api/src/repositories/priceRepository.ts`, `apps/jobs/src/repositories/portfolioSnapshotRepository.ts`, `apps/api/src/services/snapshotRecalculationService.ts`, `apps/api/src/services/atomicTransactionWriteService.ts`, and `apps/jobs/src/services/portfolioSnapshotGenerationService.ts`. Add focused server repository helpers in those existing layers if needed; do not put database access in shared calculations.

**Interface:** each server layer supplies `loadPublishedFundNavEvidence(instruments: readonly Instrument[], prices: readonly PriceRecord[]): Promise<PublishedFundNavEvidence[]>`. Its bounded repository reads obtain the current candidate price rows including `source_transaction_id`, plus relevant `SourcePriceRevision[]`; the shared classifier builds the context. Both layers must use the same mapped contracts and pure validator. Current-row ownership stays private rather than being appended to public price DTOs.

- [ ] Add fake-repository fixtures that fail when verified Adminis context is omitted from job generation, standalone API recalculation, or atomic transaction planning.
- [ ] Load current ownership/value bindings for the relevant configured-fund candidate price IDs, and relevant Adminis revisions only, within the already-authorized held instrument IDs and required dates. Batch reads and paginate existing audit rows; avoid per-holding/per-date queries, unbounded history scans, or unrelated audit reads. Reject a stale current-row binding rather than attach its proof to a different supplied valuation row. No cross-request evidence cache is needed.
- [ ] Build evidence after each path's effective price set is finalized. Atomic transaction planning must remove replaced transaction-owned prices first; an in-memory manual candidate must never inherit evidence from a removed row.
- [ ] Preserve revision/CAS publication, existing ledger coordination, pending work, fair/bounded catch-up, retry signaling, account scope and sanitized dependency errors. Do not introduce a new write path, source acquisition, or global-history calculation during a read.
- [ ] Verify no public request/response DTO or raw audit exposure was added. Repository read failures and missing evidence remain distinct.

## Task 3: Align offline audit and focused verification

**Files:** modify `scripts/kernel-nta-repair-model.ts`, `scripts/fundrock-snapshot-audit-model.ts`, and existing snapshot/market-data fixture scripts as needed. Inspect `scripts/prepare-fundrock-snapshot-recovery.ts` for adapter compatibility. Update `scripts/verification/registry-data.json` or `tsconfig.verification.json` only when new helper coverage requires it.

**Interfaces:** map `instrument_price_revisions` from an existing exported ledger into `SourcePriceRevision[]` and explicitly map current price-row transaction ownership, then call the same classifier and eligibility gate as runtime. Preserve the default prospective calculation option and explicit `historical_review` simulation.

- [ ] Add fixtures proving equivalent API/job/offline results for identical prices, revisions, account scope and dates, including both recorded Adminis provenance shapes.
- [ ] Add a stale-proof regression: change the current price ID/value or append a superseding invalid revision; carry must not remain verified.
- [ ] Use synthetic inputs for the complete suite. An optional separately requested audit may read existing ignored exports offline; do not invoke live audit, repair, backfill or snapshot jobs as an implementation test.
- [ ] Review changed verification entry points/imports/effects and maintain fingerprint coverage as required by the runner. Do not bypass a stale effect audit or automatically refresh all fingerprints.

## Acceptance matrix

| Input / scenario | Required result |
| --- | --- |
| Verified Adminis winner dated November 25; November 27 weekday snapshot | Carry approved, actual date retained in account/header notice; monetary winner unchanged |
| Same Adminis label without audit proof, incomplete/mismatched proof, duplicate source dates, invalid amount/currency/flags or conversion | No new carry exemption |
| A writer omits the new context, or passes no matching evidence | Typecheck catches omitted arguments; runtime never infers carry permission, while exact-date eligibility remains unchanged |
| Source amount ending in `...503150...`, divided by 10,000 | Correct half-up boundary result; no binary-float arithmetic |
| Current value text `2.1880000000` versus derived `2.1880` | Numerically equal; padding does not reject valid evidence |
| US 500 proof with null endpoint/security ID; JSONB key order changed; instrument renamed | Valid bound evidence still qualifies; unknown fields remain unknown |
| Price ID/instrument/date/currency/value/provider/source-symbol mismatch or superseded proof | Evidence rejected; no stale or cross-fund reuse |
| Current transaction ownership missing or non-null despite an older unowned audit row | No new carry exemption; audit history cannot override current ownership |
| Selected manual/transaction-owned, adjusted or estimated row above an older verified NAV | Preserve actual winner and existing eligibility; never silently choose the older NAV |
| A newer eligible FundRock NAV follows an older Adminis row; same-date competing providers | Existing date/tie ordering wins; no source-specific priority override |
| Missing all prices, future-dated price only, or required FX absent | Pending/unavailable; no future or partial valuation |
| Ordinary weekday before November 27 versus explicit historical-review simulation | Keep ordinary historical boundary; simulation alone may show proposed carry |
| Disabled/manual-only target, listed ETF/stock, Kernel, unrelated fund or zero holding | Existing policy unchanged; no broad asset-type/provider-name exemption |
| Weekend, exact-date Adminis NAV, existing FundRock-only history | Existing behavior and date provenance preserved |
| API, jobs, atomic transaction plan and offline audit receive identical inputs | Same selected price, eligibility, amount and informational notice |
| Evidence query fails or returns unrelated/hidden-instrument rows | Sanitized dependency error or excluded rows; no assumed verification/raw payload exposure |

## Task 4: Update contracts and finish implementation verification when authorized

**Files:** update relevant sections of `docs/data-model.md`, `docs/specs/market-data-and-snapshot-recovery.md`, `docs/specs/investment-overview.md`, `docs/api.md`, `docs/architecture.md`, `docs/time-policy.md`, `docs/operations/market-data-source-archive.md`, and `docs/local-testing.md`; link dated implementation evidence from `docs/README.md` and this plan. Update roadmap status only if its actual completion/acceptance state changes. Keep prior dated repair reports historical; link the later compatibility resolution rather than rewriting their findings.

- [ ] Document that the scoped fund policy consumes verified NAV evidence while true acquisition channels remain auditable. Record no schema/backfill/provider rewrite and no historical authorization expansion. Preserve warning/API shapes.
- [ ] Inspect recommendations with `corepack pnpm verify:checks -- plan --changed`, then run `corepack pnpm verify:checks -- run --profile core` plus reviewed affected checks, including `verify:snapshot-availability`, `verify:portfolio-snapshots`, `verify:snapshot-catchup`, and relevant transaction/source/backup fixtures. Inspect current classifications before selecting commands.
- [ ] Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm verify:docs`, and `git diff --check`. Report blocked checks explicitly. If backup/DB procedures actually change, add their separately isolated checks; no migration/restore test against TEST is implied.
- [ ] Perform scoped review across the prior uncommitted baseline and relevant new files. Report implementation, deployment, historical execution and visual acceptance separately. No frontend change is planned; if implementation requires UI/display behavior changes, follow the existing acceptance requirements rather than assuming a waiver.

## Authorization and completion boundaries

This request creates the plan and its documentation link only. No product code, fixture code, financial data, snapshot, scheduler, AWS resource, credential, or source record is changed by planning. Documentation consistency/link/diff review is appropriate now; executable checks above belong to later authorized implementation.

Future implementation authorization permits local code/tests/contracts only. It does not authorize commit/push/deployment, historical snapshot publication, watermark clearing, S3 configuration, further price repair, or live operational probes. Preserve the existing November 27 prospective boundary; code deployment is not permission to adopt broader rules for earlier dates. Any later historical recalculation needs a fresh read-only manifest using the new classifier, completed-date bounds, exact input/backup verification, explicit reviewed-date authorization, and the existing guarded publication procedure.

Success for implementation means verified Adminis and established FundRock NAVs receive consistent scoped carry eligibility, with actual dates and true sources preserved, and all exclusion/regression cases passing. It does not mean failed snapshots have been repaired or that S3 archival/application deployment is complete.
