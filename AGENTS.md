# Project Rules

## Product and scope

- Repository/package: `family-ledger`; user-facing names: `金财屋` / `Family Ledger`. This bilingual (Simplified Chinese by default) ledger usually serves no more than three family members across US/HK/China investments, NZ PIE funds and cash.
- PROD uses the original real-data database; isolated TEST has its own restored database. Both require production-level care. Environment/branch names never authorize fixtures, cleanup, data promotion or TEST-to-PROD copying. Follow the [database lifecycle](docs/deployment.md#launch-and-database-lifecycle).
- Keep `viewer` read-only and `admin` responsible for ledger/access management, with only [documented endpoint exceptions](docs/auth.md#enforcement). Prefer the [simplest sufficient solution](docs/project-workflow.md#benefit-and-maintenance-cost). No teams, organizations, workspaces, invitations, permission matrices, complex RBAC, always-on backend, unnecessary microservices, core-ledger DynamoDB or full tax engine unless explicitly requested. Price scraping needs a source decision; tax features must not promise compliance.
- Stack: React/TypeScript/Vite; private S3/CloudFront → API Gateway/Lambda API → Supabase Postgres; Scheduler/Lambda jobs. Lambda/DynamoDB own opaque-session auth. `apps/web` owns UI/token acquisition, `apps/api` authorization/business rules, `apps/jobs` trusted batches, and `packages/shared` cross-layer contracts/calculations. Migrations, seeds and AWS templates live under `supabase/` and `infra/aws/`; follow [architecture](docs/architecture.md#code-organization).
- The frontend never writes investment tables directly, holds server secrets, or authoritatively calculates investments/tax or permissions. Server role checks are authoritative; UI checks are hints and RLS is defensive. Use strict TypeScript, minimal dependencies, PostgreSQL `numeric` and [authoritative financial arithmetic](docs/data-model.md#financial-values).
- Repository prose, plans, comments and identifiers use English. Chinese is for UI/product names, exact labels and source data/quotations requiring it; conversation may be Chinese. The root README opening alone retains its Chinese description with an equivalent English description.
- Never commit/log secrets or expose service secrets/internal stack traces in API responses. The sole application-secret response exception is the [active-role and extra-password-gated trading-password reveal](docs/auth.md); never log, back up or persist its decrypted value in browser storage. Keep server Supabase keys out of frontend code/bundles/logs/Git; frontend environment values are public only. Resolve server secrets at runtime from SSM/Secrets Manager; never hard-code account IDs, bucket names, ARNs or credentials.

## Work and authorization

- Inspect branch, HEAD and staged/unstaged/untracked ownership before edits, delivery or version-specific reviews. Develop on one same-task `codex/<topic>` branch from confirmed `test`; development authorizes its local creation, not delivery. Never automatically stash, discard or mix existing work. Direct `main`/`test` edits/commits need a bounded exception; worktrees and unrelated switches need explicit authorization. Follow [task branches](docs/project-workflow.md#task-branches).
- Implementation/finish requests authorize changes, validation, review and summary, not issue creation, commit, push or deployment. Preserve existing explicit authority. Release integration is TEST-first; task-branch push grants no TEST integration/publication, and main promotion/PROD publication remain separate. Before delivery read [delivery scope](docs/operations/project-workflow-procedures.md#delivery-scope-and-workflow), including target-specific authority and automatic-deployment/monitoring rules.
- Migrations, data repair, independent infrastructure/configuration changes, automation activation and manual deployment/bootstrap/recovery need effect-specific authorization. Never bypass blocked/failed/disabled automation or substitute manual publication. Follow the owning operator contract; clarify ambiguous release targets.
- Preserve real-user login and the [full authenticated viewport procedure](docs/local-testing.md#authenticated-browser-acceptance). Never claim unperformed checks passed. Report implementation, deployment and visual acceptance separately under [completion reporting](docs/operations/project-workflow-procedures.md#completion-reporting), including pure data repairs and mixed UI work.
- Within the same uncommitted scope, revise existing design/plan documents to the final agreed result; avoid amendment narratives. Preserve useful rationale, evidence and committed history under [documentation maintenance](docs/project-workflow.md#documentation-maintenance).

## Task entry and reading

For narrow explanations or source-specific read-only questions, use resident root rules and read the affected source; no full-workflow startup is needed. Design/planning, diagnosis, code/operation reviews, edits and delivery require the [core workflow](docs/project-workflow.md) and applicable [phase procedures](docs/project-workflow.md#reading-by-task-phase) before their effects. Reuse current readings. Read root-to-target `AGENTS.md` and affected contracts before their work; include them in handoffs. Native discovery or unread links are not evidence of reading.

[ledger-workflow](.agents/skills/ledger-workflow/SKILL.md) is the portable repository entry. Load brainstorming, planning or debugging skills only for their selected capability; skills, plans and agent rulings add no authorization. Project entry must work without user-profile files. Client setup/history belongs in [coding environment operations](docs/operations/coding-environment.md) and its repository-native skill guidance.

Read only relevant contract sections, combining triggers by affected behavior and dependencies. Preserve maintained contracts unless an explicit request authorizes their change; update affected specifications/docs when decisions change. Use the [documentation map](docs/README.md#maintained-sources) to locate an owner and [roadmap](docs/roadmap.md) only for affected status/priorities.

| Affected behavior | Required contracts |
| --- | --- |
| Architecture/shared interfaces | [Architecture](docs/architecture.md), relevant [API](docs/api.md) / [data model](docs/data-model.md) sections |
| Identity/permissions/endpoints | [Auth](docs/auth.md), relevant [API](docs/api.md) contracts |
| UI/browser checks | [Frontend guidelines](docs/frontend-guidelines.md), [authenticated acceptance](docs/local-testing.md#authenticated-browser-acceptance), affected specification |
| Dates/timestamps/business dates/schedulers | [Time policy](docs/time-policy.md), affected storage/job contracts |
| Valuation/dashboard/holdings/performance/charts | [Investment overview](docs/specs/investment-overview.md), API/data-model sections, [validation](docs/local-testing.md#validation) |
| Price/FX/freshness/snapshots | Time policy, [market data](docs/data-model.md#market-data-foundation) / [snapshots](docs/data-model.md#portfolio-valuation-snapshots), affected investment contracts, [jobs](docs/operations/project-workflow-procedures.md#jobs-and-market-data) / [scheduling](docs/deployment.md#scheduled-jobs) |
| Spending/education | [Spending](docs/specs/spending.md) / [education reserve](docs/specs/education-reserve.md), relevant API/data-model sections |
| Delivery/migration/infrastructure | Delivery scope, applicable [TEST](docs/test-auto-deployment.md) / [PROD](docs/prod-auto-deployment.md) / [deployment](docs/deployment.md) contracts; [Windows procedure](docs/operations/project-workflow-procedures.md#applying-database-migrations-on-windows) before applying migrations |
| Skill/client installation or troubleshooting | [Client and skill operations](docs/operations/coding-environment.md), [compatibility](docs/operations/project-workflow-procedures.md#client-and-skill-compatibility), affected client guidance |

## Validation

Code completion requires affected focused checks plus:

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
```

Documentation/instruction-only work needs semantic/consistency/link review and `git diff --check`; changed skills also need [skill validation](docs/operations/coding-environment.md#shared-discovery-and-compatibility). No typecheck/build unless executable behavior or build inputs change. Read-only work uses evidence review; mixed scope combines requirements. Classify actual check effects through [local testing](docs/local-testing.md#verification-entry-point); apply [workflow validation](docs/project-workflow.md#validation) and [review](docs/project-workflow.md#review), retaining L2/L3 independent-review gates.
