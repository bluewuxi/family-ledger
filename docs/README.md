# Documentation Map

Maintained contracts describe current intended behavior. Implementation plans record implementation decisions, completed work, validation and review evidence and link the tracking GitHub issue for routine delivery status; GitHub Actions holds authoritative CI/deployment execution evidence; `docs/releases/` holds durable operational and historical delivery evidence where required by maintained contracts. A plan or old release prerequisite does not override a maintained contract or authorize new operations.

## Directory structure

```text
docs/
  README.md              Documentation map
  architecture.md        Cross-layer design
  auth.md                Identity and access
  api.md                 API contracts
  data-model.md          Persistence semantics
  frontend-guidelines.md Shared UI and responsive conventions
  time-policy.md         Cross-layer date/time conventions
  roadmap.md             Current progress and outstanding acceptance
  project-workflow.md    Implementation and delivery workflow
  local-testing.md       Verification guidance
  deployment.md          Current deployment entry point
  test-auto-deployment.md TEST release gates
  prod-auto-deployment.md PROD release gates and activation
  specs/                 Maintained product behavior
  plans/                 Implementation plans
  operations/            Client, release, backup and repair procedures
  decisions/             Adopted decisions and rationale
  releases/              Dated historical delivery evidence
  assets/                Documentation images and branding
```

New plans use `YYYY-MM-DD-<topic>.md`, with the date the plan is created. Existing imported plans retain their names because their original creation dates are not established. Dated design documents already under specs retain stable paths; maintained product specifications use descriptive names. Use descriptive stable filenames for maintained specifications and runbooks. Link release evidence rather than copying it into specifications or plans.

## Maintained sources

Keep observable rules, scope and exclusions in the maintained specification. Link the relevant cross-layer owners, give a distinguishing example and failure case, and describe verification and its limits. Dated proposals record rationale unless explicitly designated as maintained. Reserve stable IDs for selected rules that benefit from cross-references.

