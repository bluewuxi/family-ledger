# Project Workflow Procedures

Read only procedures required by the [task phase](../project-workflow.md#reading-by-task-phase). The [core workflow](../project-workflow.md) owns bootstrap, risk, review and validation. These procedures retain their existing authorization and safety gates.

## Task shortcuts

These procedures work from the repository root in any client. Use the relevant section and reuse current readings.

### Start

Follow the [ledger-workflow skill](../../.agents/skills/ledger-workflow/SKILL.md) for [bootstrap and recovery](../project-workflow.md#shared-task-bootstrap). Reconcile the request, authorization, applicable contracts and existing work before acting. For a long task likely to span sessions, [start a handoff](#handoff) once scope and branch are clear.

Before editing a spending import source, optionally run `corepack pnpm verify:checks -- context --source <path>` to find checks, effects and fixtures in the [catalog](../../scripts/verification/features.json). Search the linked spec and fixture for the exact wording and assertions.

### Verify

Use [Start](#start) if bootstrap is missing. Read [validation](../project-workflow.md#validation), [review](../project-workflow.md#review) and the [verification entry point](../local-testing.md#verification-entry-point). Select checks for the changed inputs, classify their actual effects and keep all required checks. Review blocked recommendations under their own procedures.

### Handoff

Use [Start](#start) if bootstrap is missing. For long tasks, default to a [portable handoff](coding-environment.md#portable-handoff) at session changes or before compaction. Run `coding:env -- task start` once with a fresh ID, explicit paths and contracts. At a checkpoint, use `task save` with a curated brief covering applicable instruction and contract sections, decisions, actual checks and outstanding work. Leave client, provider and model as `unknown` until observed.

On continuation, run `task inspect` first. Review drift, read applicable sections and reconcile authorization against the original request. Fingerprints alone cannot establish understanding or permission.

<a id="superpowers-compatibility"></a>

## Client and skill compatibility

Repository-native skills and client tools apply this shared workflow; they do not own additional authorization. [Client integration guidance](coding-environment.md) owns current setup and acceptance limits. The project requires no globally installed workflow plugin.

Apply local workflow selection instead of unconditional upstream design ceremonies. The selected project route owns capability and review selection; a skill's internal references do not automatically upgrade the route, dispatch agents or add review gates. Apply the [independent-review triggers](../project-workflow.md#review), including specific protected-contract requirements; this is not a blanket waiver of independent review. Follow the selected checkout/branch policy, omit automatic design/per-task commits without commit authorization, and use the project delivery workflow instead of generic branch/worktree/merge menus. Formal document locations follow this workflow, rather than upstream template defaults. Use appropriate documentation/styling evidence and existing verification scripts instead of artificial tests or a new test framework; prefer a failing focused check for business logic and do not delete user code merely because it predates TDD.

Implementer/reviewer are responsibilities, not model assignments or mandatory process counts. Shared policy prescribes observable capabilities and evidence. Client adapters own native tool invocation; clients own providers, model/default selection and reasoning settings. Upstream cost/routing advice must not prescribe model tiers, inspect private catalogs/connections or change global configuration. A model/client change needs no project-rule edit and grants no authority. Use actual available capabilities; labels alone establish neither review independence nor correctness.

Installing or activating optional client plugins requires its own applicable scope and client compatibility evidence; historical plugin acceptance is not a current prerequisite.

## Jobs and market data

For [observed sessions](../plans/2026-12-27-market-sessions.md), apply these gates separately in each environment.

1. Verify schema, readers, writers, backup and restore compatibility. An empty policy allows manual comparison only. With separate operator approval, use `comparison-v1` from an explicit start date for scheduled comparisons. This mode cannot promote itself. Compare all six venues, local dates and legacy versions. In the [history trial](../specs/2026-12-27-market-sessions-design.md#test-history-comparison-approved-december-30), skip the secondary after valid primary activity. Infer weekday closure on the first qualifying pair of histories after the publication window. Preserve actual provider outcomes and cache indicators. Record disagreements with annual calendars. Check shortened sessions, a holiday, weekends, joint publication, cached responses, retries and a verified open predecessor. Investigate every discrepancy, especially Arca proxy conflicts.
2. Keep regular confirmation windows for positive activity even without a close. Allow at least 30 minutes after the regular close for negative evidence. Retry after at least 15 elapsed minutes and no earlier than the 06:30 Shanghai window. After three unresolved observations defer automatic checks by a day. Each follow-up handles up to 12 venue dates, including missing rows in the prior 14 days and older due records. For longer gaps reconcile job logs against each expected date and request missing dates explicitly. Protected reviewed decisions and venue trades require explicit review. End scheduled comparison checks on inferred closure. The separate overlapping recovery checks apply only to active listed decisions.
3. Do not switch with unresolved discrepancies, missing predecessors or unverified source independence. Public cache headers alone cannot certify fresh independent negative observations. Leave uncertain dates pending. The comparison trial accepts correlated delay risk without certifying negative evidence. Verify transport certification and prior observation wiring before enabling inferred closures for valuation. Confirm an environment-specific future `listed-v1` effective date separately. Preserve historical rules and reminders until the corresponding new-policy venue date has an open or closed decision. Keep legacy mappings for replay, configuration and backup validation.
4. In maintenance, check the true price date and source, automatic recovery and any conflicting trades. Watch missing open days 1–2, remind on 3–5 and request admin review from day 6. Confirm, block unsafe carry or revoke by explicit date with a reason. Preview listing repair bounds and separate fund timing changes. Refresh and check pending work and corrected valuations. Only supported Yahoo daily history accepts a targeted retry. Other missing data stays visible for review.
5. If checks fail, stop the switch. After activation preserve decisions, pending work and audit history, pause affected publication under operator authority and assess recovery against verified coverage and backups. Never erase the boundary, silently revert dates to expired calendars or run shared historical repairs without separate approval.

Review [market calendars](../../packages/shared/src/marketCalendar.ts) each October 1 and begin updating November 1. Check SSE and SZSE separately. Verify official venue notices, exceptional closures, reopenings and abbreviated sessions. Keep predecessor coverage across years, preserve prior evidence and review the date-level impact before changing the version, review date, source and bounds. Retain uncovered dates when evidence is incomplete. Run the snapshot availability, portfolio, recovery and catch-up fixtures. Check each dependency of combined funds and address the earliest expiry first. Maintenance marks 60, 30 and 7 days remaining, includes day zero and reports a gap after expiry. Repeat immediately for exceptional notices. Changes to historical eligibility need separate approval.

For jobs and market data, inspect existing `apps/jobs/src` patterns and relevant `scripts/verify-*` scripts first. Reuse provider interfaces, job/provider run logging, idempotent inserts, SSM secrets, Scheduler metadata, and redacted structured logs. Do not introduce scraping or another provider approach without a clear data-source decision.

## Frontend verification and runtime configuration

Follow [frontend guidelines](../frontend-guidelines.md) for mobile layout and shared navigation, and [authenticated browser acceptance](../local-testing.md#authenticated-browser-acceptance) for startup guidance, user agreement/login/readiness, and all five viewport requirements.

The deployed web app uses runtime configuration. `scripts/deploy-aws.ts` writes `apps/web/dist/config.json` during `deploy:web:<env>` from `infra/aws/parameters.<env>.json` and `.env.<env>`. Inspect that runtime file for deployed API URL problems. Do not hardcode `VITE_API_BASE_URL`, create temporary Vite env files, or change Vite `envDir` as a deployment fix; Vite env values are only the local-development fallback.

## Applying database migrations on Windows

Migrations live in `supabase/migrations`. Do not assume `psql` is unavailable because `Get-Command psql` fails. Search common installation locations first:

```powershell
Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter psql.exe -ErrorAction SilentlyContinue
Get-ChildItem "C:\Program Files" -Recurse -Filter psql.exe -ErrorAction SilentlyContinue
```

Use the full executable path or temporarily add its bin directory to PATH. Read Supabase connection values from environment files and resolve the password from AWS SSM. Never print passwords, service keys, or secret-bearing connection strings. Fall back to a temporary Node `pg` client only if `psql` cannot be found or run. Keep SQL idempotent where practical and verify the target schema afterward. TEST migration verification and registration must also follow [the deployment contract](../test-auto-deployment.md).

## Delivery scope and workflow

Implementation or “finish” requests alone stop after changes, applicable validation, review and a summary. Apply [issue and branch checkpoints](../project-workflow.md#issue-and-branch-checkpoints) when the user approves a finalized solution, formal design or plan, or authorizes a commit (including a necessary commit covered by the requested delivery); solution, design or plan approval directly authorizes creating a missing tracking issue without asking again unless the user opts out. Preparing a proposed commit for review alone grants no issue write or commit. Preserve existing authorization and explicit limits without repeated questions.

Before requesting operation authorization, prepare the concrete reviewable scope under its owning runbook: exact change/deletion and retention targets, required IAM delta, temporary-policy revocation, locks, failure/recovery boundaries and acceptance checks. Reuse explicit authorization already covering those effects. Newly discovered permissions, data changes, force deletion or recovery outside that scope remain separate decisions; preparing a package does not grant blanket failure-repair authority. Continue authorized preparation and unaffected work before presenting the unresolved boundary.

Task-branch commits are development history, not release acceptance. All changes intended for release integration enter `test` first by authorized integration of the selected task scope, then pass applicable local checks, hosted CI and configured TEST qualification before separately authorized `test` to `main` promotion. Documentation/tooling changes have no automatic main-first exemption. An actual policy-confirmed deployment skip can satisfy the applicable TEST publication gate; merely calling a change documentation-only cannot. A selected checkout, task-branch push or successful main CI run does not waive this order. Reconcile conflicting scope or obtain an explicit bounded exception before that operation. PROD publisher activation remains separately authorized; after activation, an authorized main promotion/push uses the main-only automatic route and its release gates.

| Request | Authorized scope |
| --- | --- |
| Commit | Validate and review, apply the [issue and branch checks](../project-workflow.md#issue-and-branch-checkpoints) and commit locally with `Refs`. No push or integration. A direct maintenance-branch request must satisfy its explicit exception and promotion rules. |
| Push the task branch | Necessary validation, issue checks, any required authorized task commit and push of the named/current task branch; no integration into `test`, PR creation or deployment is implied. Track only applicable configured checks, subject to the documentation endpoint. Clarify a genuinely ambiguous target. |
| Push to test / deliver to TEST | Includes any necessary task commit within the authorized scope and ownership-aware integration of that task scope into `test`, then its authorized push and configured CI/automatic TEST delivery. The documentation endpoint still applies unless tracking/qualification was requested. Main promotion and PROD publication remain separate. |
| Default delivery workflow | Execute the TEST sequence below. Main promotion and PROD publication require their separate explicit scope. |
| Deploy current version to TEST | Deploy the identified committed version through the existing mechanism; do not include uncommitted edits. Clarify which version if unclear. |
| Release/ship without a clear environment | Clarify the target before deployment. PROD uses its main-only automatic publisher only after separate activation; before that, it remains operator-run. |

Authorization to push `test` includes its configured automatic TEST deployment. It does not include applying migrations, data repairs, independent infrastructure/configuration changes, enabling automation, or manual deployment/bootstrap/recovery. Obtain separate explicit authorization for those operations, respecting existing verification, registration, and lock requirements. If automation is disabled, blocked, or fails, diagnose and report; do not bypass gates or silently replace it with manual deployment. Read-only diagnosis and ordinary local fixes remain within the authorized task; do not push a new corrective commit without push authorization covering it.

### Delivery examples and dependent tasks

“Push the reviewed task branch only and leave the issue open” selects the task-branch endpoint. “Deliver A and B to TEST, verify the exact CI and publisher results, then close the covered issues after qualification” includes the named batch and closure. These examples are optional. A generic TEST push alone gives no closure authority.

If B started on A, distinguish B's changes since its recorded base from inherited changes absent from current `test`. Compare the actual candidate, including already integrated work and branch-specific workflows. Later commits on A do not enter B automatically. A branch base grants no permission to publish its ancestors.

- For B alone, exclude unapproved changes and revalidate the resulting candidate. If B requires unaccepted A, resolve the dependency and delivery scope before integrating.
- For an authorized A+B batch, review and validate the combined candidate. Qualify the exact integrated TEST commit and associate its evidence with each covered issue. Preserve TEST gates and obtain separate main-promotion authority.

### Commit attribution

For every authorized AI-assisted commit, including local-only commits on existing branches, add one `AI-Agent: <agent name>` trailer per distinct coding agent known to have contributed to that commit. Keep the Git author and committer identities unchanged. Use the actual issue number in `Refs #<issue-number>` and separate the final trailer block with a blank line.

```text
Document the task branch convention

Refs #123

AI-Agent: Codex
```

Use each participating client's observed name (for example, `Codex`, `OpenCode`, or `Antigravity`). For shared work, add each distinct agent on its own line in the same block, for example `AI-Agent: OpenCode` or `AI-Agent: Antigravity`. A subsequent single-agent commit carries only that agent, even on a legacy `codex/*` branch. Omit the trailer for wholly human work. Use observed participation in this commit, never a branch prefix, previous attribution, model or session ID. This declaration cannot authenticate the operator. Preserve earlier commits and unrelated trailers.

### Documentation-only delivery endpoint

For a complete reviewed change set containing only documentation/instruction Markdown, with no executable, build-input, workflow/client-configuration, skill-behavior, migration or live infrastructure/runtime change, a generic commit/push task ends after applicable local validation/review, the authorized Git operation and exact remote ref confirmation for the authorized branch when pushed. Instruction/review-policy changes still retain their L2/L3 review triggers. Mixed or uncertain scope uses the normal monitored route for that authorized branch; it does not expand integration authority. Explicit requests to monitor CI/deployment, qualify a release or promote to main retain those checks; if the user later narrows that scope, stop at the revised boundary.

A request for the complete default delivery workflow or issue closure includes the applicable qualification evidence and does not take this generic Git-only endpoint. Commit-only requests always stop locally, including executable changes; they do not trigger push or hosted tracking.

Do not poll, diagnose, cancel, rerun or repair background CI/CD solely to complete this bounded documentation task. Report CI/deployment as not tracked and unverified. This endpoint does not disable workflows, implement a deployment skip, claim live acceptance, close an issue automatically or satisfy main-promotion gates. Already observed failures must be disclosed; never relabel them as passed. A later qualification/closure request must obtain the required evidence rather than treating remote-ref confirmation as release acceptance.

Default TEST delivery sequence (execute only under the applicable delivery/branch authorization):

1. Run validation and review `git status --short` and `git diff` to confirm intended changes.
2. Apply the [issue and branch checkpoints](../project-workflow.md#issue-and-branch-checkpoints). Reuse confirmed matches. Resolve missing items before commit and summarize the validation and deployment plan when creating an issue.
3. Commit on the task branch with `Refs #<issue-number>` and follow [commit attribution](#commit-attribution). Do not use automatic closing keywords such as `Fixes`; issue closure follows verification.
4. Under TEST integration authorization, reconcile the exact task/test refs and scope, preserve unrelated work and branch-specific CI/CD, integrate into `test`, then push with `git push origin test`. Stop after the requested Git operation if integration/push is not authorized; do not infer authority from a task-branch commit or push.
5. For documentation-only delivery, stop at the endpoint above unless further tracking/qualification was requested. Otherwise wait for GitHub CI and automatic TEST deployment; do not run a duplicate local deployment. Inspect workflow results, summaries, and deployment checks before reporting verified release success.
6. Under default delivery or explicit closure authority, close only issues whose agreed scope is complete after verified publication or the documented skip below. Leave a broader project issue open while phases remain. Report authenticated visual acceptance separately.

Before later main promotion, inspect the exact accepted test/main refs and integration range, preserve branch-specific CI/CD targets and independently owned work, and exclude unaccepted changes. Do not merge an entire divergent main checkout into test merely to move a local patch, or assume main/test workflow files must become identical. Moving uncommitted work from another checkout needs an ownership-aware handoff to the existing test checkout and fresh validation of changed candidate inputs. No merge, cherry-pick, branch switch, push or force-reset follows from this guidance alone.

GitHub CLI authentication is expected to be available. [TEST automatic deployment](../test-auto-deployment.md) is the detailed deployment contract: database migrations and non-code infrastructure/configuration changes require independent verification and operator registration; missing approvals and unknown changes fail closed. PROD automatic publication follows the separately activated [main-only route](../prod-auto-deployment.md); implementation does not activate it. Bootstrap and incident recovery use the documented independent procedure and shared deployment lock.

A documentation/instruction/client-only deployment skip is accepted only when the actual workflow policy/run establishes it; see [publisher behavior](../test-auto-deployment.md#isolated-test-publication). For an authorized issue-closure or release-qualification task using that skip, require applicable local checks/review, successful CI `build` and the expected publisher skip for the exact pushed commit. Narrative-only changes may use the narrower lightweight CI classification; instruction/skill/client-configuration changes still require full CI. Record commit/run evidence and distinguish "CI/CD skipped: documentation only" from "deployment skipped: documentation, instructions or client configuration only" without claiming omitted checks or deployment passed. An unexplained skip, disabled automation or failed/blocked run is not this exception. The bounded documentation endpoint above does not require fetching these results and grants no automatic issue closure or main promotion.

### Finding release evidence

Follow the plan's tracking link or the task commit's `Refs` to the issue. Match the integrated SHA, ref and environment to the workflow run and relevant attempt. Check the build, applicable publisher jobs and summary. A later green run or an identical tree alone cannot prove publication. For example, the [#156 evidence](../evaluations/2026-12-15-ai-native-workflow-evaluation.md#case-and-evidence) links TEST `3fd0f6a` and PROD `47ba53d` to distinct successful runs with visual acceptance deferred.

Use [existing records](../project-workflow.md#documentation-maintenance) within scope, following the evidence ownership split between implementation plans, Git commits, GitHub Issues, GitHub Actions and `docs/releases/`. Do not create follow-up documentation-only commits solely to synchronize routine deployment status; retain dated `docs/releases/` evidence where required for migrations, infrastructure changes, recovery operations and other consequential operational work. Report results learned after push in the final response without adding an unauthorized receipt commit. An authorized delivery request that tracks or qualifies a push or deployment (such as TEST delivery, main promotion or a tracked task-branch push) directly authorizes appending one factual delivery-status comment to the existing tracking GitHub issue (recording commit SHA, target branch/environment, workflow run URL and observed qualification, skip or acceptance status), unless the user opts out; editing the issue body, title or labels, reopening or closing the issue, deployment and PROD promotion remain independently governed. At the bounded documentation-only endpoint (no CI/CD tracking), report the confirmed ref and untracked status without fetching workflow results or posting a qualification comment.

## Completion reporting

When useful, identify the integrated scope, outstanding acceptance and retained local work in the existing report. Treat local branches, remote branches and worktrees as separate cleanup targets. Neither ancestry, upstream configuration, issue closure nor release success authorizes removal.

- Implementation: report applicable checks passed, failed, or blocked. Documentation-only work uses semantic/consistency/link/diff checks and skill validation when applicable; code changes require typecheck/build and affected focused checks. Mixed changes require both. Read-only analysis does not require build checks.
- Deployment: report not requested, not tracked/unverified under the documentation-only endpoint, passed for an identified commit, legitimately skipped for documentation only, failed, or blocked. Observed release outcomes require workflow evidence; push completion alone is not deployment acceptance.
- Visual acceptance: report not applicable, pending, user-deferred, user-waived, passed, failed, or blocked. Meaningful frontend changes retain all five viewport requirements and the user-login procedure unless the user explicitly waives that scope. Record a waiver as user-waived, never passed; it does not waive future UI changes. Deferred acceptance does not prevent separately reporting completed implementation/deployment or closing a deployment-verified issue; state the outstanding visual acceptance explicitly and do not claim the UI is fully accepted.

Pure data repairs with no changes to UI code, layout, copy, interactions, or display behavior require no visual acceptance; report it as not applicable, never passed. Corrected data appearing through the existing UI does not itself create a visual acceptance requirement. Verify data correctness and preserve all applicable backup, revision, audit, migration and repair authorization requirements. Mixed data/UI changes retain visual acceptance for the UI scope.
