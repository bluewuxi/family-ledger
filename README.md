# 金财屋 / Family Ledger

`family-ledger`（金财屋 / Family Ledger）是一个默认中文、支持英文的家庭投资账务 Web 应用，用于少数家庭成员跟踪美股/ETF、港股、A 股 ETF/基金、新西兰 PIE 基金和现金账户。

Family Ledger (金财屋), maintained in the `family-ledger` repository, is a bilingual family investment ledger with Simplified Chinese as the default for a small number of family members tracking US stocks/ETFs, Hong Kong stocks, China A-share ETFs/funds, NZ PIE funds, and cash accounts.

## Features and status

- Investment accounts, instruments, transactions, holdings, account/holding details, performance charts and monthly reviews.
- Shared investment groups, reporting-currency selection, Chinese/English UI and paired light/dark themes.
- Scheduled prices, FX and portfolio snapshots, source provenance and administrator data maintenance.
- Spending statement imports, family cashflow queries and education reserves.
- Lambda/DynamoDB opaque-session authentication, viewer account visibility, administrator management, backup/restore tooling and API error tracking.

PROD and isolated TEST are running with separate AWS resources and databases. The maintained main branch corresponds to PROD; test corresponds to TEST. Both have configured automatic publication and scheduled jobs. PROD uses the original real-data database; TEST is never a source for PROD data. See [deployment](docs/deployment.md) for release boundaries and dated acceptance evidence.

Tax assistance, user-facing CSV export and remaining hardening/acceptance work are tracked in the [roadmap](docs/roadmap.md). Historical task records retain their original validation limits; local implementation does not establish new live acceptance.

## Architecture

React/TypeScript/Vite on private S3/CloudFront calls API Gateway/Lambda. Supabase Postgres stores ledger data; DynamoDB stores opaque authentication sessions. EventBridge Scheduler invokes Lambda jobs. Server-side code owns financial calculations and authorization.

| Location | Responsibility |
| --- | --- |
| apps/web | UI and API client |
| apps/api | Authorization and business services |
| apps/jobs | Trusted market-data and snapshot batches |
| packages/shared | Shared contracts, validation and calculations |
| supabase | Versioned migrations and instrument metadata seed |
| infra/aws | AWS templates and deployment parameters |
| scripts | Local tooling, reviewed verification and operator commands |

## Local development

Install the workspace with Corepack and the pnpm version pinned in package.json:

```powershell
corepack pnpm install
```

Follow [local setup](docs/local-testing.md#prerequisites) for ignored .env.local and operator-provided TEST configuration. Local API startup can connect to real TEST data; it is not a disposable fixture environment. Frontend configuration is public: VITE_API_BASE_URL is the API URL. AUTH_TABLE_NAME and database metadata belong to the server. Server secrets are resolved at runtime through SSM/Secrets Manager; never put resolved secrets in frontend values, logs or Git. Deployed frontend routing comes from generated public config.json. See [environment requirements](docs/deployment.md#environment-requirements).

Start API and frontend in separate terminals:

```powershell
corepack pnpm dev:api
corepack pnpm --filter @family-ledger/web exec vite --host 127.0.0.1 --port 5181 --strictPort
```

## Validation

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- plan --changed
```

Run affected checks through the [reviewed verification entry point](docs/local-testing.md#verification-entry-point). Documentation-only changes use semantic, link and diff checks; skill changes also require metadata validation. Connected smoke tests, migrations, seeds, repairs and deployment are operator actions with their own authorization; they are not routine setup or isolated verification. Authenticated UI changes retain the [real-login and viewport procedure](docs/local-testing.md#authenticated-browser-acceptance).

## Contributing and delivery

Use [AGENTS.md](AGENTS.md) and the repository-native [ledger-workflow](.agents/skills/ledger-workflow/SKILL.md). No global workflow plugin is required. At [finalized solution, design or plan approval and commit authorization](docs/project-workflow.md#issue-and-branch-checkpoints), reuse the task issue and branch or create a missing tracking issue unless the user opts out, while keeping discussion, existing-issue edits, implementation and delivery separately governed. Preserve existing branch names. Preview new local `task/<topic>` branches from confirmed `main` by default or a user-selected base. Record [AI participation](docs/operations/project-workflow-procedures.md#commit-attribution) per commit. [Delivery](docs/operations/project-workflow-procedures.md#delivery-scope-and-workflow) remains TEST-first with separate main promotion. Failed automation grants no manual-publication permission.

Migration SQL and the instrument metadata seed are version-controlled under supabase. Applying them to either real-data environment requires target-specific authorization and the [database lifecycle](docs/deployment.md#launch-and-database-lifecycle); do not replay all SQL or seed a shared database as a setup step.

Use the [documentation map](docs/README.md) for maintained API, auth, data, UI and product contracts, operator procedures, plans and historical releases. [Coding environment operations](docs/operations/coding-environment.md) owns client integration and skill discovery limits.
