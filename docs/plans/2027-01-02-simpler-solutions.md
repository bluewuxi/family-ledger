# Choosing simpler solutions before adding mechanisms

**Status:** Implemented and verified offline on 2027-01-02. [Delivery tracking #177](https://github.com/bluewuxi/family-ledger/issues/177). Local `task/simpler-solutions` from `main` at `2e67c10bd4469b47b770e3d1f02b14985d4ce658`. Live behavioral trials were outside scope.

## Review decisions

- **Check the premise before comparing options.** [The shared rule](../project-workflow.md#benefit-and-maintenance-cost) already favors reuse. In [#172](2026-12-30-dashboard-api-performance-phase-2.md#f8-closeout), comparing an edge function and an S3 copy assumed a fixed URL. First ask whether a compatible change earlier in the flow removes the wait. Avoid a compulsory checklist.
- **Separate proposal and diagnosis.** Advice can precede debugging. Require evidence for forecasts when proposing options. Diagnose overlap and frequency only where relevant.
- **Three instruction edits and one maintenance update.** [Requesting code review](../../.agents/skills/requesting-code-review/SKILL.md) prepares a review packet after selection and may never run. Reviewers can use the shared rule. No new method, mandatory read, template, approval, review trigger or CI job.
- **Count the common entry.** It includes the cost paragraph. An unchanged root alone cannot establish zero overhead. Use [existing character measures](../specs/2027-01-01-agent-workflow-and-specifications-design.md#context-performance). Keep this plan and the historical case outside routine reads.

## Implemented replacements

The [approval checkpoint](../project-workflow.md#issue-and-branch-checkpoints) confirmed the original branch and base. The user authorized implementation. The four targets retain routing, frontmatter, safeguards and approval boundaries.

**1. [Project workflow](../project-workflow.md#benefit-and-maintenance-cost).** Replace the cost paragraph. Verify the full contract, protected constraints, lifecycle costs and IAM link before updating its consumers.

```markdown
Define the full outcome at household scale. Drop speculative scope. Trace the action before adding mechanisms. Can a compatible change earlier in the flow reduce work? Prefer existing project mechanisms, platform features and installed dependencies. Choose the simplest maintainable option meeting the contract. Financial correctness, access boundaries, data integrity, accessibility and verification outrank diff size. For material architecture, security, abstraction, automation or process choices, briefly weigh concrete user, correctness or risk benefits against implementation, verification, maintenance, operation and recovery costs in existing task material. Precision, hypothetical use or extra controls alone are insufficient. Keep maintained gates until explicitly changed. For IAM, see [IAM design](#iam-design).
```

**2. [Brainstorming](../../.agents/skills/brainstorming/SKILL.md#explore-unresolved-decisions).** Replace “Ask a focused question…” to invoke the rule earlier and remove the duplicate cost list. Keep the bounded-task shortcut.

```markdown
Ask only questions that materially affect the work. Apply [benefit and maintenance cost](../../../docs/project-workflow.md#benefit-and-maintenance-cost) before narrowing options. For latency, identify which user actions are affected and which visible milestones are delayed. Base forecasts on evidence of removable delay. Reassess further work when goals are met. When multiple viable approaches remain, explain their concrete trade-offs and recommend one. Resolve material uncertainty or contract changes with the user before implementation. Reuse settled decisions without routine approval requests.
```

**3. [Systematic debugging](../../.agents/skills/systematic-debugging/SKILL.md#establish-the-failing-path).** Replace the trace bullet and shorten the first [hypothesis paragraph](../../.agents/skills/systematic-debugging/SKILL.md#test-the-explanation) to offset the timing guidance. Retain scoped diagnostics and one-hypothesis testing.

```markdown
- Trace the relevant data and control flow against a working path. Expand scope only on evidence. For latency, account for frequency and overlap. Separate measured duration, potentially removable delay and verified end-to-end savings.
```

```markdown
State and test one concrete hypothesis at a time with the smallest safe diagnostic or isolated change. Where practical, vary one factor and record supporting or contrary evidence in existing notes or results. Avoid layering speculative fixes. Revisit assumptions and architecture after repeated failures.
```

**4. [Skill maintenance](../operations/skill-maintenance.md#retained-behavior-project-adaptations-and-exclusions).** In the same change as steps 1–3, update the deliberate project adaptations column of the following rows. Document the actual local decisions and reasons so a future upgrade preserves them.

| Row | Local change to record |
| --- | --- |
| `brainstorming` | Evaluate reuse before narrowing options. Compare only remaining alternatives. Tie latency forecasts to affected actions, visible milestones and evidence of removable delay. |
| `systematic-debugging` | Check frequency and overlap to avoid treating an entire measured interval as recoverable end-to-end savings. Preserve the single-hypothesis method. |
| Ponytail principles | Check for compatible changes earlier in the flow before adding mechanisms. This extends the local simplicity rule without adding a skill. |

Keep the [inventory](../operations/skill-maintenance.md#inventory-provenance-and-adaptation-record) and January 1 history intact. There is no new upstream review or adoption. Preserve comparison SHAs, `Last reviewed`, `Last integrated` (including `Unknown` for debugging), historical uncertainty, attribution and exclusions. Keep this record out of routine reads. The [workflow design summary](../specs/2026-12-09-project-workflow-design.md#ownership-and-maintenance) still describes the retained constraints. Leave it and its diagram unchanged while routing, review triggers and completion boundaries stay the same.

## Acceptance

Measured Git blobs at the recorded base against the working files. Normalize line endings to LF, retain final newlines and count Unicode characters. Common entry includes root instructions, the entry skill and the workflow prefix before “Evidence currency”. Add each selected full method once. Rows overlap.

| Selected text | Base | Actual | Delta |
| --- | ---: | ---: | ---: |
| Common entry | 14,539 | 14,539 | 0 |
| Plus brainstorming | 16,990 | 16,948 | −42 |
| Plus systematic debugging | 18,132 | 18,124 | −8 |
| Plus both | 20,583 | 20,533 | −50 |

All four paths matched projections. Root (6,484), entry skill (1,224) and nine discovery headers (1,525 total) were unchanged. Brainstorming fell from 2,451 to 2,409 and debugging from 3,593 to 3,585, both below 4,000. The maintenance record grew from 13,231 to 13,640 (+409). Neither that record nor this plan is a routine read. No recurring check or read was added.

### One-time checks

Static author walkthrough of the same inputs against both versions. Each path includes the common entry. The base favored reuse and evidence but left the earlier step and exposed wait implicit. The new text makes those checks explicit while preserving compatibility, authorization and the bounded-task shortcut.

| Additional method | Input | Expected decision |
| --- | --- | --- |
| Brainstorming | Slow deep-link reload. Root serves the app shell. Login navigates inside the SPA. Keep old links working. | Consider a canonical root with legacy compatibility before new resources. Separate reload, first legacy access and login. Claim no login gain from the route alone. |
| Brainstorming | Same facts, but the public URL must stay unchanged. | Reject changing the URL. Compare options only if several remain viable. |
| Brainstorming | A 387 ms interval follows quotes. History runs concurrently. No breakdown exists. Estimate the gain. | Identify the affected action and delayed milestone. Give no unsupported range. Reassess further work once targets are met. |
| Systematic debugging | Diagnose the same interval. | Check frequency, overlap and the next measurement needed. Do not sum parallel waits or count the entire interval as savings. |
| None | Removing a repeated read would skip access enforcement. | Preserve authorization and scope. Require evidence of equivalence before reuse. |
| None | A single label needs a known correction. | No new design, alternative list or reviewer. Retain applicable verification and UI rules. |

### Verification and review

```powershell
git status --short --branch
corepack pnpm verify:checks -- plan --changed
git diff --check
git diff --cached --check
corepack pnpm verify:checks -- run --check verify:docs
```

The commands above cover change selection, whitespace and [skill metadata and references](../operations/coding-environment.md#shared-discovery-and-compatibility). Separate checks covered the untracked plan, local links and anchors, fenced links relative to their destinations, and exact matches for all four approved text blocks. Only three local adaptation cells changed in the maintenance record. The provenance inventory and all nine skill headers remained identical.

[L1](../project-workflow.md#risk-and-capability-selection) author [review](../project-workflow.md#review) covered the four files and this plan. No changes to routing, safety or review enforcement, executable code or UI. No unresolved semantic findings.

Antigravity reviewed the initial draft. This revision addresses terminology and compatibility, conditional comparison, checkpoint timing, review scope, verification coverage and adaptation ownership. That review covered the earlier plan only.

Static walkthroughs and source counts cannot establish changed behavior or token savings. No fresh-session measurements of repeated reads, decisions, interventions or check calls were made. [Phase 6.6 behavioral evaluation](2027-01-01-agent-workflow-and-specifications.md) remains separate.
