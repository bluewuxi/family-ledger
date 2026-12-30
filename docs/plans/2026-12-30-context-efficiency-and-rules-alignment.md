# Context Efficiency and Rules Alignment Plan

**Status:** Implemented (2026-12-30; local implementation, validation, and independent L2 review complete on `task/context-rules-alignment`).
**Tracking issue:** [GitHub Issue #171](https://github.com/bluewuxi/family-ledger/issues/171)
**Branch:** `task/context-rules-alignment` from `main` (`82f9726909b0a69e4185c1b3932172aae030a1c3`)
**Risk level:** L2 (operational safety guidance, instruction/policy owners, and client permission rules; requires one whole-scope L2 independent review)
**Governing contracts:** [Project rules](../../AGENTS.md), [Project Workflow](../project-workflow.md), [Project Workflow Procedures](../operations/project-workflow-procedures.md), [Market Data and Jobs Operations](../operations/market-data-jobs.md), [Coding Environment](../operations/coding-environment.md), [Project Workflow Selection Design](../specs/2026-12-09-project-workflow-design.md), [Local Testing](../local-testing.md), [Deployment](../deployment.md), [TEST Automatic Deployment](../test-auto-deployment.md), [PROD Automatic Deployment](../prod-auto-deployment.md), [Time Policy](../time-policy.md), [Rules Cleanup Decisions](../decisions/rules-cleanup-decisions.md)

## Goal, Scope, and Trade-Offs

Eliminate operational, permission, and policy contradictions across maintained instructions and runbooks, restore `AGENTS.md` to its Phase 6.4A budget, and reclaim context across high-volume maintained docs (`docs/local-testing.md`, `docs/README.md`, `docs/operations/project-workflow-procedures.md`, `docs/deployment.md`, `docs/test-auto-deployment.md`, `docs/api.md`, `docs/data-model.md`) while preserving every authorization, financial, review, and verification gate.

- **Non-goals:** No changes to financial/date/auth business rules, CI/CD release gates, AWS infrastructure, database schemas, or legacy `package.json` deployment scripts. Historical `docs/plans/` and `docs/releases/` records are preserved (moved historical narratives go into `docs/releases/`). No commit, push, PR, or deployment is authorized by this plan.
- **Benefit and maintenance cost:** Fixing stale lock paths, contradictory PROD/skip/FundRock/runtime-config state, and OpenCode glob gaps prevents operator mistakes and missed permission prompts at minimal ongoing cost. Moving append-only historical logs out of active runbooks and adding lightweight section indexes cuts recurring agent read volume across every future task without adding new tooling.

## Stages

### Stage 1 — Reconcile Operational and Policy Conflicts (Docs-Only)

- [x] Fix stale-lock recovery guidance (`/fl/test/delivery/lock` and `/fl/prod/delivery/lock` with exact attempt/journal reconciliation, durable checkpoint inspection, verified lock ownership, and separate recovery authorization under `docs/operations/fl-test-rebuild.md#failure-recovery-and-later-transitions`), `fl-test` Environment name, `main`-promoted dispatch note, and PROD publisher status in `docs/test-auto-deployment.md`.
- [x] Reconcile PROD publisher status, `main` CI description, FundRock archive/schedule status, daily 06:30 snapshot status, production-started wording, runtime `/config.json` publication (`publishNewWeb` reading the validated `ApiUrl` stack output matching `ApiDomainName`), Settings/authorized recovery guidance for the extra-password gate (removing the executable `aws ssm put-parameter --overwrite` and legacy backfill commands), and unbound `.env.test`/`.env.prod` wording in `docs/deployment.md`.
- [x] Reconcile PROD publisher activation wording and isolated runtime `/config.json` publication (`publishNewWeb` reading the validated `ApiUrl` stack output matching `ApiDomainName`) in `docs/operations/project-workflow-procedures.md`.
- [x] Reconcile FundRock schedule status and fix the misrouted anchor (`#client-and-skill-compatibility` -> `project-workflow.md#workflow-selection`) in `docs/time-policy.md`.
- [x] Reconcile isolated deployment-skip status and workflow file ownership in `docs/decisions/rules-cleanup-decisions.md`.
- [x] Clean up stale `(local implementation)` / `(local)` headings on deployed features in `docs/api.md`, `docs/auth.md`, `docs/data-model.md`, `docs/local-testing.md`, and `docs/time-policy.md`, preserving `#spending-imports-local` and `#simplified-market-availability-local-implementation` anchors.

### Stage 2 — Harden OpenCode Permission Globs (Executable Tooling + Client Config)

- [x] Upgrade single-level patterns (`*/AGENTS.md`, `.agents/*`, `.opencode/*`, `.codex/*`, `*/.env*`, `.local/*`, `**/secrets/*`) to recursive globs (`**/AGENTS.md`, `.agents/**`, `.opencode/**`, `.codex/**`, `**/.env*`, `.local/**`, `**/secrets/**`) and add `docs/operations/market-data-jobs.md` to protected edit rules in `.opencode/opencode.jsonc` and `scripts/coding-environment/config.ts`.
- [x] Expand negative mutation and nested-path regression checks in `scripts/verify-coding-environment.ts` covering nested policy/secret paths and `docs/operations/market-data-jobs.md`.
- [x] Review exact file diffs (zero new I/O, network, subprocess, or environment effects) and update audited fingerprints in `scripts/verification/registry-data.json`.

### Stage 3 — Reclaim Entry and Workflow Context Budget (Docs-Only)

- [x] Trim `AGENTS.md` from 7,106 to 6,484 normalized LF characters (within the 5,500–6,500 target) while preserving all safeguards and citing `verify:docs` in `## Validation`.
- [x] Extract `Jobs and market data` from `docs/operations/project-workflow-procedures.md` into `docs/operations/market-data-jobs.md`, register it in `scripts/verification/docs-policy.json` and `docs/README.md`, protect it under OpenCode `edit -> ask` rules, and retarget maintained callers (`AGENTS.md`, `apps/jobs/AGENTS.md`, `docs/architecture.md`, `docs/deployment.md`) plus historical plan callers (`docs/plans/2026-12-22-investment-market-calendars.md`, `docs/plans/2026-12-27-market-sessions.md`).
- [x] Move retired legacy `Bootstrap` / `deploy:register:test` / `deploy-aws.ts` procedures out of `docs/test-auto-deployment.md` and `docs/deployment.md` into `docs/releases/test-release-history.md`, keeping one-line historical pointers.
- [x] Confirm `docs/specs/2026-12-09-project-workflow-design.md` remains synchronized.

### Stage 4 — Declutter High-Volume Downstream Docs (Docs-Only)

- [x] Move dated/historical feature-verification sections (including `Frontend startup and bundle sizes` and its sole internal target `#phase-3-investment-language-fixtures`) out of `docs/local-testing.md` into `docs/releases/feature-verification-history.md` while preserving all externally referenced anchors (`#prerequisites`, `#authenticated-browser-acceptance`, `#validation`, `#command-effects`, `#verification-entry-point`, `#spending-import-context-lookup`, `#planning-and-running-checks`, `#loading-and-account-detail-verification-2026-10-12`, `#spending-imports-local`, `#isolated-import-and-drawer-acceptance`, `#mobile-investment-fixtures`), retargeting historical plan callers (`docs/plans/2026-11-05-interface-refinement.md`, `docs/plans/2026-12-22-investment-market-calendars.md`), and adding a compact top-of-file section index.
- [x] Move the historical `Plans and decisions` log out of `docs/README.md` into `docs/releases/plan-and-decision-index.md`, leaving a concise pointer in `docs/README.md`.
- [x] Add compact top-of-file section indexes (no content deletion) to `docs/api.md` and `docs/data-model.md`.
- [x] Reconcile audited `scripts/verification/docs-policy.json` fingerprint in `scripts/verification/registry-data.json` after reviewing exact changes.

## Normalized Character Comparison (Baseline `82f9726` vs. Final Working Tree)

Measured with LF normalization (characters do not measure billed tokens):

| Maintained file | Before (`82f9726`) | After | Delta |
| --- | ---: | ---: | ---: |
| `AGENTS.md` | 7,106 | 6,484 | -622 |
| `.agents/skills/ledger-workflow/SKILL.md` | 1,103 | 1,103 | 0 |
| `docs/project-workflow.md` | 23,272 | 23,272 | 0 |
| `docs/operations/project-workflow-procedures.md` | 25,960 | 21,843 | -4,117 |
| `docs/operations/market-data-jobs.md` *(new)* | 0 | 4,736 | +4,736 |
| `docs/local-testing.md` | 69,857 | 39,143 | -30,714 |
| `docs/README.md` | 25,150 | 9,434 | -15,716 |
| `docs/deployment.md` | 32,285 | 31,356 | -929 |
| `docs/test-auto-deployment.md` | 22,001 | 19,824 | -2,177 |
| `docs/api.md` *(added top index)* | 86,548 | 87,692 | +1,144 |
| `docs/data-model.md` *(added top index)* | 63,242 | 64,232 | +990 |
| **Total across listed maintained files** | **356,524** | **309,119** | **-47,405** |

## Execution Evidence

- **Implementation:** Complete locally on `task/context-rules-alignment` (Stages 1–4 implemented, plus all five verified third-party review findings resolved; no Git commit, push, PR, or deployment performed).
- **Validation:** Passed (`corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm verify:checks -- run --check verify:docs --check verify:coding-environment --check verify:tooling-fixtures --check verify:input-evidence --check verify:ci-policy`, `corepack pnpm verify:docs-tests`, `git diff --check`, and cross-repo link/anchor scan across all plans, releases, specs, evaluations, and roadmaps with 0 broken links).
- **Independent review:** Approved (initial whole-scope L2 independent review resolved 3 Stage 1 wording findings; subsequent third-party review surfaced 5 additional valid findings—P1 lock-recovery safeguards in `docs/test-auto-deployment.md`, P1 removal of executable `aws ssm put-parameter --overwrite` against `/fl/test/secrets/trading/gate-verifier` in `docs/deployment.md`, P2 adding `docs/operations/market-data-jobs.md` to OpenCode `edit -> ask` permissions/validation/fixtures, P2 correcting `ApiUrl` stack output vs `ApiDomainName` parameter, and P3 repairing 5 broken incoming links in 3 historical plans—all resolved and approved in the focused independent L2 follow-up review with no remaining material findings).
- **Visual acceptance:** Not applicable (no frontend UI/layout/copy/behavior code changes).
- **Delivery tracking:** [GitHub Issue #171](https://github.com/bluewuxi/family-ledger/issues/171).