The [spending import catalog](../scripts/verification/features.json) maps each [pilot ID](specs/2026-12-14-spec-driven-spending-pilot-design.md#contract-format) to primary sources and evidence. Use the optional [context lookup](local-testing.md#spending-import-context-lookup) before editing. For example, [BNZ transaction dates](specs/spending.md#character-encodings-and-dates) follow the transaction day even when processing occurs later. Accept `01/02/26` as 1 February and reject `31/02/26`. A parser fixture cannot establish browser acceptance.

| Area | Source and responsibility |
| --- | --- |
| Project entry point | [AGENTS.md](../AGENTS.md): product boundaries, code map, universal constraints, authorization, required checks, and mandatory task-reading routes |
| Local operating guidance | [API](../apps/api/AGENTS.md), [web](../apps/web/AGENTS.md), [jobs](../apps/jobs/AGENTS.md), [shared](../packages/shared/AGENTS.md), [scripts](../scripts/AGENTS.md), [database](../supabase/AGENTS.md), and [AWS infrastructure](../infra/aws/AGENTS.md): directory actions and contract links supplement root rules; explicitly include applicable files in handoffs without assuming host auto-loading |
| Coding clients and handoff | Shared [Start, Verify and Handoff](operations/project-workflow-procedures.md#task-shortcuts) procedures and [coding environment operations](operations/coding-environment.md) for integration and dated native acceptance limits |
| Execution | [Core workflow](project-workflow.md): bootstrap, selection, ordinary design/review and validation; [phase procedures](operations/project-workflow-procedures.md): release, migration, setup, runtime and completion gates; [workflow design](specs/2026-12-09-project-workflow-design.md): synchronized routing |
| Architecture and identity | [Architecture](architecture.md), [auth](auth.md) |
| Interface and persistence | [API](api.md): endpoint/DTO contracts; [data model](data-model.md): persistence semantics; versioned SQL in `supabase/migrations` defines schema changes |
| Shared frontend conventions | [Frontend guidelines](frontend-guidelines.md): mobile layout and navigation; [internationalization foundation](specs/ui-internationalization.md): bundled bilingual coverage, language menu, glossary, lifecycle and formatting |
| Date/time conventions | [Time policy](time-policy.md): instants, calendar dates, business-day cutoff, provider dates, and shared helper use; data model/deployment own storage and schedule details |
| Market acquisition and historical recovery | [Market data and snapshot recovery](specs/market-data-and-snapshot-recovery.md) |
| Investment behavior | [Investment overview](specs/investment-overview.md) |
| Family cashflow behavior | [Spending](specs/spending.md), [education reserve](specs/education-reserve.md) |
| Verification | [Local testing](local-testing.md): commands, focused checks, user-login handoff, and all five viewport requirements; specifications define behavioral acceptance criteria |
| Current progress | [Roadmap](roadmap.md): implemented/pending work and outstanding acceptance |
| Deployment | [TEST automatic deployment](test-auto-deployment.md) and [PROD automatic deployment](prod-auto-deployment.md): release gates, activation and recovery; [deployment](deployment.md): current operational entry point; [historical TEST releases](releases/test-release-history.md): dated delivery evidence and one-time procedures |
| Backup and repair | [Backup and restore](operations/backup-restore.md), [Kernel NTA repair](operations/kernel-nta-repair.md); data changes and migration application require separate authorization |
| Development skills | [Coding environment operations](operations/coding-environment.md#current-repository-native-skills): native methods and current discovery/acceptance limits; [historical plugin evidence](releases/superpowers-history.md) is reference only |

## Current guidance and historical scope

Current client/skill guidance lives in [coding environment operations](operations/coding-environment.md). Dated plugin evidence is reference only in [releases/superpowers-history.md](releases/superpowers-history.md). The project does not assume a global plugin installation or a project disable override. Historical plans and release records retain their original acceptance limits.

Keep this directory split rather than moving cross-layer contracts or duplicating them into client-specific folders. Current status belongs in the roadmap and deployment owners; dated preparation stays in plans, and receipts are not current environment state.

## Plans and decisions

- The [Issue #155 milestones](plans/2026-12-14-spec-driven-spending-pilot.md#issue-155-milestones) trace the spending import pilot from specification cleanup through optional lookup and evaluation. The [workflow and planner follow-up](plans/2026-12-14-spending-pilot-evaluation.md#workflow-and-planner-follow-up) records shared task entry, check presentation, verification and remaining CLI acceptance.

- The [historical workflow-selection plan](plans/2026-12-08-selective-superpowers-workflow.md) records the transition from upstream methods to project-owned routing, necessary reviews and task branches. Its [desktop isolation evidence](releases/superpowers-history.md#codex-desktop-project-isolation-acceptance) and observation limits are historical. Current client setup and native acceptance limits belong to [coding environment operations](operations/coding-environment.md).

- The [PROD preparation main-integration receipt](releases/2026-12-07-prod-preparation-main-integration.md) records local R5/R7 fast-forward integration, frozen refs, executable-tree equality and the source-only CI delivery boundary; issue #149 owns exact remote/CI acceptance. No TEST takeover or AWS operation is included.

New TEST and PROD run at their final domains. [R6/TEST R10 acceptance](releases/2026-12-08-test-publisher-handover.md) records old publisher retirement, history-preserving test takeover and the successful automatic publication of ec44c6f. PROD/main and schedules were preserved; data matched the fresh retry checkpoint. Subsequent [legacy retirement](releases/2026-12-08-legacy-stack-retirement.md) deleted the old application/delivery stacks and revoked temporary IAM permissions; data, certificates (including the reused web certificate) and the operator stack remain retained. Retained-resource disposition remains separate. [PROD automatic deployment](prod-auto-deployment.md) reuses TEST release gates for main; local implementation is separate from activation and first hosted qualification. The [December 9 deployment and scheduled execution acceptance](releases/2026-12-09-isolation-runtime-acceptance.md), tracked by [issue #148](https://github.com/bluewuxi/family-ledger/issues/148), records TEST d36f593 automatic retry success, approval version 4, actual PROD five-task execution and preservation of thirteen historical holiday dates. Real-user PROD acceptance is complete by December 9 user report; PROD automatic publication is now enabled and accepted by [CI #89](releases/2026-12-09-prod-automatic-deployment.md), after TEST CI #88.

- The [R5 version reconciliation and merge checklist](releases/2026-12-07-r5-version-reconciliation.md) inventories legacy/main/feature refs and records F1-F4 corrections, local validation and independent review. Preserve that historical evidence and the exact R3-qualified IAM catalog exception. The current design/plan own the revised R7/R8a order; clean-source freeze, baseline registration, integration and later operations retain separate gates. Independently owned recovery work is preserved.

- The [parallel TEST rebuild design](specs/2026-12-04-aws-project-environment-isolation-design.md) defines the selected feature-only route, new `fl-test-*` / future `fl-prod-*` resources, independent targets and reserved final domains. Its [implementation plan and roadmap](plans/2026-12-04-aws-project-environment-isolation.md) allow offline and disconnected AWS/endpoint preparation before requiring the real restored database immediately before binding/runtime acceptance. Branch takeover includes frozen-source reconciliation and legacy publisher retirement; later PROD/domain cutover has separate first-write recovery boundaries. R2 source validation, standalone operator-role verification and locally prepared independent R3 inputs are recorded in the plan; the [operator runbook](operations/fl-test-rebuild.md) owns scoped permission blockers, unapplied GitHub proposals and future acceptance. The later completed TEST/PROD transitions and automatic publication are recorded in [deployment](deployment.md#current-isolated-deployments); preparation-stage holds are historical.

- The [agent tooling and CI performance plan](plans/2026-12-03-agent-tooling-and-ci-performance.md) implements bounded check-input evidence, compatible handoffs, removal of repeated verification work and conservative documentation CI selection. Local validation/review status is recorded in the plan; application performance and agent/client/model configuration are excluded.

- The [agent workflow simplification and hotfix plan](plans/2026-12-03-agent-workflow-simplification-and-hotfix.md) records documentation-only policy consolidation, the dedicated hotfix flow and agent/client/model independence. See its execution status and checks; code/CI performance changes remain separately scoped follow-ups.

- [Model-agnostic coding environment design](specs/2026-12-01-model-agnostic-coding-environment-design.md) defines repository/client ownership. The [completed plan](plans/2026-12-01-model-agnostic-coding-environment.md) links [Phases 1–3 evidence](releases/2026-12-01-coding-environment.md) and [bounded Phase 4 native API/model acceptance](releases/2026-12-02-opencode-native-acceptance.md). [Codex CLI discovery](operations/coding-environment.md#codex-cli-discovery) records the separate repository skill results and remaining automatic loading gap.

- The [language-menu and bilingual UX refinement plan](plans/2026-11-27-language-menu-and-bilingual-ux.md) records the approved lightweight global menu direction, removal of duplicate ordinary-overlay controls, actionable workflow errors, count grammar and forced-password titles. Local implementation, checks and scoped authenticated/isolated acceptance are recorded in [execution evidence](releases/2026-11-27-language-menu-and-bilingual-ux.md); authorized automatic TEST delivery is tracked in [issue #141](https://github.com/bluewuxi/family-ledger/issues/141).

- The [UI internationalization Phase 3 plan](plans/2026-11-07-ui-internationalization-phase-3.md) covers bilingual investment workflows and additive error and warning metadata. See [local evidence](releases/2026-11-10-ui-internationalization-phase-3.md).

- [FundRock date parsing and source archive plan](plans/2026-11-27-fundrock-date-parsing-and-source-archive.md) is locally implemented and validated. [Evidence](releases/2026-11-27-fundrock-nav-and-source-archive.md) records independent review, shared daily NAV handling, deduplicated evidence, actual-date as-of valuation, and the read-only snapshot audit; the date-limit correction below records its subsequent eligibility refinement. [Operations](operations/market-data-source-archive.md) covers retrieval and reviewed recovery. Deployment, live configuration, historical repair and authenticated notice acceptance remain separate.

- The separately authorized [Adminis Nasdaq NAV backfill](plans/2026-11-28-adminis-nasdaq-nav-backfill.md) applied nine missing dates with durable source/conversion provenance. [Execution evidence](releases/2026-11-28-adminis-nasdaq-nav-backfill.md) records exact backup/readback verification, zero-write replay, snapshot invalidation without recalculation, and the remaining Adminis/FundRock as-of eligibility boundary.

- The subsequent [Adminis US 500 NAV backfill](plans/2026-11-28-adminis-us500-nav-backfill.md) verified ten overlapping dates and applied nine absent dates with the original 19-record excerpt retained in audit provenance. [Execution evidence](releases/2026-11-28-adminis-us500-nav-backfill.md) records protected Nasdaq data, zero-write replay, unknown source endpoint/security ID, and no snapshot recalculation.

- The [verified fund NAV eligibility proposal](plans/2026-11-28-verified-fund-nav-eligibility.md) was withdrawn after the user confirmed manual API data is for specified historical-date repairs. [Current scope](operations/market-data-source-archive.md#manual-api-backfill-scope) retains existing valuation rules without special Adminis weekday carry eligibility; no code change or snapshot recalculation was performed.

- The [post-backfill read-only snapshot audit](releases/2026-11-28-post-backfill-snapshot-audit.md) covers May 22-November 26: twenty dates are computable under current rules, fifteen remain blocked, and two of those fifteen are separately computable only under historical FundRock carry review. No recalculation was performed.

- The subsequently authorized [bounded snapshot recalculation](plans/2026-11-28-bounded-snapshot-recalculation.md) published November 6-25 plus June 1/July 10 with actual historical NAV dates. [Execution evidence](releases/2026-11-28-bounded-snapshot-recalculation.md) records twenty-two available dates, 242 verified account rows, exact view/backup checks, and thirteen confirmed holiday/closure dates left unchanged.

- The subsequent [FundRock date-limit correction](releases/2026-11-28-fundrock-nav-date-limit-fix.md) removes the artificial effective date and historical-only mode from valuation, retaining actual NAV dates and separate historical execution authorization. It adds synthetic regression coverage and performs no live recalculation or change to the thirteen excluded dates.

- [FundRock TEST delivery](releases/2026-11-28-fundrock-test-delivery.md) tracks authorized commit/push and configured automatic publication under [issue #142](https://github.com/bluewuxi/family-ledger/issues/142). Separately authorized source-archive/IAM/schedule application and registration are recorded in that delivery evidence; historical data repairs were excluded from delivery validation.

- The [UI internationalization Phase 2 plan](plans/2026-11-07-ui-internationalization-phase-2.md) is locally implemented and validated; [evidence](releases/2026-11-07-ui-internationalization-phase-2.md) records authentication/shared UI and the group-maintenance pilot, with Phase 2 local visual acceptance complete. Phases 3–5 are locally implemented; their dated evidence retains its original acceptance limits.

- [UI internationalization design](specs/2026-11-07-ui-internationalization-design.md) and [phased roadmap](plans/2026-11-07-ui-internationalization-roadmap.md) are Approved for minimal bundled Chinese/English support. The [Phase 1 implementation plan](plans/2026-11-07-ui-internationalization-phase-1.md) is locally implemented and validated; [local evidence](releases/2026-11-07-ui-internationalization-phase-1.md) records scoped acceptance. Ordinary builds support Chinese/English; Phase 2 scoped acceptance and subsequent Phase 3–5 evidence retain their dated coverage limits.

- [Custom investment groups design](specs/2026-11-06-investment-groups-design.md) is Approved, including purpose-keyed `resource_revisions` with only `investment_groups` initially. The [implementation plan](plans/2026-11-06-investment-groups.md) records local execution, validation and handoff. Local implementation, automated validation and independent review are complete; TEST schema is applied under the [schema-first evidence](releases/2026-11-06-investment-groups-test-schema.md), and dual-theme/five-viewport read-only [authenticated acceptance](releases/2026-11-06-investment-groups-local-acceptance.md) is complete with shared write scenarios excluded. [TEST delivery](releases/2026-11-06-investment-groups-test-delivery.md) tracks separately authorized registration and automatic publication. Grouped historical curves and migration of existing revision mechanisms are deferred.

- [Interface refinement plan](plans/2026-11-05-interface-refinement.md) records the paired-theme workspace, grouped navigation and staged page/drawer improvements. [TEST delivery evidence](releases/2026-11-05-interface-refinement-test.md) records delivered scope and partial authenticated acceptance; the plan retains outstanding scenarios.

- [Market data and snapshot recovery plan](plans/2026-11-04-market-data-and-snapshot-recovery.md) records confirmed weekday-gap, weekend-ledger, and explicit historical-fallback rules, plus proposed batched acquisition, historical backfill, failure recovery, and documentation reconciliation. Local implementation and automated validation are complete; subsequent authorized migrations, bounded repair and automatic TEST publication are recorded in the [rollout evidence](releases/2026-11-04-market-data-recovery-test.md). Further live work requires its own scope.

- [Ledger processing reliability plan](plans/2026-11-02-ledger-processing-reliability.md) proposes revision-guarded snapshot writes, chronological trade validation, durable late-input repair, daily snapshot coverage, and retry-idempotent transaction creation. Existing reliability migrations/configuration and code delivery are recorded in [the TEST release evidence](releases/2026-11-02-ledger-processing-test.md); historical repair and authenticated visual acceptance remain separate, and current executor readiness must be checked against later operational evidence.

- [Manual testing follow-up plan](plans/2026-11-01-manual-testing-follow-up.md) records seven chart, price-label, instrument-activity, monthly-review, and settings findings. Local implementation and TEST activity migration are complete; administrator browser checks are recorded. Restricted-viewer browser acceptance is user-deferred; deployment and clean-commit migration registration remain pending.

- [Account visibility design](specs/2026-10-31-account-visibility-design.md) and [implementation plan](plans/2026-11-01-account-visibility.md) define viewer scope and the future super-administrator boundary. [TEST schema, delivery, scoped authenticated acceptance and backup evidence](releases/2026-11-01-account-visibility-validation.md) records completed TEST work. Later PROD rollout is recorded in [deployment](deployment.md#current-isolated-deployments); historical feature-specific browser limits remain dated.
- [AWS authentication design](specs/2026-10-31-auth-migration-design.md) and [implementation plan](plans/2026-10-31-auth-migration.md) record the Lambda/DynamoDB opaque-session migration. Current progress and acceptance limits belong to the [roadmap](roadmap.md#aws-authentication-test-delivery) and linked evidence.
- [Superpowers adoption plan](plans/2026-10-27-superpowers-adoption.md) records the authorized adoption, version review, Windows helper checks, activation, and controlled pilot evidence.
- [Agent instruction organization plan](plans/2026-10-30-agent-instruction-organization.md) tracks the authorized documentation reorganization and rule-coverage checks; consult its status for implementation progress.
- [Spending import plan](plans/spending-import-plan.md) and [education reserve plan](plans/education-reserve-unification-plan.md) preserve completed implementation history. Their original empty-data assumptions, backup versions, and release permissions are historical.
- [Adopted cleanup decisions](decisions/rules-cleanup-decisions.md) record policy rationale; active procedures are maintained in AGENTS.md and the project workflow.
- [Chart colors, contrast, and highlighting plan](plans/2026-12-03-distribution-colors-and-highlighting.md) records the implemented chart palette, linked selection, theme contrast and responsive tooltip changes, validation and read-only acceptance limits.
- Formal plans belong in version control and reach GitHub through authorized commit/push work. Temporary drafts, private mappings, backups, and diagnostic output remain in ignored local locations.
- Plan status should be explicit: Draft, Approved, Implemented, or Superseded. Finalize plans before delivery, link the maintained specification and tracking GitHub issue for routine delivery status, and avoid follow-up documentation-only commits solely to synchronize routine deployment status. Design approval does not imply implementation or delivery authorization.

When documents disagree, reconcile the affected maintained sources against implementation and release evidence. Do not silently change business contracts or infer live environment state from local code. All clients use the project-owned workflow and repository-native skills. No global workflow plugin installation or project disable override is assumed. [Client guidance](operations/coding-environment.md) and [compatibility rules](operations/project-workflow-procedures.md#client-and-skill-compatibility) own current behavior.

## Additional historical records

- [Documentation cleanup TEST delivery](releases/2026-12-13-documentation-cleanup-test.md) records the native-skill documentation consolidation, current-status reconciliation and exact publication evidence.
- [ESLint adoption](plans/2026-11-03-eslint-adoption.md) and [documentation CI/CD classification](plans/2026-12-09-documentation-ci-cd-skip.md) preserve tooling decisions and their dated validation.
- [Backup and snapshot integrity](releases/2026-10-31-backup-and-snapshot-integrity.md) records numeric serialization, scope isolation and synthetic restore evidence.
- [Current-day trend correction](releases/2026-11-04-trend-current-day-hotfix-test.md) and [account-detail layout correction](releases/2026-11-05-account-detail-layout-hotfix-test.md) preserve delivered hotfix scope and original acceptance limits.

## Rules review remediation

The [Agent verification loop plan](plans/2026-11-03-agent-verification-loop.md) records the registry, local executor, fixed CI core and deterministic documentation checks. Current command semantics are maintained in [local testing](local-testing.md#verification-entry-point).

The [2026-10-30 review and plan](plans/2026-10-30-rules-review-and-remediation.md) records documentation remediation and separately open implementation/evidence items. Auth owns access exceptions; API owns DTOs/compatibility; product specifications own formulas and visible behavior; data model owns persistence; time policy owns date conventions; local testing owns commands and login/viewports; the TEST contract owns release gates. Other documents summarize and link rather than copying complete contracts.
