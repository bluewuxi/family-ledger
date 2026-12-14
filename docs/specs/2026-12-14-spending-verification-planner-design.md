# Phase 3 design for spending import verification planning

**Status:** Approved 2026-12-14 for implementation and local verification.

**Baseline:** `fcb1e44` on `codex/spec-driven-spending-plan`. See the [pilot results](../plans/2026-12-14-spec-driven-spending-pilot.md#local-observations) and [Phase 3 implementation plan](../plans/2026-12-14-spending-verification-planner.md).

## Decision

Use the validated [catalog](../../scripts/verification/features.json) to enrich `verify:checks -- plan --changed` and `plan --base <ref>` for exact spending import source paths. Preserve all recommendations from the [existing selector](../../scripts/verification/selection.ts). Resolve an otherwise unmapped path only when the entire pilot validates and the path has an exact source match. Keep the core checks already recommended for that path.

For example, a change to `apps/api/src/services/spendingCsvParser.ts` at the baseline yields 15 core checks and an unresolved path. The enriched plan keeps those checks, adds `verify:spending` once and links [DATE](spending.md#spend-date-001), [PARSE](spending.md#spend-parse-001) and [AMOUNT](spending.md#spend-amount-001). This makes the missing parser evidence visible without claiming that every downstream consumer has been found.

The [pilot](2026-12-14-spec-driven-spending-pilot-design.md#catalog-and-authority) showed that reverse lookup works and a rename needs an accompanying catalog edit. A second path index or filename heuristics would cost more to maintain. Replacing fallback with only mapped checks could miss dependencies. An advisory appendix alone would leave the parser unresolved. The union improves discovery but can increase check counts. Measure relevance and unresolved paths, with no promised runtime savings.

## Matching and output

1. Keep [Git discovery](../../scripts/verification/cli-git.ts) unchanged. Collect the working tree, index and untracked paths, plus merge-base changes when requested. Preserve both rename endpoints. Run ordinary selection first, including explicit IDs, profiles, domains, entry points, baseline commands and fallback reasons.
2. Only for path-based planning, validate the registry and obtain typed data from the same offline validation pass used by [documentation checks](../../scripts/verification/features.ts). Reuse path safety, maintained fragments, declarations and fixture checks. Share the twelve-ID inventory guard with the pilot regression test so coordinated deletion cannot silently narrow planning. Read the catalog once. Never load a changed path as code or read arbitrary files from Git output.
3. Match the existing slash-normalized Git path against each requirement's `sources` using case-sensitive equality. A source may match several rules, and each match matters. A shared DTO retains broad selection. Changes only to a spec, related contract, fixture, catalog or planner continue through their existing routes. Do not infer source matches from directories, filenames, imports, headings or check IDs.
4. Append missing check records from the registry once per ID. Add a distinct reason per path, rule and check even for a previously selected check. Preserve existing reasons and order. Derive `blockedChecks` from the complete union by existing effect rules. Remove only exact validated matches from `unmappedPaths`. A manual-only match resolves relevance and keeps the existing fallback, with a visible manual procedure and no invented command.
5. Keep version 1 and its fields. Add an optional `featureMatches` array to path-based plan JSON, empty for no matches. Emit one row per distinct path and rule, sorted by path then ID using ordinal comparison. Each row contains `path`, `feature`, `id`, `spec` with the lowercased ID fragment, `contracts`, `checks` as registry IDs, and `manual` only when present. Preserve catalog array order. Sort new reasons and check additions by first occurrence in this traversal. Do not duplicate source text, results or command definitions in rows.

Example row for a manual interaction, with the feature's five maintained contracts shown in full.

```json
{
  "path": "apps/web/src/pages/SpendingImportPage.tsx",
  "feature": "spending-import",
  "id": "SPEND-CHOICE-001",
  "spec": "docs/specs/spending.md#spend-choice-001",
  "contracts": [
    "docs/api.md#spending-api",
    "docs/auth.md#enforcement",
    "docs/data-model.md#spending-imports",
    "docs/time-policy.md#instants-and-calendar-dates",
    "docs/frontend-guidelines.md#workspace-composition-and-workflows"
  ],
  "checks": [],
  "manual": "docs/local-testing.md#isolated-import-and-drawer-acceptance"
}
```

### Presenting matched checks

The [Issue #155 follow-up](../plans/2026-12-14-spending-pilot-evaluation.md#workflow-and-planner-follow-up) adds a summary to version 1 path plans only when `featureMatches` is nonempty. The [presentation step](../../scripts/verification/selection.ts) places `checkGroups` after `version`, followed by `featureMatches` and the full plan.

| Group | Contents |
| --- | --- |
| `checkGroups.catalog` | Check IDs referenced by matched rules, split into `local` and `blocked`, plus unique `manual` procedure links |
| `checkGroups.fallback` | All remaining selected IDs, split into `local` and `blocked`, including checks selected explicitly or for other paths |

Each ID appears once in the summary, in plan order within its list. A parser edit puts `verify:spending` in the catalog group even when another path already selected it. A manual-only match still shows its procedure. A fixture-only edit has no summary. The full check records, reasons, blocked list, baseline commands and exit rules stay unchanged. Follow the [execution guidance](../local-testing.md#planning-and-running-checks) for both groups.

## Failure and authority

Follow the [verification entry point](../local-testing.md#verification-entry-point). An invalid registry, stale audit, unreadable catalog, missing rule, unsafe path, stale reference or invalid marker disables the entire enrichment for that plan. Return the ordinary plan where available, empty matches, sanitized diagnostics and exit 2. A registry failure takes precedence over further catalog reads. Missing bases and invalid arguments retain their existing failure behavior. Do not echo raw JSON, file contents or exception stacks.

With valid metadata, unmatched paths retain existing treatment. A mixed parser and unknown-file change shows the parser matches, keeps the unknown path unresolved and exits 2. A deleted source with a stale mapping fails validation. After a rename and catalog correction the new path can match, while the removed path still receives ordinary selection and may remain unresolved. Never silently suppress an old path.

A valid plan with no unresolved paths or diagnostics exits 0 even when it identifies disposable database checks. This means recommendation generation succeeded. It conveys no execution or acceptance result. A real edit to an audited source can still require effect review before a clean plan is possible. Keep registry validation and the [runner](../../scripts/verification/runner.ts) independent of the new matching logic. No changes to list, pathless plans, run, profiles, evidence currency, CI, deployment, product rules or data permissions. No new dependencies, CLI options or additional domains.

## Evaluation

Compare baseline and enriched plans on identical synthetic inputs and the real registry. Require all twelve IDs to be reachable, all expected check and manual relationships visible, zero lost baseline checks, and zero newly resolved unknown paths. Report added check IDs, unresolved paths and any misleading links per example in the [plan](../plans/2026-12-14-spending-verification-planner.md#acceptance-and-review). Review one rename and one change that touches several rules. Decide on expansion separately under the [maintenance-cost guidance](../project-workflow.md#benefit-and-maintenance-cost).
