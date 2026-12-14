# Phase 5 design for evaluating the spending import pilot

**Status:** Approved 2026-12-14. See the [implementation plan](../plans/2026-12-14-spending-pilot-evaluation.md).

## Decision to make

Does the optional [context lookup](../local-testing.md#spending-import-context-lookup) help a contributor find the right rule and check during a real maintenance task? Does the [verification planner](2026-12-14-spending-verification-planner-design.md#matching-and-output) explain what to run for the resulting changes? Evaluate each tool separately and decide whether to keep using it as is, propose a focused correction or defer further investment.

The [Phase 4 comparison](../plans/2026-12-14-spending-context-lookup.md#evaluation-and-stop-conditions) resolved three prepared questions with one query apiece. Its twelve rules and 25 source associations establish a useful baseline. They leave two practical questions open. How much reading is still necessary when the relevant sentence has no ID? How much selection noise and audit work does a small change introduce?

## Maintenance task

Protect the record numbers a user sees when correcting a CCB credit CSV. The [spending specification](spending.md#character-encodings-and-dates) counts parsed records, including preambles and blank records. A newline inside a quoted description stays in one record. The [API](../api.md#spending-api) accepts quoted descriptions and rejects short CCB credit rows. Preview decisions use `row_number`, and the [storage contract](../data-model.md#spending-imports) preserves source identity.

At the Phase 4 baseline (`9be9381`), the [fixture](../../scripts/verify-spending.ts) checked the number of BNZ transactions after a quoted newline and the error reason for a short CCB credit record. Neither assertion established which record a user should correct after a multiline description. The [parser](../../apps/api/src/services/spendingCsvParser.ts) currently derives the number from the parsed record index before skipping blanks. Phase 5 covers that gap. No production defect has been established.

Use the existing synthetic CCB credit example. Compare a one-line control and a variant containing a quoted line break. In both, omit the final description column from the second transaction. Keep the third transaction valid.

| CSV record | Contents | Expected preview |
| --- | --- | --- |
| 1–2 | Empty fields and bank preamble | Counted before the header |
| 3 | Header | No transaction |
| 4 | First transaction, quoted comma in both variants | One valid row with the complete description |
| 5 | Existing blank record | Counted and skipped |
| 6 | Six fields, missing the seventh | One `wrongColumns` error at record 6 |
| 7 | Last valid transaction | One valid row numbered 7 |

In the multiline variant, the invalid record starts on physical line 7. Reporting 7 for that error would direct someone to the wrong record. Expect valid record numbers `[4, 7]` and the single error number `[6]` in both variants. This tests preview parsing only. Existing [commit protections](spending.md#spend-commit-001) and [import acceptance](../roadmap.md#spending-queries-and-statements) retain their own evidence requirements.

## How to evaluate the tools

1. **Start with the question.** Use ordinary search and the parser path lookup against the same inputs. Record which steps locate the governing sentence, implementation, fixture, check ID and effect. Count actual additional searches and files consulted. Record prior knowledge from this design. A shorter route in a known case cannot establish a general time saving.
2. **Check precision.** The parser query should return AMOUNT, DATE and PARSE. [PARSE](spending.md#spend-parse-001) covers decoding and CSV validity. The numbering sentence sits later in that section, after DATE. Distinguish a direct answer from a useful nearby reference and a miss. Verify the actual assertions behind the marker. Treat unrelated rules as extra reading. Preserve this baseline before proposing any mapping change.
3. **Check recommendations.** Compare the initial documentation diff with the final fixture, audit and documentation diff. The fixture is a verification entry point. Neither it nor the registry is a primary parser source. Expect empty `featureMatches` and an ordinary entry-point reason for `verify:spending`. Attribute broad recommendations to their actual reasons. A successful run of this task cannot establish the value of automatic source matching on a production edit.
4. **Count maintenance.** Separate the useful assertion change, ordinary audit review, pilot-specific work and optional reporting. Note repeated reads, stale-audit interruptions, mapping edits needed and any missing or misleading guidance. Retain only sanitized counts, identifiers and short conclusions in the plan.

## Alternatives and limits

Waiting for the next production parser request would exercise positive source matching, with an uncertain start date. Replaying a historical patch would give a known answer and little evidence about the effort of making a new change. The fixture adds lasting protection now at the cost of one reviewed audit update. Leave positive matching on a new production change as an open observation. Avoid editing a source solely to trigger the planner.

Keep lookup optional if it leads to useful evidence at reasonable maintenance cost. If ordinary search is equally useful, retain it as the default for similar work. If the pilot points to misleading evidence, document the smallest corrective proposal and defer expansion. A missing mandatory check, unsafe action or incorrect rule requires explicit resolution before relying on the result. See the [decision criteria](../plans/2026-12-14-spending-pilot-evaluation.md#evaluation-record) and [maintenance guidance](../project-workflow.md#benefit-and-maintenance-cost).

Education Reserve remains a possible later candidate. Reconsider it only with evidence from a real mapped-source change and a concrete recurring question in that domain. This phase adds no new domain, catalog entries, commands, telemetry, client setup, CI policy or mandatory workflow step. No product, financial, date, permission, schema or data changes are proposed.

## Outcome

The [evaluation](../plans/2026-12-14-spending-pilot-evaluation.md#evaluation-record) found that the lookup joined check IDs to effects and fixtures while text search located the precise rule. The [follow-up](../plans/2026-12-14-spending-pilot-evaluation.md#workflow-and-planner-follow-up) made the optional lookup visible at entry and grouped recommendations for matched sources. The original fixture change had no source matches, so its 101 recommendations remain a baseline for ordinary selection.
