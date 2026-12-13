# Specification cleanup and spending import traceability design

**Status:** Approved for Phases 1 and 2 on 2026-12-14. Product behavior remains unchanged.

**Date:** 2026-12-14 (Pacific/Auckland)

**Scope:** Phase 1 cleans up maintained specifications. Phase 2 pilots requirement traceability for spending imports.

**Companion:** [Implementation plan](../plans/2026-12-14-spec-driven-spending-pilot.md)

## Outcome and boundaries

A contributor with a text editor and Git should be able to answer three questions from the checkout. Which rule governs a change? Where is it implemented? What evidence would distinguish correct behavior from a regression? Start with a real example. A BNZ transaction dated `01/02/26` must stay on 1 February 2026 even when the processed date differs. Today the [rule](spending.md#character-encodings-and-dates), [parser](../../apps/api/src/services/spendingCsvParser.ts) and [assertion](../../scripts/verify-spending.ts) exist separately. The pilot makes that relationship explicit and checks that the references resolve.

Both phases preserve existing behavior, including exact decimal arithmetic, transaction dates, account scope, source privacy, commit identity and recovery. No application, database, deployment, client configuration or permission changes are proposed. All examples are synthetic. Keep bank records, original documents, signed URLs, credentials and operational evidence out of the catalog.

The [project workflow](../project-workflow.md#workflow-selection) continues to select risk, review and delivery. A simple correction can cite an existing rule. A behavior change requires agreement on the new outcome and an update to the maintained owner. This proposal adds no mandatory design ceremony for routine changes.

## Evidence and design choices

At the inspected `test` baseline `3d972a3`, the [path selector](../../scripts/verification/selection.ts) returned the 15 core checks and an unresolved path for `apps/api/src/services/spendingCsvParser.ts`. The [registry](../../scripts/verification/registry-data.json) classifies `verify:spending` and `verify:spending-db` correctly by effect, but lists only the testing runbook as their contract. The registry also contains a standalone recovery fixture whose ID is easy to overlook. This makes spending imports a useful pilot with local, database and manual evidence.

| Decision | Benefit and cost |
| --- | --- |
| Keep English Markdown as the behavior owner and add stable IDs only to selected rules | Reviewers can see examples beside the rule. Reordering sections does not break IDs. Someone must maintain an ID when a rule splits or retires. |
| Keep one small JSON catalog under `scripts/verification/` | Exact paths and existing check IDs work across clients without plugins, YAML conventions or an extra service. Renames need an accompanying catalog edit. Scanning imports would still miss SQL, RPCs and dynamically bundled client fixtures. |
| Check catalog references inside existing documentation verification | Reuses local tooling and fixture infrastructure. Extending the checker costs an effect review and code validation. A tag beside an assertion remains subject to semantic review. |
| Start with a bounded set of examples | Exposes missing evidence without making a repository-wide coverage claim. General planner changes, context commands, client adapters, broad specification linting and hosted CI policy belong to later phases. |

## Phase 1 — restore clear ownership

The [spending](spending.md#account-visibility), [education reserve](education-reserve.md#account-visibility) and [investment overview](investment-overview.md#account-visibility) sections say that account visibility awaits migration and deployment. The [API](../api.md#account-visibility-and-management), [architecture](../architecture.md#account-visibility-boundary) and [roadmap](../roadmap.md#account-visibility-deployed-to-test) record TEST delivery and reference the [later isolated rollout](../deployment.md#current-isolated-deployments). Remove the stale qualification in all three places. Keep the domain-specific scope guarantees and link to the current owner. A dated rollout does not prove fresh browser acceptance or present live state.

| Owner | Editing decision |
| --- | --- |
| [Maintained product specifications](../README.md#maintained-sources) | State observable behavior, exclusions, invariants, boundary examples and repeatable acceptance. Preserve existing headings used by links. |
| [API](../api.md#spending-api), [auth](../auth.md#enforcement), [data model](../data-model.md#spending-imports), [time policy](../time-policy.md#instants-and-calendar-dates) | Keep DTOs, authorization, persistence and date conventions in their respective owners. Link the relevant section. Escalate substantive disagreement before changing behavior. |
| [Roadmap](../roadmap.md), [deployment](../deployment.md), [release evidence](../releases/2026-11-01-account-visibility-validation.md) | Keep outstanding acceptance, operational status and dated observations distinct. Retain historical links where helpful. Preserve limitations such as unobserved bank-specific workflows. |
| Dated designs, plans and decisions | Preserve proposals, rationale and historical execution. The [documentation map](../README.md) identifies maintained exceptions such as the workflow design. A filename or approval alone cannot supersede a contract. |

Add concise conventions to the maintained-sources section of `docs/README.md`. Use a short pattern in place of a compulsory new template file. Identify scope and exclusions, link owners, state the rule, give a distinguishing example or failure case, and identify verification and its limits. Keep current source paths and check mappings in the catalog for participating features. Other features can keep their existing conventions.

For the three touched specifications, inspect surrounding status paragraphs too. Keep durable compatibility and integrity rules. Separate historical migration instructions from recurring acceptance, particularly the empty-table cutover in [spending](spending.md#verification-and-release). Preserve the original safety conditions and point to the [historical plan](../plans/spending-import-plan.md) and [database lifecycle](../deployment.md#launch-and-database-lifecycle). Never present that cutover as a prerequisite for ordinary verification. Preserve dated evidence and any unresolved acceptance before removing a duplicate status statement. Limit the cleanup to these passages.

## Phase 2 — spending import pilot

### Contract format

Place a line containing only `<a id="spend-date-001"></a>` immediately before the governing paragraph and start that paragraph with `**SPEND-DATE-001**`. Use the same pattern for each pilot rule. Keep the existing section heading and its fragment. Replace the corresponding sentence in place so the document has one normative statement. A compact example follows.

```markdown
<a id="spend-date-001"></a>
**SPEND-DATE-001** Interpret BNZ transaction dates as DD/MM/YY in 2000–2099.
Use the calendar date without timezone conversion. For 01/02/26 processed
on 02/02/26, store 2026-02-01. Reject 31/02/26 as an invalid date.
```

Use `SPEND-<AREA>-NNN` for this feature with uppercase ASCII letters and a three-digit sequence beginning at 001 per area. IDs stay stable through moves and wording changes. Keep the ID when clarifying the same obligation. For a split or materially replaced obligation, assign new IDs as needed, record the replacement in the change plan and retire obsolete active mappings together. Never recycle an ID. Consult history before assigning a new number. Examples in proposals, fenced blocks, plans and release records never declare active rules.

### Pilot requirements and evidence

The twelve pilot IDs below cover a deliberate subset. They summarize existing behavior for review. [Spending](spending.md)(spending.md) owns the rules. Use the indicated section and existing code as the starting point. Inspect actual assertions before attaching a tag. No check result is claimed here.

| ID and owner | Acceptance example | Implementation and evidence |
| --- | --- | --- |
| SPEND-DATE-001 · [Dates](spending.md#character-encodings-and-dates) | Use the BNZ example above. Check the calendar century at 00 and 99. | `bankDate` and `dateValue`. Parser fixture covers the ordinary and invalid cases. Add missing boundaries. |
| SPEND-PARSE-001 · [Formats](spending.md#character-encodings-and-dates) | Different plausible decodings require explicit selection. An invalid byte sequence cannot silently become repaired text. | `decodeBankCsv`. Inspect ambiguous and strict decoding assertions in the parser fixture. |
| SPEND-AMOUNT-001 · [Amounts](spending.md#classification-and-exact-totals) | CCB debit income 10.25 stays positive, expense 15 becomes negative. A CCB credit purchase booked at 23.10 becomes decimal string `-23.1`. BNZ keeps its signed amount. | `parseBankCsv` and amount validation. Exercise each format with exact strings. Preserve existing classification rules. |
| SPEND-PREVIEW-001 · [Import safety](spending.md#import-safety) | A preview inserts zero transactions. One malformed record blocks confirmation of the whole file even if other rows are valid. | `previewCsv`, `commitCsv` and `set_spending_preview`. Check the API rejection before copy/commit and the database row count independently. |
| SPEND-VERSION-001 · [Source files](spending.md#files-permissions-and-retention) | Read and copy the exact uploaded version. Failed retention copy leaves the transaction commit call count at zero. | Import service with injected storage and RPC doubles. No real storage access. |
| SPEND-DUP-001 · [Import safety](spending.md#import-safety) | A retained overlap needs explicit approval. Legitimate identical rows within one file remain distinct. A repeated committed file hash for the same account is rejected despite row approval. | `commit_spending_import` and database overlap, multiplicity and file-hash cases. Distinguish repeat file from retry of one batch. |
| SPEND-COMMIT-001 · [Import safety](spending.md#import-safety) | An incomplete set of decisions inserts nothing. Repeating a committed token and identical choices returns the same batch with unchanged row count. Different choices fail. | Import service and `commit_spending_import`. API shape checks and disposable database retry tests cover different boundaries. |
| SPEND-CANCEL-001 · [Cancellation](spending.md#account-suffixes-cancellation-and-pagination-2026-10-01) | Repeated cancellation succeeds for a cancelled batch. A cancel/commit race ends either committed with the selected rows or cancelled with none. Late preview cannot revive it. | `cancel_spending_import`, `set_spending_preview` and import service. Database race and local cancelled-batch checks. |
| SPEND-UNDO-001 · [Import safety](spending.md#import-safety) | An edited surviving row requires confirmation. Confirmed undo leaves manual entries and other batches intact. | `undo_spending_import` and database isolation assertions. |
| SPEND-RECOVERY-001 · [Workspace](spending.md#statement-import-workspace) | A lost response triggers a status read. A committed result ends recovery after one write. An inconclusive read retains the original error. Never replay automatically. | `commitStatementWithRecovery` and standalone recovery fixture. The helper test cannot establish the rendered retry interaction. |
| SPEND-CHOICE-001 · [Workspace](spending.md#statement-import-workspace) | A duplicate candidate begins skipped. Keeping it requires approval. An uncertain result freezes choices and only an explicit retry can reuse the original token and decisions. | `SpendingImportWorkspace`, import page and client. Manual interaction evidence outstanding unless an equivalent isolated interaction check is demonstrated. |
| SPEND-ACCESS-001 · [Permissions](spending.md#files-permissions-and-retention) | Even a viewer with all-account scope receives 403 on original CSV and attachment GETs. No signed URL is issued. | `spendingRoutes.ts` checks role after ordinary GET authorization. Add synthetic denials for both real path shapes. The existing unknown-path verb test alone cannot prove this. |

The pilot excludes report aggregation, chart interactions, all bank-specific classification variants, attachment lifecycle beyond the named checks and other domains. Untagged existing requirements still apply. A missing test is a coverage gap. An observed behavior conflict requires a separate decision under [workflow selection](../project-workflow.md#workflow-selection).

### Catalog and authority

The [offline index](../../scripts/verification/features.json) covers one feature. This extract illustrates one of the twelve records. The shipped pilot must contain all twelve.

```json
{
  "version": 1,
  "features": [
    {
      "id": "spending-import",
      "spec": "docs/specs/spending.md",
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
          "sources": [
            "apps/api/src/services/spendingCsvParser.ts",
            "apps/api/src/services/spendingValidation.ts"
          ],
          "checks": ["verify:spending"]
        }
      ]
    }
  ]
}
```

- Require exactly the shown fields and types, plus an optional `manual` field on a requirement. Use unique nonempty arrays except that `checks` may be empty when `manual` is supplied. The manual field is a maintained document fragment, such as `docs/local-testing.md#spending-imports-local`. The spec provides the observable criteria. Hybrid coverage can use both.
- Feature IDs are lowercase ASCII words separated by hyphens. Requirement IDs are unique across the catalog. Use canonical repository-relative paths with forward slashes. Each feature owns a single maintained spec for this version. Use exact files for the primary implementation of each rule. Multiple rules may share a source. A file match establishes relevance only. The catalog makes no assertion of exhaustive dependency coverage.
- The spec fragment is the lowercased requirement ID. `contracts` lists related maintained section links for the feature. The registry retains command definitions, file-only IDs, reviewed effects, inputs, timeouts and profiles. Add the spending spec to the governing contract paths of the spending API/parser and database checks, retaining their testing runbook. Keep registry paths fragment-free.
- Store a standalone `// Covers: SPEND-DATE-001` comment beside the relevant assertion group in a registered fixture entry point. For each check-to-ID pair, use one such marker in its entry points. A group may have several lines for distinct requirements. The marker identifies where to read. Only an actual run supplies an outcome.
- No command strings, permissions, environment names, check results, copied normative prose, client settings or private source material belong in the index. Derive reverse lookups by filtering the arrays. Avoid a second index. An agent can start at an anchor, find the JSON row, inspect source paths and resolve check IDs in the registry using ordinary file tools.

### Integrity and failure behavior

Use the existing [documentation CLI](../../scripts/verification/docs-cli.ts) to combine documentation diagnostics with a small offline validator. Pass the repository root, parsed policy and registry explicitly. Keep `checkDocumentation` independently callable for existing scratch fixtures. Read JSON as data, validate unknown input, use the existing [heading logic](../../scripts/verification/docs.ts) and handle Markdown outside fenced examples only. Validate just the pilot. Other product documents need no IDs.

1. Reject unknown schema versions, unexpected fields, invalid types, duplicate feature/requirement records or array values, missing files and unsupported identifiers. Require `spending-import` with the designated spec. Pin the twelve intended IDs in the pilot regression fixture so deleting a rule and mapping together is visible.
2. Validate canonical paths before file access with the repository's [path helpers](../../scripts/coding-environment/paths.ts). Reject private, linked, absolute, parent-traversal, wildcard and out-of-scope paths. Restrict docs to maintained Markdown, sources to the relevant API, web, shared and migration roots, and test markers to registered TypeScript fixture entries under `scripts/` and `apps/web/`. Read source path metadata only. Never execute a mapped target or follow a URL.
3. Compare declarations and catalog IDs in both directions. Require one matching explicit anchor and bold ID per rule. Reject missing, malformed, mismatched or duplicate declarations. Resolve contract and manual fragments. Reject stale check IDs and missing or unrelated fixture markers within the pilot entries. A disposable database reference is valid metadata. It never authorizes execution.
4. Emit actionable file, rule ID and offending field diagnostics without source contents. Fail the documentation check on inconsistency. Preserve the runner's reviewed effect restrictions and existing CI classification. Local checks still matter when narrative-only changes skip hosted validation.

### Acceptance and maintenance

For the pilot, demonstrate a forward and reverse lookup for dates, a database-only example for undo, a manual-only example for duplicate choices and a mixed example for preview. A source rename with stale metadata must fail. A changed assertion that no longer proves its rule may still pass structural checks, so the reviewer must compare the example, production path and assertion. Track available, blocked and unperformed evidence separately in the [plan](../plans/2026-12-14-spec-driven-spending-pilot.md#completion-and-recovery).

When an implementation moves, update the affected row. When a requirement changes, reconcile the owning prose, relevant examples and fixture evidence in the same task. Preserve the manual path for unautomated behavior. Do not broaden scope to improve a coverage percentage. Decide whether to expand the pilot only after measuring lookup accuracy, residual manual gaps and the maintenance effort of a representative edit.
