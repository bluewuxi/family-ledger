# Project Rules

## Product and scope

- `family-ledger` (金财屋 / Family Ledger) defaults to Simplified Chinese. Typically 1–3 members track US/HK/China investments, NZ PIE funds and cash.
- Protect PROD's original database and isolated TEST's restored copy as production data. Branch/environment names never authorize fixtures, cleanup, promotion or TEST-to-PROD copying. Follow the [database lifecycle](docs/deployment.md#launch-and-database-lifecycle).
- `viewer` is read-only except for [documented endpoints](docs/auth.md#enforcement). `admin` manages ledger and access. Servers enforce roles. UI checks are hints and RLS is defensive.
- Prefer [simplicity](docs/project-workflow.md#benefit-and-maintenance-cost). No teams, organizations, workspaces, invitations, permission matrices, complex RBAC, always-on backend, unnecessary microservices, core-ledger DynamoDB or full tax engine unless explicitly requested. Decide sources before price scraping. Never promise tax compliance.
- `apps/web` handles UI and tokens, `apps/api` authorization and business rules, `apps/jobs` trusted batches and `packages/shared` contracts and calculations. The frontend never writes investment tables directly, holds server secrets or decides investment/tax results. Use strict TypeScript, minimal dependencies, PostgreSQL `numeric` and [authoritative arithmetic](docs/data-model.md#financial-values).
- Use English for prose, plans, comments and identifiers. In all tracked Markdown, use English for headings, business rules, formulas, technical explanations, examples and UI references. Match English UI resources and link to the [shared glossaries](docs/specs/ui-internationalization.md#ui-glossary) first. Put necessary document-specific English and Simplified Chinese mappings in a final `UI glossary`. Preserve product names, required source data, bank fields, import match strings, exact quotations and acceptance evidence. Only the root README has a bilingual opening. Chinese remains appropriate for the UI and conversation.
- Never commit or log secrets or return internal traces or service secrets. Only [active-role and extra-password-gated trading-password reveal](docs/auth.md) may return an application secret. Never log or back up plaintext. Keep it out of browser storage. Only public values in frontend environments. Keep server Supabase keys out of frontend code, bundles, logs and Git. Resolve server secrets at runtime from SSM/Secrets Manager. Never hard-code account IDs, bucket names, ARNs or credentials.

## Work and authorization

- Check branch, HEAD and staged/unstaged/untracked ownership before edits, delivery or version-specific review. Preserve work. Follow [task branches](docs/project-workflow.md#task-branches). Never automatically stash, discard or mix work. Direct `main` or `test` edits and commits need a bounded exception. Worktrees and unrelated switches need explicit authority.
- Apply [issue and branch checkpoints](docs/project-workflow.md#issue-and-branch-checkpoints). Approving a finalized solution, design or implementation plan directly authorizes reusing or creating a missing tracking GitHub issue without asking again (unless the user opts out), while granting no implementation or delivery authority. Implementation or finish alone grants no delivery. Follow [delivery scope](docs/operations/project-workflow-procedures.md#delivery-scope-and-workflow) and clarify ambiguous targets.
- Migrations, data repair, independent infrastructure/configuration changes, automation activation and manual deployment/bootstrap/recovery need specific authority and operator procedures. Never bypass failed, blocked or disabled automation or publish manually in its place.
- Preserve real-user login and the full viewport procedure. [Report implementation, deployment and UI acceptance separately](docs/operations/project-workflow-procedures.md#completion-reporting), including pure repairs and mixed UI work. Never claim unperformed checks passed.

## Task entry and reading

Narrow explanations and source-specific read-only questions need only root and source. For substantive work all clients use [ledger-workflow](.agents/skills/ledger-workflow/SKILL.md) and [phase routing](docs/project-workflow.md#reading-by-task-phase). Read root-to-target instructions and relevant sections before acting. Reuse current readings. Include scopes in handoffs.

Combine rows for affected behavior and dependencies. Change contracts only as authorized. Update owners and uncommitted designs/plans [in place](docs/project-workflow.md#documentation-maintenance). Use the [map](docs/README.md#maintained-sources) for owners and [roadmap](docs/roadmap.md) for affected priorities or status.

| Affected behavior | Required contracts |
| --- | --- |
| Architecture/shared interfaces | [Architecture](docs/architecture.md), [API](docs/api.md) / [data model](docs/data-model.md) sections |
| Identity/permissions/endpoints | [Auth](docs/auth.md), relevant [API](docs/api.md) |
| UI/browser checks | [UI guidelines](docs/frontend-guidelines.md), [authenticated acceptance](docs/local-testing.md#authenticated-browser-acceptance), product spec |
| Dates/timestamps/business dates/schedulers | [Time policy](docs/time-policy.md), storage/job contracts |
| Valuation/dashboard/holdings/performance/charts | [Investment overview](docs/specs/investment-overview.md), API/data model, [validation](docs/local-testing.md#validation) |
| Price/FX/freshness/snapshots | Time policy, [market data](docs/data-model.md#market-data-foundation) / [snapshots](docs/data-model.md#portfolio-valuation-snapshots), investment contracts, [jobs](docs/operations/project-workflow-procedures.md#jobs-and-market-data) / [scheduling](docs/deployment.md#scheduled-jobs) |
| Spending/education | [Spending](docs/specs/spending.md) / [education reserve](docs/specs/education-reserve.md), API/data model |
| Delivery/migration/infrastructure | Delivery scope, [TEST](docs/test-auto-deployment.md) / [PROD](docs/prod-auto-deployment.md) / [deployment](docs/deployment.md) and [Windows procedure](docs/operations/project-workflow-procedures.md#applying-database-migrations-on-windows) before applying migrations |
| Skill/client installation or troubleshooting | [Client operations](docs/operations/coding-environment.md), [compatibility](docs/operations/project-workflow-procedures.md#client-and-skill-compatibility), client guidance |

## Validation

Code completion requires focused checks and these commands.

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
```

For docs or instructions check meaning, consistency, links and `git diff --check`. [Validate changed skills](docs/operations/coding-environment.md#shared-discovery-and-compatibility). Typecheck/build only for executable or build-input changes. Read-only work uses evidence review. Mixed scope combines requirements. Classify [actual effects](docs/local-testing.md#verification-entry-point) and apply [validation](docs/project-workflow.md#validation) and [review](docs/project-workflow.md#review), including independent L2/L3 review.
