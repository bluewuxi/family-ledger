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
  specs/                 Maintained product behavior and index (`specs/README.md`)
  templates/             Authoring templates for design and product specifications
  plans/                 Implementation plans
  operations/            Client, release, jobs, backup and repair procedures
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
| Market acquisition and historical recovery | [Market data and snapshot recovery](specs/market-data-and-snapshot-recovery.md), [market data and jobs operations](operations/market-data-jobs.md) |
| Investment behavior | [Investment overview](specs/investment-overview.md) |
| Family cashflow behavior | [Spending](specs/spending.md), [education reserve](specs/education-reserve.md) |
| Specification index & templates | [Product specifications index](specs/README.md): domain aliases, primary sections, contracts and acceptance links; [design spec template](templates/design-spec.md) and [product spec template](templates/product-spec.md) |
| Verification | [Local testing](local-testing.md): commands, focused checks, user-login handoff, and all five viewport requirements; specifications define behavioral acceptance criteria |
| Current progress | [Roadmap](roadmap.md): implemented/pending work and outstanding acceptance |
| Deployment | [TEST automatic deployment](test-auto-deployment.md) and [PROD automatic deployment](prod-auto-deployment.md): release gates, activation and recovery; [deployment](deployment.md): current operational entry point; [historical TEST releases](releases/test-release-history.md): dated delivery evidence and one-time procedures |
| Backup and repair | [Backup and restore](operations/backup-restore.md), [Kernel NTA repair](operations/kernel-nta-repair.md); data changes and migration application require separate authorization |
| Development skills | [Coding environment operations](operations/coding-environment.md#current-repository-native-skills): native methods and current discovery/acceptance limits; [historical plugin evidence](releases/superpowers-history.md) is reference only |

## Current guidance and historical scope

Current client/skill guidance lives in [coding environment operations](operations/coding-environment.md). Dated plugin evidence is reference only in [releases/superpowers-history.md](releases/superpowers-history.md). The project does not assume a global plugin installation or a project disable override. Historical plans and release records retain their original acceptance limits.

Keep this directory split rather than moving cross-layer contracts or duplicating them into client-specific folders. Current status belongs in the roadmap and deployment owners; dated preparation stays in plans, and receipts are not current environment state.

## Plans and decisions

- Formal plans belong in `docs/plans/YYYY-MM-DD-<topic>.md` with explicit status (`Draft`, `Approved`, `Implemented`, or `Superseded`) and reach GitHub through authorized commit/push work. Temporary drafts, private mappings, backups, and diagnostic output remain in ignored local locations.
- Finalize plans before delivery, link the maintained specification and tracking GitHub issue for routine delivery status, and avoid follow-up documentation-only commits solely to synchronize routine deployment status. Design approval does not imply implementation or delivery authorization.
- [Adopted cleanup decisions](decisions/rules-cleanup-decisions.md) record policy rationale; active procedures are maintained in `AGENTS.md`, `docs/project-workflow.md`, and `docs/operations/project-workflow-procedures.md`.
- Historical plan, decision, and delivery summaries (October–December 2026) are archived in the [plan and decision index](releases/plan-and-decision-index.md).

When documents disagree, reconcile the affected maintained sources against implementation and release evidence. Do not silently change business contracts or infer live environment state from local code. All clients use the project-owned workflow and repository-native skills. No global workflow plugin installation or project disable override is assumed. [Client guidance](operations/coding-environment.md) and [compatibility rules](operations/project-workflow-procedures.md#client-and-skill-compatibility) own current behavior.

## Rules review remediation

The [Agent verification loop plan](plans/2026-11-03-agent-verification-loop.md) records the registry, local executor, fixed CI core and deterministic documentation checks. Current command semantics are maintained in [local testing](local-testing.md#verification-entry-point).

The [2026-10-30 review and plan](plans/2026-10-30-rules-review-and-remediation.md) records documentation remediation and separately open implementation/evidence items. Auth owns access exceptions; API owns DTOs/compatibility; product specifications own formulas and visible behavior; data model owns persistence; time policy owns date conventions; local testing owns commands and login/viewports; the TEST contract owns release gates. Other documents summarize and link rather than copying complete contracts.
