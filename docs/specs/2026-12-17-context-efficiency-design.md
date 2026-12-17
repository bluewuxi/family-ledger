# Phase 6.4A · Context efficiency

**Design and local implementation confirmed · 17 December 2026.** [Implementation results](../plans/2026-12-17-context-efficiency.md#results) · [Issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Phase 6 roadmap](../roadmaps/ai-native-workflow-optimization.md#phase-decisions)

Reduce the reading needed to reach a correct decision and the number of places that describe it. Use existing entry points and tools. The [catalog decision](2026-12-16-traceability-pilot-design.md) retains the spending lookup. Phase 6.5 stays paused.

## Reading paths

| Owner | Responsibility | Baseline characters | Exploratory range |
| --- | --- | ---: | ---: |
| [AGENTS.md](../../AGENTS.md) | Own universal constraints, the business contract index and minimum checks. Shorten stack descriptions, examples and repeated branch and delivery instructions. | 8,965 | 5,500–6,500 |
| [ledger-workflow](../../.agents/skills/ledger-workflow/SKILL.md) | Route every client to the selected checkout, root rules and required sections. Replace policy summaries with links and omit the spending command. | 3,750 | 1,000–1,500 |
| [Project Workflow](../project-workflow.md) | Own execution and authorization decisions. Merge bootstrap with phase routing, consolidate task and risk selection, and remove repeated review and validation guidance from hotfixes. | 33,787 | 21,000–25,000 |

Keep the narrow-question shortcut and reuse current readings. All clients use the skill for substantive work and explicitly read applicable sections. The core governs branch limits and review scope, [Local Testing](../local-testing.md#command-effects) classifies command effects, and [phase procedures](../operations/project-workflow-procedures.md) cover handoff and completion reporting. Load branch creation, recovery, delegation, IAM and performance details only when relevant.

Keep the [detailed flowchart](2026-12-09-project-workflow-design.md#selection-flow) synchronized with routing, review triggers and completion boundaries for human oversight, outside routine startup.

## Policy decisions

- **Cross-layer work.** Replace the generic edit sequence with small changes ordered by dependency. Check affected consumers and update changed contracts. Preserve mandatory migration and release ordering.
- **Hotfixes.** Remove only the fixed record format. Retain all [procedure evidence](../project-workflow.md#procedure), from triage and admission through verification, review, outcomes and residual risk, in existing notes or the final report.
- **Navigation.** Retire the forwarding guarantee in the [workflow design](2026-12-09-project-workflow-design.md#ownership-and-maintenance) and [client operations](../operations/coding-environment.md#shared-discovery-and-compatibility). Remove the core's forwarding headings and two explicit aliases. Retarget 15 links in 14 files to the procedures. In historical records change only link destinations. Accept possible external breakage and repair reported links where feasible.

## Evidence and limits

The ranges are hypotheses. Neither the [recovery](../plans/2026-12-16-context-recovery.md#results) nor [verification](../plans/2026-12-16-verification-efficiency.md#compact-output-trial) trial establishes achievable savings. Even removing core lines 55, 145–157 and 188–215 in full would cut 1,885 characters from the file and zero from the samples below. Larger reductions depend on consolidation. Keep necessary guidance even if a range proves infeasible.

Baseline inputs are the three working files above on 17 December, including uncommitted changes over `65f247c`. Their concatenated UTF-8 contents in table order have SHA-256 `6a374079ab8d77c538ff54173f44e716d0f48bf7009c465438d83090dc13b03e` after LF normalization and BOM removal. Count Unicode code points, including each selected line's terminating LF. Add no separators.

| Reading sample | Baseline inputs | Characters | Exploratory range |
| --- | --- | ---: | ---: |
| Narrow question | Root rules only, excluding the requested source | 8,965 | 5,500–6,500 |
| Common entry | Root, skill and core lines 1–24 and 71–126 | 26,922 | 12,000–16,000 |
| Read-only review | Common entry plus core lines 158–171 and 184–187 | 30,363 | 15,000–20,000 |

These static samples include embedded guidance, such as IAM in common entry and delegation in review. Match sections by purpose as lines move. On paired tasks, count actual inputs once per occurrence, including follow-up tool returns and applicable recovery or specialist guidance. Separate required recovery from redundant reads. Moving text into another required read yields no saving. Prefer targeted retrieval and local filtering.

Internal links must resolve and clients must reach the same decisions. Preserve financial correctness, data protection, access and authorization boundaries, recovery checks, required verification, L2/L3 independent review and [authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance).
