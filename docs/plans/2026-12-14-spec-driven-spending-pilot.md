# Specification cleanup and spending import pilot implementation plan

**Status:** Approved for Phases 1 and 2 on 2026-12-14. Implemented and verified locally. No delivery requested.

**Created:** 2026-12-14 (Pacific/Auckland)

**Design:** [Specification cleanup and spending import traceability](../specs/2026-12-14-spec-driven-spending-pilot-design.md)

**Governing contracts:** [Project workflow](../project-workflow.md#workflow-selection), [documentation map](../README.md#maintained-sources), [spending](../specs/spending.md), [API](../api.md#spending-api), [data model](../data-model.md#spending-imports), [authorization](../auth.md#enforcement), [time policy](../time-policy.md#instants-and-calendar-dates) and [verification](../local-testing.md#verification-entry-point).

## Issue 155 milestones

The first two phases below established the specification conventions and spending import catalog. [Issue #155](https://github.com/bluewuxi/family-ledger/issues/155) continued through the following milestones.

| Milestone | Outcome |
| --- | --- |
| [Phase 3](2026-12-14-spending-verification-planner.md#comparison-results) | Exact source matches add recommendations while preserving the ordinary plan. |
| [Phase 4](2026-12-14-spending-context-lookup.md#evaluation-and-stop-conditions) | An optional lookup joins rules to check effects and fixtures before editing. |
| [Phase 5](2026-12-14-spending-pilot-evaluation.md#evaluation-record) | A CCB credit preview regression exposed the limits of nearby markers and broad check lists. |
| [Workflow and planner follow-up](2026-12-14-spending-pilot-evaluation.md#workflow-and-planner-follow-up) | Shared task procedures, catalog-first output and bounded Codex CLI discovery were verified locally. Automatic skill reading remains open. |

## Deliverables and stop conditions

Phase 1 delivers accurate maintained specifications and short authoring guidance. Phase 2 delivers twelve traceable spending import rules, a machine-readable index, evidence links and local consistency checks. A human or coding client should be able to follow the same references without a provider connection or installed skill.

The implementation baseline is `test` at `3d972a38f35883355eeedd94d9ae0761d35e3b48`. Re-establish the authorized scope and [task branch](../project-workflow.md#task-branches) before future edits. Inspect HEAD, staged, unstaged and untracked changes, preserving task ownership. Read [root instructions](../../AGENTS.md) and applicable [scripts](../../scripts/AGENTS.md), [API](../../apps/api/AGENTS.md), [web](../../apps/web/AGENTS.md), [shared](../../packages/shared/AGENTS.md) and [database](../../supabase/AGENTS.md) instructions. Approval covers the two phases below.

No product behavior changes, schema work, shared data access, uploads, client setup, automatic selection changes, CI policy changes or delivery are included. Leave Phase 3 planner work and later phases separate. If a fixture reveals disagreement with a financial, date or access contract, retain the reproduction and raise the discrepancy. Do not amend product behavior or weaken expectations to make the pilot pass.

## Phase 1 — specification cleanup

### 1.1 Reconcile the three visibility sections

- [x] Compare each opening `Account visibility` section with the [API account scope](../api.md#account-visibility-and-management), [auth scope](../auth.md#account-scope), [architecture](../architecture.md#account-visibility-boundary), [roadmap](../roadmap.md#account-visibility-deployed-to-test) and [TEST evidence](../releases/2026-11-01-account-visibility-validation.md). Record contradictions in this plan if unresolved.
- [x] In [investment overview](../specs/investment-overview.md#account-visibility), preserve scope before valuation, historical aggregation and missing-data checks. Keep headline and table filtering distinct.
- [x] In [spending](../specs/spending.md#account-visibility), preserve scope before counts, filters and pagination, permitted counterparty and free-text behavior, admin-only originals and already-issued URL expiry.
- [x] In [education reserve](../specs/education-reserve.md#account-visibility), preserve the single cross-currency grant, inaccessible-resource response, legacy history scope and separate combined totals.
- [x] Remove the stale migration/deployment assertion from each. Retain links to governing behavior and link status to its owner. Verify no implied PROD browser acceptance. Keep existing heading anchors and historical documents intact.

### 1.2 Separate durable rules from status

- [x] In the same three documents, reconcile introductory delivery text and one-time rollout language identified in the [design](../specs/2026-12-14-spec-driven-spending-pilot-design.md#phase-1--restore-clear-ownership). Preserve unique pending acceptance in [the roadmap](../roadmap.md) if missing there. Do not broaden this into a historical rewrite.
- [x] Distinguish the original spending empty-table cutover from repeatable import verification. Preserve compatibility constraints, migration safety and historical references. Check [local testing](../local-testing.md#spending-imports-local) for directly conflicting prerequisites and clarify only those tied to the old cutover.
- [x] Add a short paragraph and a compact example to `docs/README.md` under maintained sources. Cover behavior ownership, example and failure case, evidence limits, dated proposals versus maintained contracts, and selective use of stable IDs. Introduce pilot syntax only with Phase 2.

### 1.3 Verify the cleanup independently of the pilot

```powershell
rg -n "local implementation awaits migration/deployment" docs/specs/investment-overview.md docs/specs/spending.md docs/specs/education-reserve.md
corepack pnpm verify:checks -- run --check verify:docs
git diff --check
git diff --cached --check
```

- [x] Expect zero matching lines from the search (exit 1). Read the affected paragraphs and incoming links, review actual working/index diffs and all new files. Confirm no durable rule was removed or made conditional on deployment. Record results before the next phase.
- [x] Keep Phase 1 independently usable. A prose correction with unchanged policy needs author review. If the change alters safety or review enforcement, apply the stronger [review gate](../project-workflow.md#review). No build is needed for prose alone.

Phase 1 author review found no remaining scope conflict. The roadmap already separates bank-specific acceptance. The stale phrase search returned no matches, and offline documentation and both diff checks passed before Phase 2.

## Phase 2 — spending import pilot

Start after 1.3. Tasks 2.1 and 2.2 establish the content. Task 2.3 checks the relationships. Complete audit review as affected files change so each registered run uses current inputs.

### 2.1 Annotate existing rules and map primary sources

- [x] In `docs/specs/spending.md`, integrate the [twelve examples](../specs/2026-12-14-spec-driven-spending-pilot-design.md#pilot-requirements-and-evidence) into the existing paragraphs. Use one lowercased explicit anchor and one bold ID per declaration. Keep unrelated bank, reporting and UI rules. Link related sections instead of restating the same rule.
- [x] Add `scripts/verification/features.json` using the [version 1 schema](../specs/2026-12-14-spec-driven-spending-pilot-design.md#catalog-and-authority). Use exact paths from the source inventory below. Select the files that actually implement each rule and resolve dependencies before editing. Use the full `SPEND-` prefix for every suffix in the table.
- [x] In `scripts/verification/registry-data.json` add `docs/specs/spending.md` to both spending checks' `contracts`. Retain `docs/local-testing.md`, all effects and profile membership. Confirm the existing standalone recovery fixture already lists the spec. Document the catalog and offline check under [verification](../local-testing.md#verification-entry-point) and link the catalog from the documentation map.

| Rule suffixes | Primary source inventory | Planned check references |
| --- | --- | --- |
| DATE-001, PARSE-001, AMOUNT-001 | API services `spendingCsvParser.ts` and, for dates and amounts, `spendingValidation.ts` | `verify:spending` |
| PREVIEW-001, COMMIT-001, CANCEL-001 | API `spendingImportService.ts` and [current import RPC definitions](../../supabase/migrations/20261001090000_spending_account_suffixes_and_cancellation.sql) | `verify:spending` and `verify:spending-db` |
| VERSION-001 | API `spendingImportService.ts` | `verify:spending` |
| DUP-001, UNDO-001 | Current commit RPC and [original undo function and uniqueness guard](../../supabase/migrations/20260926090000_redesign_spending_imports.sql), as applicable | `verify:spending-db` |
| RECOVERY-001 | Web `src/lib/statementCommit.ts` and `src/components/spending/SpendingImportWorkspace.tsx` | `file:apps/web/verify-interface-workflows.ts` |
| CHOICE-001 | Web workspace above, `src/pages/SpendingImportPage.tsx` and `src/lib/spendingClient.ts` | Empty check array and manual [isolated interaction procedure](../local-testing.md#isolated-import-and-drawer-acceptance) |
| ACCESS-001 | `apps/api/src/routes/spendingRoutes.ts` | `verify:spending` with new original-file denial cases |

The shared DTOs in [spending.ts](../../packages/shared/src/spending.ts) describe the preview and decision boundaries. Include them where they define the referenced shape. The catalog indexes primary behavior and interfaces, leaving full consumer tracing to the [architecture rules](../architecture.md#code-organization).

### 2.2 Connect evidence and close narrow fixture gaps

- [x] In [verify-spending.ts](../../scripts/verify-spending.ts) add one `// Covers: <ID>` marker per mapped rule beside its main assertions. Reuse the existing 99, invalid date, strict encoding, sign, copy, decision-count and cancellation cases. Add `29/02/00` → `2000-02-29` and an exact BNZ amount check if absent. Inject a preview containing both valid rows and an error. Prove refusal with zero copy and commit calls.
- [x] Exercise `spendingRoute` with the existing injected authorizer returning a full-scope viewer for both original-file GET paths. Assert 403, sanitized failure and absence of an issued URL. Keep storage and data clients isolated even if the guard regresses. Review the test doubles for unintended calls before running. Do not rely on the existing unknown-path role test.
- [x] In [verify-spending-db.ts](../../scripts/verify-spending-db.ts) tag preview, overlap/hash, commit/replay, cancel race and undo assertions. Verify a second surviving batch and a manual entry remain unchanged after undo. Add the second batch case if needed without disturbing existing row-count assertions. Keep synthetic database setup and cleanup confined to the disposable cluster.
- [x] Tag [verify-interface-workflows.ts](../../apps/web/verify-interface-workflows.ts) at the lost-response assertions. Retain the exact-attempt check and the single-write count. Check that inconclusive reads cannot cause extra writes. `verify:family-cashflow-ui` exercises adjacent navigation and dates, so it cannot stand in for the recovery fixture.
- [x] For CHOICE-001 use the existing [in-memory fixture](../../apps/web/src/fixtures/SpendingImportFixture.tsx) under the [isolated procedure](../local-testing.md#isolated-import-and-drawer-acceptance). Confirm the mocked methods and blocked fetch before use. In `normal` inspect the default skip and explicit keep decision. In `loss` expect one attempt, locked choices, then two attempts with identical data only after explicit retry. In `lost-after-save` expect a committed result and one attempt. Require zero unexpected network calls. Record actual observations or pending status. Keep this separate from [real-login acceptance](../local-testing.md#authenticated-browser-acceptance).

### 2.3 Validate the catalog through existing tooling

- [x] Add a focused validator under `scripts/verification/features.ts`. Use plain TypeScript and existing helpers, with no new dependency or package command. Extend [verify-docs-consistency.ts](../../scripts/verify-docs-consistency.ts) using its temporary fixture repository. Start with a positive miniature, then mutate one input at a time. Demonstrate that an omitted validation rule fails the corresponding test before completing it, subject to the audit gate.
- [x] Implement the [integrity rules](../specs/2026-12-14-spec-driven-spending-pilot-design.md#integrity-and-failure-behavior). Reuse `stripFences` and `headingAnchors` from `docs.ts`. Validate the schema and safe paths before opening mapped files. Use registry entry points for markers, including standalone file IDs. Keep manual-only and database references valid without launching their targets.
- [x] In `scripts/verification/docs-cli.ts` combine existing diagnostics with the pilot check against the real policy, catalog and registry. Exercise the real pilot ID set separately from miniature scratch examples. Keep the existing documentation fixture suite working without a full ledger checkout inside each temporary directory.
- [x] Cover the cases below. Preserve deterministic failure messages and a nonzero check result. Review diagnostic output for accidental source text or secret values.

| Fixture change | Expected result |
| --- | --- |
| Valid local, database, standalone and manual-only entries | Resolve references with zero execution of mapped checks |
| Duplicate ID, wrong anchor, missing declaration, fenced example only, retired ID still mapped | Identify the offending rule |
| Remove the same ID from both real spec and catalog | Pilot inventory test fails despite agreement between the two files |
| Rename source, break a contract fragment, use an unknown check or remove an assertion marker | Identify the broken relationship |
| Empty evidence, unknown version or field, private path, glob, traversal or linked file | Reject before unsafe reads. Test linked paths where supported and report any platform limit |
| Unrelated untagged rules, dated plans and other features outside the pilot | No new declaration requirement |

### 2.4 Review effects and verify the integrated change

- [x] Use the [reviewed runner](../local-testing.md#verification-entry-point) for discovery and execution. Inspect the complete changed inputs and imports, scratch-directory effects and new runtime reads. Reconcile `auditFiles` and per-check audit coverage for both documentation checks and every changed local fixture, including the standalone web check. Review registry input definitions and [evidence currency](../operations/coding-environment.md#opt-in-version-2-evidence) for changed dependencies. Preserve non-local classifications, fixed core membership and full-workspace fallback. Never auto-refresh digests or bypass a stale audit.
- [x] Inspect recommendations using the actual baseline. The existing selector can still report unmapped paths. Classify each explicitly, record unresolved coverage and keep the required focused checks. A planning exit 2 is never a passing result. No planner behavior is changed here.

```powershell
corepack pnpm verify:checks -- list
corepack pnpm verify:checks -- plan --base <recorded-implementation-baseline>
```

Replace the placeholder with the recorded implementation commit before use. During iteration select affected registered checks. On the final executable state run the following in order, completing the build before the fixture batch. Expand the selection if evidence shows additional dependencies.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --check verify:docs-tests --check verify:docs --check verify:tooling-fixtures --check verify:input-evidence --check verify:spending --check file:apps/web/verify-interface-workflows.ts --check verify:time-policy --check verify:backup
git diff --check
git diff --cached --check
```

- [x] For the database rows, follow [spending imports (local)](../local-testing.md#spending-imports-local) separately. Inspect the executable, temporary directory, loopback host, generated port and cluster isolation before `corepack pnpm verify:spending-db`. Use only disposable PostgreSQL. If unavailable, mark database execution blocked. Never substitute TEST, PROD or a live URL. Distinguish a check that stopped from those never started.
- [x] Request one independent whole-scope L2 review for verification enforcement changes, covering both the spec and code, actual diffs, new files, audit currency and evidence. Keep author review separate. If access-control implementation is implicated, pause that expansion for the L3 workflow. No product change is part of this plan.

## Completion and recovery

Record results here or in the implementation report against the final reviewed inputs. The evidence below covers the local working tree on `codex/spec-driven-spending-plan` only.

| Milestone | Evidence for completion |
| --- | --- |
| Phase 1 | Three corrected sections, preserved domain guarantees, status links, conventions and passing document checks |
| Phase 2 mapping | Twelve unique rules and anchors, eleven with automated references and one manual-only interaction. All sources and evidence references resolve. Demonstrate spec → source → check and source → rule for the parser and recovery helper |
| Phase 2 integrity | Positive and negative fixtures, reviewed audits, code checks and independent review disposition. Show that unmapped files still receive existing treatment and no database check becomes runner-executable |
| Behavioral evidence | Record local, disposable database and isolated manual results separately. Identify any pending requirement by ID. Structural validity never implies an unobserved behavior passed |
| Expansion decision | Record one representative source rename and one example change in scratch fixtures. Note files touched and missing or redundant links. Evaluate maintenance effort and lookup accuracy before proposing Phase 3 |

### Local observations

- Root lint, typecheck and build passed, followed by all eight registered checks listed above. The final fixture batch included the linked-path, orphan-marker and duplicate-marker regressions. Independent follow-up confirmed the fix with no outstanding material findings. Working and index whitespace checks passed.

- The [catalog](../../scripts/verification/features.json) maps twelve anchored rules, eleven automated and one manual. [DATE](../specs/spending.md#spend-date-001) leads to `spendingCsvParser.ts` and `spendingValidation.ts`, then the matching comment in `verify:spending`. Filtering by parser path returns DATE, PARSE and AMOUNT. Filtering by `statementCommit.ts` returns [RECOVERY](../specs/spending.md#spend-recovery-001) and its standalone web fixture. [PREVIEW](../specs/spending.md#spend-preview-001) needs both API and database evidence. [UNDO](../specs/spending.md#spend-undo-001) uses disposable SQL only.
- PostgreSQL 17 on loopback passed the separate synthetic database suite, including full surviving row comparisons for another batch and a manual entry. No shared database or uploads were used.
- [CHOICE](../specs/spending.md#spend-choice-001) passed in the isolated development workspace. Normal started at Keep 1 / Skip 1 and imported two after explicit retention. Loss locked both choices and tags after one attempt. Explicit retry committed both rows on attempt two with exact identity. Lost-after-save showed the committed result with one attempt. All three reported zero network calls. The mock counts retained rows and compares payload identity. It does not validate server approval or derive real date ranges. Authenticated acceptance is inapplicable to this tooling change.
- Registry list and baseline planning succeeded with no unmapped changed paths. Verification tooling selects broadly, registered fixture paths have owners and Markdown selects documentation. The existing selector still uses core fallback and reports unresolved inputs for unknown paths. Spending DB remains blocked from runner execution. No profiles, planner, CI or scoped input definitions changed. Both scoped definitions already include scripts, web, audit dependencies and check contracts. Other checks retain workspace fallback.
- Author review checked scope, fixture isolation, marker placement and audit dependencies. A negative fixture first failed when repeated markers were accepted. Independent L2 review found that deleting the last mapping could hide a stale marker. The validator now scans all three registered pilot entries, requires canonical comments and tests both failures.
- The scratch parser rename broke stale references. Repair required one catalog edit covering two rows alongside the moved source. Changing a calendar example touched only the scratch spec and still resolved, so reviewers must compare semantics. Shared source paths repeat across rules, but reverse lookup needs no duplicate index. The original missing spec links on the two spending checks are resolved. Keep the pilot bounded while manual coverage and broad planner recommendations remain separate concerns.

If the pilot proves too costly, keep the independently reviewed Phase 1 cleanup. For an authorized rollback, remove only pilot-owned mappings, markers and checker integration together, reconcile audit metadata and rerun affected checks. Preserve unrelated work, history and any useful regression assertions. No application rollout or database reversal is needed for these artifacts.

Report implementation, deployment and authenticated visual acceptance separately under [completion reporting](../operations/project-workflow-procedures.md#completion-reporting). No issue, commit, push, deployment or live operation is authorized by this plan. If later authorized work changes product UI, preserve user login, readiness and all five required viewports.
