# Phase 5 spending import pilot evaluation plan

**Status:** Implemented and independently reviewed locally for [issue #155](https://github.com/bluewuxi/family-ledger/issues/155). The Phase 5 evaluation is recorded at `50ce6bb`. The [workflow and planner follow-up](#workflow-and-planner-follow-up) has separate local evidence.

**Goal:** Use the [CCB credit regression](../specs/2026-12-14-spending-pilot-evaluation-design.md#maintenance-task) to evaluate discovery, recommendations and upkeep during a useful change. Record results here. Decide whether the evidence warrants any follow-up.

**Planning baseline:** `codex/spec-driven-spending-plan` was clean at `9be9381405b40f09b81156723aef7187bc6927da` before these two drafts. Local `test` was at `1cc5ce5`. Phase 4 is a local commit on the task branch. The [Phase 4 validation](2026-12-14-spending-context-lookup.md#validation-and-review) covers that revision. No integration is required for this evaluation.

**Phase 5 evaluation scope:** Extend [verify-spending.ts](../../scripts/verify-spending.ts), reconcile only its reviewed digest in [registry-data.json](../../scripts/verification/registry-data.json) and update the Phase 5 records. Preserve the [spending rules](../specs/spending.md#character-encodings-and-dates), [API](../api.md#spending-api), [data model](../data-model.md#spending-imports) and [verification contract](../local-testing.md#verification-entry-point). No application, mapping, selector, runner, workflow or release change. No personal files, uploads, shared data, network services, push or deployment.

## 1. Establish the comparison before editing

- [x] Confirm implementation authorization, branch, HEAD, staged, unstaged and untracked ownership. Reconcile any drift from the baseline. Preserve the two drafts and unrelated work. Follow [root instructions](../../AGENTS.md), [script instructions](../../scripts/AGENTS.md), [API instructions](../../apps/api/AGENTS.md) and [workflow](../project-workflow.md#shared-task-bootstrap). Check the proposed coverage gap still exists. If already covered, record why and defer the trial until another genuine task is available.
- [x] Ask which record number the preview should report for a short row following a quoted newline and a blank record. Record the ordinary route first. Use the spending specification, [parser](../../apps/api/src/services/spendingCsvParser.ts), [fixture](../../scripts/verify-spending.ts) and only the metadata needed to establish the check and effect. The example searches are starting points. Count actual searches, including any follow-ups.

```powershell
git status --short --branch
git rev-parse HEAD
rg -n 'record numbers|multiline|fewer than seven' docs/specs/spending.md docs/api.md
rg -n 'row_number|wrongColumns|shortCredit' apps/api/src/services/spendingCsvParser.ts scripts/verify-spending.ts
rg -n 'verify:spending|spendingCsvParser' scripts/verification/features.json scripts/verification/registry-data.json
```

- [x] On the same inputs, inspect the inventory and baseline plan, then use the source query. Count the query and follow-up searches separately from routine startup. Follow the returned anchor and `// Covers: SPEND-PARSE-001` marker. Compare with the actual numbering rule and assertions. Note whether a contributor could find them from the returned references alone.

```powershell
corepack pnpm verify:checks -- list
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- context --source apps/api/src/services/spendingCsvParser.ts
```

Expect documentation selection for the two uncommitted drafts and no feature matches. For the lookup, check AMOUNT, DATE and PARSE, the parser path and `verify:spending` with effect `local-fixture`. An expired audit or invalid catalog blocks the comparison. Preserve the diagnostic category, resolve only authorized causes and repeat affected observations on consistent inputs.

## 2. Add the regression and review its effects

- [x] In `main` near `shortCredit`, reuse `fixtures.ccb_credit` and `account("ccb_credit")`. Derive two local strings without modifying the shared fixture. Remove the delimiter and description from transaction two so exactly six fields remain. Keep the quoted comma in transaction one and insert one CRLF inside its quotes in the multiline variant. Preserve both preamble records, the header, the blank record and the final transaction.
- [x] Call `parseBankCsv` on the synthetic bytes for both cases. Assert the exact valid row numbers `[4, 7]`, one error numbered `6` with `detail.reason` equal to `wrongColumns` and the full first description including the embedded break where applicable. Use literal expected values independent of the parser's counting logic. Preserve existing malformed-row, decoding and amount checks. Do not duplicate the PARSE marker.
- [x] Inspect the full diff, imports, synthetic adapters, logging and subprocess effects. Verify that the input remains synthetic and the check still runs offline. Manually compare the fixture's SHA-256 after CRLF-to-LF normalization with its reviewed digest. Reconcile only `auditFiles["scripts/verify-spending.ts"]` after review. Keep every command, effect, timeout and selection unchanged. No automatic refresh or direct runner bypass.

The test may pass on the first run because current code counts parsed records. The contrast between line 7 and record 6 makes an off-by-one regression observable. If the assertion fails, inspect fixture construction first. Preserve a genuine discrepancy and report it before expanding scope to a product fix. Never change expected numbers to fit implementation output.

## 3. Inspect the real diff and verify

- [x] After audit reconciliation, run both plans and the focused fixture. Use the recorded Phase 4 base only after confirming ancestry. Compare the actual path sets and reasons against step 1.

```powershell
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- plan --base 9be9381405b40f09b81156723aef7187bc6927da
corepack pnpm verify:checks -- run --check verify:spending
```

- [x] Require exit 0, no diagnostics or unmapped paths, and one `verify:spending` selection with an entry-point reason for the fixture. Check the baseline commands and documentation selection. Inspect [ordinary selection](../../scripts/verification/selection.ts) for general-domain and registry-wide reasons. Expect empty `featureMatches` for this diff. Separate blocked recommendations from checks actually run. Exit 2 cannot establish a valid plan. Do not edit a mapped file or suppress broad results to improve the comparison.
- [x] Follow [local spending checks](../local-testing.md#spending-imports-local) and [final validation](../project-workflow.md#validation). For the separate database check, first confirm disposable execution is in scope and inspect [its isolation](../../scripts/verify-spending-db.ts), PostgreSQL binaries, fresh temporary directory, loopback host, generated port and cleanup. Only then use `corepack pnpm verify:spending-db` under that procedure. If unavailable or outside authorization, record the outstanding check separately. Never substitute a shared database or enable database execution in the runner.
- [x] Finish substantive edits before the final batch. Run in order and stop on failure. The build precedes local fixtures. The spending fixture checks the new behavior, time and backup retain adjacent safeguards, documentation checks validate the catalog and plan, and tooling fixtures exercise lookup and planner compatibility.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- run --check verify:spending --check verify:time-policy --check verify:backup --check verify:docs --check verify:tooling-fixtures
git diff --check
git diff --cached --check
```

- [x] Review the branch range, working and staged diffs and untracked files. Check links and semantics in both drafts. Confirm the registry change is limited to the reviewed fixture digest. Apply [risk-based review](../project-workflow.md#review). A fixture-only addition with unchanged effects needs author review. Reassess any change to enforcement or financial behavior before proceeding and retain all required independent review gates.

## Evaluation record

The design supplied the expected record numbers, paths and search terms. Counts exclude startup, required contract reads and validation. One PowerShell syntax error occurred before any search ran.

| Observation | Evidence to retain | Result |
| --- | --- | --- |
| Ordinary search and lookup | Queries, files read, manual metadata joins, missing links and extra reading for each route | Four searches across six files. Three listed searches plus a fixture coverage search found the rule, parser and short-row check. Read the registry block to join the catalog check ID to its effect. One successful source query and one combined follow-up search revisited the spec, parser and fixture. The query supplied the check, effect and entry point together. |
| Rule precision | Direct, nearby or missed numbering rule, fixture and marker relevance, unrelated rules | Nearby. PARSE at line 23 leads to the numbering sentence at line 31 after DATE. AMOUNT and DATE added reading. The PARSE marker tests decoding. Finding the short-row assertions required looking elsewhere in the same file. The references were sufficient with that search. |
| Recommendations | Before/after counts, selected check and reasons, blocked effects, unmapped paths, any omitted necessary check | Inventory 106. Two drafts selected only verify:docs, with no baseline commands. Both four-path plans exited 0 with 101 checks, lint/typecheck/build, no diagnostics, unmapped paths or feature matches. The registry selected all 75 local fixtures. The fixture selected the general domain, including 26 blocked checks (9 disposable DB, 1 live read, 4 live writes, 12 unreviewed). Spending appeared once with entry-point and both domain reasons. Both drafts retained docs reasons. All required checks appeared. |
| Maintenance | Assertion edits, audit review and updates, pilot-only edits, retries, repeated reads and reporting effort | Added 14 fixture lines. Reviewed synthetic inputs, mocked adapters, local diagnostics and unchanged subprocess behavior. Compared normalized SHA-256 before and after, updating one digest. No stale audit, mapping edit or extra marker. Pilot overhead was the comparison, repeated reads of three files, two final plans and this record. Three initial CLI launches failed before startup until the cached pnpm was available offline. |
| Correctness and review | Both previews, check outcomes, unstarted or blocked work, findings and disposition | Focused spending passed on the first run. Both descriptions survived, valid records were [4, 7] and the only error was wrongColumns at 6. Separate PostgreSQL 17 loopback verification passed with no new cluster directory left behind. Lint, typecheck, build, spending, time policy, backup, docs, tooling fixtures and diff checks passed. The sandbox denied a temporary hard link (EPERM). The unchanged tooling check passed separately outside the sandbox through the same runner. Author and requested independent review found no material issues. Clarified the baseline in the design. |
| Recommendation | Keep optional, propose a specific correction or defer further investment, with evidence and limitations | Keep lookup optional for finding checks and effects. Prefer text search for the exact rule. The planner found the fixture safely but the broad list still needs filtering. No correction indicated. This known example establishes neither a time saving nor positive matching on a changed primary source. Defer expansion. |

**Decision rule:** Retain optional use for this task type if the lookup removes a search or metadata join without obscuring the applicable rule and the planner identifies the required fixture safely. Record partial help when the anchor still requires searching surrounding prose. If the additional reading or upkeep cancels the benefit, prefer ordinary search for similar tasks. If a recommendation is misleading or unsafe, identify the exact failure and propose a separate correction. Preserve mandatory verification regardless of the result.

One fixture change leaves positive source matching and demand in another domain unevaluated. Defer Education Reserve expansion pending a genuine primary-source task, a concrete need in that domain and a separate decision. Report [completion](../operations/project-workflow-procedures.md#completion-reporting) with implementation, deployment and visual acceptance separated. The fixture has no UI effect.

## Workflow and planner follow-up

On 2026-12-14, `codex/spec-driven-spending-plan` and `test` shared the clean baseline `50ce6bb`. The follow-up addressed two questions from the evaluation. How does a contributor find the lookup before editing? Which recommendations come directly from the catalog?

- [x] Move [Start, Verify and Handoff](../operations/project-workflow-procedures.md#task-shortcuts) into the existing procedural companion. Both clients already check for it and handoffs track its fingerprint. Keep the three OpenCode commands as optional one-line pointers. Validate their targets and safety when present.
- [x] Surface the optional [spending source lookup](../local-testing.md#spending-import-context-lookup) at entry. Use text search for precise wording and assertions. The PARSE marker led to decoding, while the short-row assertions were elsewhere in the fixture.
- [x] Default to a [portable handoff](../operations/coding-environment.md#portable-handoff) for long tasks crossing sessions. Start once with an explicit scope, save a curated checkpoint and inspect it on continuation. Leave unobserved runtime identities as `unknown`.
- [x] Show [catalog and fallback groups](../specs/2026-12-14-spending-verification-planner-design.md#presenting-matched-checks) before detailed records on matched plans. Preserve check selection, reasons, ordering and blocked effects. The original fixture-only comparison still has no primary-source match.

### Verification and remaining work

The parser lookup returned AMOUNT, DATE and PARSE with the local `verify:spending` fixture. Planner tests covered exact, repeated, mixed, manual-only and blocked matches, plus empty and invalid inputs. The tooling diff itself produced 101 recommendations, 26 blocked and no feature matches. A real primary-source edit remains an opportunity to evaluate the summary.

Lint, typecheck, build, the 15 core checks and six additional checks passed on the implementation. The additional checks covered documentation and its fixtures, coding environment, CI policy, input evidence and tooling fixtures. Windows denied a temporary junction in the sandbox. The affected and remaining checks passed through the same runner outside it. Independent review found no material issues.

The separately authorized [Codex CLI discovery check](../operations/coding-environment.md#codex-cli-discovery) confirmed all four repository skills in both installed versions and explicit loading in the bundled CLI. Automatic selection succeeded there, but the file read failed. Retest automatic loading when the Windows runtime is available. The terminal CLI also needs a working default model for a model-backed test.

Keep assertion meaning under human review. Reconsider a single additional domain only when a real source change in education reserve, valuation or authentication exposes a concrete need. This follow-up changed no product behavior or catalog rows. Deployment was outside scope and visual acceptance was inapplicable.
