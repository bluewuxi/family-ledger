# Phase 4 design for spending import context lookup

**Status:** Approved 2026-12-14. Implemented locally as an optional [read-only lookup](../local-testing.md#spending-import-context-lookup) before editing.

**Baseline:** `test` at `1cc5ce5a938f632435a81716ae272242d996a351` from [issue #155](https://github.com/bluewuxi/family-ledger/issues/155). [CI #103](https://github.com/bluewuxi/family-ledger/actions/runs/49160745928) completed successfully, including automatic TEST publication. See the [implementation plan](../plans/2026-12-14-spending-context-lookup.md).

## Problem and recommendation

A contributor investigating a BNZ date can start from the [DATE rule](spending.md#spend-date-001) or the parser. Before making an edit, they need to locate the governing text, the other relevant source, and the assertion that distinguishes a transaction date from its processed date. Today they can search the [catalog](../../scripts/verification/features.json), follow its check ID into the [registry](../../scripts/verification/registry-data.json) and search for the assertion marker.

The [Phase 3 comparison](../plans/2026-12-14-spending-verification-planner.md#comparison-results) reached 12 rules through 25 associations across 11 source paths. It resolved six formerly unmapped examples while preserving the ordinary recommendations. On the clean baseline, `corepack pnpm verify:checks -- plan --changed` exited 0 with empty checks, matches, unresolved paths and diagnostics. That is the intended result for an empty diff. The baseline [CLI](../../scripts/verification/cli.ts) had no way to ask the same question from a known rule before a file changes.

The [pilot design](2026-12-14-spec-driven-spending-pilot-design.md#evidence-and-design-choices) left context commands and broader expansion for later decisions. The verification CLI adds one optional `context` mode for spending imports only. A person or coding client can make a single validated lookup from a clean checkout. The cost is one more CLI contract and its regression tests. The TEST release establishes that the previous tooling ran successfully. It supplies no measurement of everyday lookup effort or demand for another domain.

| Alternative | Trade-off |
| --- | --- |
| Continue with file search | Lowest maintenance. Retain this as the fallback and compare it with the lookup. It requires joining several files by hand. |
| Add hypothetical files to `plan` | Reuses path matching but mixes prospective work with actual Git changes. A rule-only question still lacks a direct entry point. |
| Add a second domain or client-specific commands | Introduces new mappings or client maintenance before we know whether the lookup is useful. Defer until a concrete task demonstrates a gap. |

## Interface

Run from the repository root with exactly one selector.

```powershell
corepack pnpm verify:checks -- context --feature spending-import
corepack pnpm verify:checks -- context --requirement SPEND-DATE-001
corepack pnpm verify:checks -- context --source apps/api/src/services/spendingCsvParser.ts
```

- `--feature` returns all rules for the exact catalog feature ID. `--requirement` returns one exact, case-sensitive active ID. An HTML fragment or retired ID is not a selector.
- `--source` matches an exact repository-relative primary source. Accept Windows separators by converting backslashes to slashes before canonical path checks. Keep case significant. No basename search, prefix matching, globs, URLs, absolute paths, private paths or traversal. Never open or enumerate a user-supplied path. Compare the normalized value only against validated catalog strings.
- Return each matching rule once, including its complete primary source list. A parser query includes AMOUNT, DATE and PARSE. A DATE query includes the parser and validator without pulling in every rule associated with the validator. Do not expand through shared sources or checks.
- Accept the existing `--json` flag as an optional explicit request for the same JSON output. Reject repeated selectors, missing values, positional arguments, unknown options and combinations with `--changed`, `--base`, `--profile`, `--check` or `--task`. Preserve the grammar and output of all existing modes.

## Result contract

Emit one versioned JSON document on CLI stdout. The package manager can print its own banner. This example shows the complete payload for the DATE query.

```json
{
  "version": 1,
  "mode": "context",
  "feature": "spending-import",
  "contracts": [
    "docs/api.md#spending-api",
    "docs/auth.md#enforcement",
    "docs/data-model.md#spending-imports",
    "docs/time-policy.md#instants-and-calendar-dates",
    "docs/frontend-guidelines.md#workspace-composition-and-workflows"
  ],
  "requirements": [
    {
      "id": "SPEND-DATE-001",
      "spec": "docs/specs/spending.md#spend-date-001",
      "sources": [
        "apps/api/src/services/spendingCsvParser.ts",
        "apps/api/src/services/spendingValidation.ts"
      ],
      "checks": ["verify:spending"]
    }
  ],
  "checks": [
    {
      "id": "verify:spending",
      "effect": "local-fixture",
      "entryPoints": ["scripts/verify-spending.ts"]
    }
  ],
  "diagnostics": []
}
```

Sort requirements and the unique referenced check records by ordinal ID. Keep contracts, sources, per-rule check IDs and entry points in owner order. Derive the specification fragment with the same convention as [Phase 3](2026-12-14-spending-verification-planner-design.md#matching-and-output). Include `manual` on a rule exactly when supplied. Resolve check records from the same validated registry. Expose only the three check fields shown.

Use a marker such as `// Covers: SPEND-DATE-001` to locate a relevant assertion group. Search the spec and fixture for the exact behavior and review what the assertions establish. In the [Phase 5 evaluation](../plans/2026-12-14-spending-pilot-evaluation.md#evaluation-record), the PARSE marker identified decoding assertions. The record-number checks appeared elsewhere in the same file.

[CHOICE](spending.md#spend-choice-001) has empty check arrays and its [manual interaction procedure](../local-testing.md#isolated-import-and-drawer-acceptance). [PREVIEW](spending.md#spend-preview-001) returns both local and disposable database references. [UNDO](spending.md#spend-undo-001) returns only the disposable database reference. [RECOVERY](spending.md#spend-recovery-001) keeps its standalone file ID intact. No check is launched or marked passed, and a database reference remains blocked from runner execution.

## Failure and safety boundaries

1. Parse the selector before loading repository data. On valid syntax, use the same registry and audit gates as path planning, then [validate the complete pilot](../../scripts/verification/features.ts) once. Use that typed result for the lookup. An unrelated broken rule still invalidates the catalog. Never refresh a fingerprint or downgrade a failure to a partial result.
2. Exit 0 only for a validated nonempty result. Exit 2 for invalid input, an unknown or unmapped key, invalid registry, stale audit, unreadable input or invalid feature. Return the same envelope with `feature: null`, empty contracts, requirements and checks, and a nonempty diagnostics array. Use fixed codes `usage`, `no-match`, `registry` or `feature` and a short corrective message. Do not reflect raw arguments, arbitrary file contents, exception text, environment values or stack traces. Direct users to the existing registry or documentation diagnostics where appropriate.
3. Limit effects to the existing offline validation reads and output. Registry checks still fingerprint their reviewed inputs. The lookup adds no source-content extraction, Git discovery, network or provider call, check execution, subprocess, cache, task record or generated file. Return references only. Keep check commands, role or execution grants, private data and proof of acceptance out of the result.
4. Follow the [project bootstrap](../project-workflow.md#shared-task-bootstrap) and applicable instructions independently. The lookup does not establish that a contract was read. Preserve the [verification entry point](../local-testing.md#verification-entry-point), conservative planning, current audit and evidence requirements, mandatory checks, review gates and [repository/client ownership](../operations/coding-environment.md#repository-and-client-ownership). A stale audit after editing can block lookup. Use manual reading until the review is reconciled.

## Adoption decision

Keep the lookup optional. The [comparison](../plans/2026-12-14-spending-context-lookup.md#evaluation-and-stop-conditions) resolved all three questions with one query each and preserved manual, local and disposable evidence distinctions. The five contracts apply to the feature as a whole. Contributors still need to read the relevant sections and inspect the assertions. Broader adoption needs separate evidence from genuine tasks and a separate decision.

Phase 4 introduced no product, UI, financial, date, access, SQL, catalog schema, workflow enforcement, hosted CI or deployment changes. The [shared Start procedure](../operations/project-workflow-procedures.md#start) now suggests the lookup only for spending import sources. It never runs automatically.
