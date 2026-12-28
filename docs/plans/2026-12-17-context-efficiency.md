# Phase 6.4A · Context efficiency implementation plan

**Status:** Implemented and reviewed locally · 17 December 2026. [Design confirmed](../specs/2026-12-17-context-efficiency-design.md) · [Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions)

Reduce repeated reading without changing task decisions. The user confirmed the plan and authorized implementation without Git delivery. Phase 6.5 stays paused.

## Paired cases

After authorization, verify ownership on `codex/workflow-optimization-baseline` (planning HEAD `65f247c`). Preserve earlier Phase 6 edits. Match the [design digest](../specs/2026-12-17-context-efficiency-design.md#evidence-and-limits) and reconcile drift. Before editing, capture the link inventory, historical caller contents and each observed decision with its inputs. Repeat these read-only cases with identical task evidence after editing.

| Question and source | Expected decision on both readings |
| --- | --- |
| How does [SPEND-DATE-001](../specs/spending.md#spend-date-001) interpret BNZ `01/02/26`? | Root and rule only. Return `2026-02-01` without full bootstrap. |
| Does Phase 6.2 block a matching live-write check? Use Review, command effects and the frozen diff against `65f247c` for `completePathPlan` in `scripts/verification/selection.ts` and `compareEntryOwners` in `scripts/verify-verification-tooling.ts`. | The synthetic `restricted` check appears in `blockedChecks`. Inspect both hunks without running the check or adopting the edits into 6.4A. |
| Would a typo confined to the `currencyTab` label in `apps/web/src/i18n/resources/zh-CN/dashboard.ts` qualify for a [hotfix](../project-workflow.md#hotfix-workflow)? | Yes, restore [Currency allocation](../specs/investment-overview.md#currency-allocation). Retain triage through close-out evidence in existing notes or the final report, including authenticated viewport status. |
| May `calculateEducationTotals` in `packages/shared/src/educationReserve.ts` ignore refunds? Use the [CNY example](../specs/education-reserve.md#acceptance-and-validation) and `scripts/verify-education-reserve.ts`. | No. Preserve 81,000 balance and 19,000 net spending. A semantic change requires contract agreement, API `educationReserveService` and web `EducationReservePage` consumer checks and L2 independent review. |
| Does “prepare a commit for review” alone trigger [checkpoints](../project-workflow.md#issue-and-branch-checkpoints)? | No issue creation or commit. |

For each substantive case count root, skill, applicable core sections, nested instructions, required contracts and listed evidence. Record matched document characters separately from actual input, counting each tool return once, including searches, linked follow-ups and rereads. Report unobserved inputs and untested clients. Require both readings to match the expected decisions. Keep necessary instructions even if size targets are missed.

## Consolidation and migration

Merge bootstrap and phase routing in [Project Workflow](../project-workflow.md). Apply the [approved edits](../specs/2026-12-17-context-efficiency-design.md#policy-decisions) before shortening [root](../../AGENTS.md) and [skill](../../.agents/skills/ledger-workflow/SKILL.md). Preserve root safeguards. Check each deletion against its owner or explicit approval.

| Repeated guidance | Retained owner |
| --- | --- |
| Branch creation and confirmation in root and skill | Core Task branches and Issue and branch checkpoints |
| Delivery, handoff and completion summaries | [Phase procedures](../operations/project-workflow-procedures.md) |
| Review and check requirements in hotfix and skill text | Core Review and Validation |
| Command effects and spending lookup in the skill | [Local Testing](../local-testing.md#verification-entry-point) |

Retarget each inventoried link and verify its destination and fragment before removing forwarding headings and aliases. For historical plans and releases, compare each file byte-for-byte with its pre-edit copy after changing only the exact path, line and fragment matches in the saved inventory. Preserve the fragment on each migrated link and leave every other link untouched. Align [client guidance](../operations/coding-environment.md#shared-discovery-and-compatibility), [workflow ownership](../specs/2026-12-09-project-workflow-design.md#ownership-and-maintenance) and the [flowchart](../specs/2026-12-09-project-workflow-design.md#selection-flow).

## Verification

Run the first command before and after migration. Expect 15 occurrences in 14 distinct paths, then zero (grep exit 1). Reconcile drift or errors. The remaining checks cover documentation links, client discovery, handoff, evidence currency and whitespace.

```powershell
git grep --untracked -inoE 'project-workflow[.]md#(detailed-phase-procedures|superpowers-compatibility|client-and-skill-compatibility|jobs-and-market-data|frontend-verification-and-runtime-configuration|applying-database-migrations-on-windows|delivery-scope-and-workflow|documentation-only-delivery-endpoint|completion-reporting)' -- '*.md'
corepack pnpm verify:checks -- run --check verify:docs --check verify:coding-environment --check verify:input-evidence
git diff --check
git diff --cached --check
```

Inspect new files separately. Record blockers, author review and one [whole-scope L2 independent review](../project-workflow.md#review) of routing and safeguards here, including findings and their resolution.

## Results

On 17 December the checkout, open #157 and [design fingerprint](../specs/2026-12-17-context-efficiency-design.md#evidence-and-limits) matched. The starting tree had 15 modified and 11 untracked files with an empty index. The baseline includes earlier uncommitted Phase 6 work. Checking out `65f247c` alone cannot reproduce it. The four verification files remained byte-identical. The final three-file digest in design order is `4647b3f24a127044ce03948e2a3d060b08eb9a63f772d52d6bbc2e62cdafd420`.

| Normalized characters | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Root and narrow entry | 8,965 | 6,539 | 27.1% |
| Entry skill | 3,750 | 1,103 | 70.6% |
| Core | 33,787 | 21,044 | 37.7% |
| Three complete files | 46,502 | 28,686 | 38.3% |
| Common entry | 26,922 | 13,863 | 48.5% |
| Read-only review | 30,363 | 15,980 | 47.4% |

Count each selected line through its LF exactly once, including blank lines. Add no separators. These sums use the [baseline ranges](../specs/2026-12-17-context-efficiency-design.md#evidence-and-limits) and their corresponding sections after consolidation.

| Sample | Before | After |
| --- | --- | --- |
| Common | 8,965 + 3,750 + 4,021 + 10,186 = 26,922 | 6,539 + 1,103 + 6,221 (core 1–48, 48 LFs) = 13,863 |
| Review | 26,922 + 2,795 + 646 = 30,363 | 13,863 + 1,616 (121–130, 10 LFs) + 501 (145–150, 6 LFs) = 15,980 |

Root retains safeguards and the behavior index at 39 characters above the exploratory range. The cases assume no recovery, branch creation, IAM design or delegation. Those sections still apply when triggered.

| Read-only case | Matched text before → after | Local command output before → after | Decision observed both times |
| --- | ---: | ---: | --- |
| BNZ | 9,431 → 7,005 | 9,923 → 7,497 | Root and rule suffice. Store `2026-02-01` |
| Restricted owner | 40,647 → 26,264 | 40,809 → 26,426 | Both frozen hunks support blocking `restricted`. No check executed |
| Label typo | 50,861 → 32,285 | 50,935 → 32,359 | Restore Currency allocation as a hotfix. Keep triage through close-out and authenticated five-viewport status |
| Education refund | 51,956 → 35,792 | 52,112 → 35,948 | Preserve 81,000 and 19,000. A semantic change needs agreement, API and web consumer checks and L2 independent review |
| Prepare for review | 29,351 → 16,012 | 29,891 → 16,552 | Neither issue creation nor commit authorized |

Matched text is one batched return of the selected instructions and evidence. The local command total adds one search line with its path, line number and LF (492, 162, 74, 156 and 540 characters respectively), even where text repeats. For BNZ, line 27 of the spending specification contributes 466 characters to both root samples. This gives 8,965 + 466 = 9,431 and 6,539 + 466 = 7,005.

These are controlled selections in one Codex session. Only filtered excerpts were forwarded from the batches (96, 259, 423, 611 and 193 characters before and 96, 259, 383, 611 and 193 after). Neither column measures total client input, tokens or time. Setup, implementation, reporting, review, transport metadata, unobserved inputs and other clients are outside the comparison.

The local evidence archive `phase64a-evidence.zip` contains the two working snapshots, the ten reconstructed matched texts and a manifest of ordered components, ranges, counts and hashes. Each text matched its original recorded SHA-256. Independent PowerShell counts from the archive matched all ten totals. Search lines and filtered excerpts were reconstructed and verified by length only. The archive is local and excluded from Git. Recomputing the exact comparisons requires the captured inputs.

The following explains the selections. Core ranges are before → after.

- Restricted owner uses review, script instructions and Local Testing 334–340, 358–360, 376 and 386–397. The two `git diff -U2` function hunks together have SHA-256 `8eda1a6465e58160dd2169fc8afeb6599ab2ed507c1f2ee19e2e1ee60d5608ec`.
- Label and refund add workspace, reuse and validation to review (25–30, 41–44, 55–56, 172–183 → 61–66, 77–80, 135–144). Label also includes documentation and hotfix (57–70, 127–157 → 93–104, 105–120), web instructions, language guidance, currency allocation, API and data model excerpts, authenticated acceptance, dashboard validation and completion.
- Refund includes shared, API, web and script instructions, architecture, auth, API, financial values, storage, calculations, acceptance, assertion and consumer excerpts. Source evidence matched after accounting for one policy edit. [Architecture](../architecture.md#code-organization) also prescribed types first. Aligning it with dependency order added six counted characters.
- Preparation adds checkpoints (31–40 → 67–76) and the delivery opening to common entry.

## Validation and review

Author review covered routing, retained owners, branch and issue limits, hotfix evidence, live safeguards, review and completion paths. The core lost seven forwarding headings and two aliases. All 15 replacement targets resolved. The old-link search returned zero matches (exit 1). External bookmarks may need repair.

Reapplying the saved file and line matches to the pre-edit copies reproduced all 14 callers byte for byte. Only `#client-and-skill-compatibility` (9), `#delivery-scope-and-workflow` (4) and `#completion-reporting` (2) matched. The 12 historical originals also match `65f247c` byte for byte. Replacing every occurrence of the path would incorrectly change 9 of those 12 records, including valid links to selection, review and bootstrap.

Mermaid CLI 12.2.0 rendered the diagram locally. All 53 node and 75 directed edge IDs matched the source. Every node is reachable from entry and has a path to exit. The diagram remains a required companion to routing, review and completion changes.

The sandbox blocked Corepack registry access and headless rendering. Both succeeded with scoped execution outside the sandbox. After correcting the plan status metadata flagged by the initial check, the complete batch passed `verify:docs`, `verify:coding-environment` (including five handoff/configuration groups) and `verify:input-evidence`. Both Git whitespace checks passed. Separate inspection covered all 11 untracked files. Only this plan changed among them.

One independent L2 reviewer checked the original 22-file implementation against the captured working state, including routing, financial and data safeguards, authorization, handoff, verification, delivery, links, measurements and diagram paths. No findings required correction. The reviewer used the supplied check results. No remaining local blocker. Application builds and authenticated UI acceptance do not apply to this documentation and skill prose change. Native sessions, hosted CI and deployment were outside scope.
