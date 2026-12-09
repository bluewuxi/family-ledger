# Project Workflow

Read this document for planning, implementation, review, delegation, validation, migration, or delivery work. [AGENTS.md](../AGENTS.md) holds universal project constraints and mandatory reading routes; the [documentation map](README.md#maintained-sources) identifies the maintained product and cross-layer contracts. The [adopted cleanup decisions](decisions/rules-cleanup-decisions.md) record approved authorization and completion policies. Codex desktop follows project-owned capability selection with the upstream Superpowers plugin disabled for this repository; see [usage and verified coverage](operations/superpowers.md).

## Workspace and implementation

Before editing, inspect `git branch --show-current`, HEAD and `git status --short`. Use the selected checkout and the task-branch rule below. The maintained branches are `main` for PROD and `test` for isolated TEST, with separate release paths described in [branch and release ownership](deployment.md#branch-and-release-ownership).

Preserving a checkout protects existing work; it does not select the first delivery branch. Local implementation/acceptance on `main` is not permission to commit or integrate the change there first. Repository delivery follows the TEST-first order below, including documentation, project instructions and coding-client configuration.

### Task branches

A development request authorizes creating one local `codex/<topic>` branch from a confirmed `test` ref in the selected checkout. Record the source ref/HEAD; refresh it when currency is uncertain rather than fetching for every conversational turn. Reuse a branch only when it already belongs to the same task. Pure documentation uses the same lightweight branch rule without adding a worktree, plan or verification ceremony solely for branching. Read-only work needs no branch.

Before any branch operation, reconcile staged, unstaged and untracked ownership. Carry existing changes only when their task ownership and the intended base are established; verify preservation. If a safe transition from the selected checkout/base is uncertain, continue safe preparation and resolve that boundary before editing. Never automatically stash, reset, discard, overwrite another branch or incorporate unrelated work. A branch derived from an unqualified main/feature HEAD is not a confirmed test baseline.

Do not edit or commit directly on `main` or `test` without an explicit bounded exception; urgency and small scope are not exceptions. Branch creation grants no commit, push, merge, PR, deletion or deployment authority. Worktrees require explicit authorization and a concrete isolation/parallel-work need; the default is a local branch in the selected checkout. Switching to unrelated branches or maintaining branches outside authorized integration is not implied. Delivery follows the separate scope below.

Prefer small vertical slices, changing only the necessary layers in this order: shared types/validation, migration if needed, repositories, services, routes/handlers, frontend API client, frontend components, documentation, and validation. Update architecture, schema, API, auth, deployment, and roadmap documentation when their decisions change.

## Documentation maintenance

Use the [documentation map](README.md) to locate maintained contracts and historical records. Formal implementation plans are version-controlled repository documents; creating or editing one does not authorize issue creation, commit, push, or deployment. Keep temporary drafts, private source data, migration mappings, backups, and diagnostic output in ignored local locations. Mark plan status explicitly and link final contracts and delivery evidence when available.

Place maintained product specifications in `docs/specs/`, new dated plans in `docs/plans/`, operator procedures in `docs/operations/`, adopted decisions in `docs/decisions/`, and release evidence in `docs/releases/`. Cross-layer contracts and workflow entry points remain directly under `docs/`. Update incoming links and each moved document's relative links whenever relocating a file. Follow the naming guidance in the documentation map.

For follow-up changes within the same uncommitted change set, revise the existing design and implementation plan in place so they describe the final agreed scope, decisions, tasks and acceptance status. Update affected specifications, runbooks, execution records and incoming links consistently. Replace obsolete tasks and round-by-round amendment narratives with the consolidated result; retain concise decision rationale, actual operations/validation evidence, unresolved findings and authorization limits. Preserve unrelated work and committed historical evidence. When no design or plan exists, follow the proportional-planning rules rather than creating retrospective documents solely for a routine correction.

A small hotfix does not require a retrospective plan. If it restores specified behavior, retain the existing specification and add focused verification where appropriate. User-authorized behavior changes require updates to the affected specification and API/schema/auth contracts. Update operational guidance when procedures change. Record actual delivery and its checks in dated release evidence, with issue/commit references when authorized and available. Update the roadmap only when current progress or outstanding acceptance changes. Complex cross-layer changes, data repairs, or risky migrations warrant a short implementation plan before execution.

Default to the owning document. Update summaries, plans and roadmaps only when materially affected status or a contradiction requires it; routine work needs no new receipt or duplicate checklist. The maintained [workflow design and flowchart](specs/2026-12-09-project-workflow-design.md) summarizes selection and stopping rules. Update that diagram in the same change when routing, review triggers or completion boundaries change; it links to policy owners rather than replacing them.

Keep maintained specifications focused on durable behavior and repeatable acceptance criteria. Plans preserve implementation history; dated release records preserve deployment and acceptance evidence. Historical authorizations and one-time cutover assumptions do not apply to future operations. README's opening bilingual project description is the sole documentation-prose language exception defined in AGENTS.md.

## Shared task bootstrap

These execution requirements apply to every coding client and selected model. Before acting, read root instructions, this workflow, applicable root-to-target component instructions, and all behavior/dependency contracts from the task-reading routes. Inspect branch, starting HEAD, staged, unstaged and untracked work. Native discovery is supplementary; explicitly include these sources in handoffs. The portable [ledger-workflow skill](../.agents/skills/ledger-workflow/SKILL.md) routes to these owners. Client setup and local handoffs follow [coding environment operations](operations/coding-environment.md).

Reuse sources explicitly read in the same active task/context while their contents and applicability remain current. Read relevant sections of large contracts rather than complete secondary histories. Reload changed or newly applicable sources. After compaction or handoff, re-establish original scope/authorization and explicitly load required sources; notes, discovery and hashes alone do not prove understanding or grant authority.

Bootstrap applies at task entry, not every conversational turn. Explanations, suggestions and status questions within an established task can use current context without another repository scan, rule reload or verification run. Before a mutation or delivery, confirm relevant workspace/input currency; recheck when another actor, changed scope, stale context or observed drift makes it uncertain. This does not waive task entry, context recovery, applicable-contract reading or immediate live-operation preconditions.

For a continuation, identify the prior result, its source revision or input set, exact target/environment, covered effects and relevant changes since it was established. Reuse evidence only while those inputs, dependencies and applicable contracts remain valid. A matching document or fixed age alone does not establish currency. Changed inputs, observed drift, unknown outcomes or an interrupted operation invalidate the affected evidence; refresh that scope and its dependents. Immediately before a destructive effect, refresh volatile target status, locks, ownership, dependencies and writer/job containment under the owning operator procedure. Reusing historical evidence does not replace these live preconditions.

Select the path below, then follow [validation](#validation), [review](#review), [delivery scope](#delivery-scope-and-workflow) and [completion reporting](#completion-reporting). These owners apply across agents, clients and models. Client integration and portable handoff mechanics belong to [coding environment operations](operations/coding-environment.md).

## Workflow selection

Choose by affected behavior and risk, not urgency, line/file count, client or model label. Reuse approved decisions; discuss material uncertainty or a proposed contract change before implementing that change.

| Actual task | Default approach | Required evidence or escalation |
| --- | --- | --- |
| Read-only review | Scoped source/evidence inspection | Findings; no build/TDD or agent fan-out for ceremony |
| Documentation/instruction correction | Edit the maintained owner and affected references | Meaning/consistency/link/diff checks; validate changed skills |
| Bounded contract-restoring defect | [Hotfix workflow](#hotfix-workflow), normally inline | Diagnosis, focused reproduction, applicable checks and review |
| Clear low-risk additive change | Inline after checking requested behavior/contracts | Reuse agreed decisions; escalate material uncertainty or contract changes |
| Sensitive defect or material cross-layer feature | Proportional design discussion and short plan | Protected contracts and applicable stronger review gates |
| Migration, repair or operational incident | Owning operator procedure | Explicit effect-specific authorization; no implied live mutation |

Complex cross-layer work, data repair and risky migrations warrant a short plan before execution. A small correction restoring specified behavior needs no retrospective plan. Use `docs/specs/YYYY-MM-DD-<topic>-design.md` for proposals and `docs/plans/YYYY-MM-DD-<topic>.md` for plans; mark approval/status and link affected maintained contracts. Approval does not silently replace those contracts. Follow [documentation maintenance](#documentation-maintenance).

### Risk and capability selection

First identify the requested phase: analysis, design, implementation or operation. A read-only review stays read-only even when its subject is a high-risk operation. Classify implementation risk by actual effects, uncertainty, affected contracts and reversibility:

| Level | Admission | Default safeguards |
| --- | --- | --- |
| L0 | Prose/format corrections without behavior or enforcement changes | Author semantic/link/diff checks; no automatic agent dispatch |
| L1 | Clear, bounded, low-risk and reversible behavior with no protected-contract change | Inline work, focused verification and author review; no mandatory design document or independent reviewer |
| L2 | Material cross-layer behavior, financial/date semantics, important design uncertainty, or changed safety/review enforcement | Reuse approved decisions; short design/plan where needed; relevant regression evidence and one whole-scope independent review |
| L3 | Authentication/permission boundaries, shared-data migration/repair, consequential live infrastructure or irreversible effects | Owning operator/security procedure, effect-specific authorization, relevant independent review and recovery prerequisites |

Configuration and instruction changes are classified by their effects, never automatically L0. Diagnose an unknown defect before admitting it to the hotfix path. Raise or lower the level when evidence changes and briefly record why; unresolved material uncertainty cannot justify a downgrade. Risk determines safeguards, while original user authorization separately determines permitted actions. L3 does not require every available skill.

For clear low-risk work, select the route internally without emitting a classification report, formal plan or skill-selection narrative. Explain material uncertainty, protected effects and authorization boundaries when relevant. Design, formal planning, delegation and operational approval are conditional capabilities, not serial steps required for every task. This presentation simplification does not downgrade instruction enforcement changes from L2 or remove any required review.

Load only capabilities needed for the selected route: design exploration for material unanswered decisions; formal planning for meaningful dependencies/handoffs; deeper diagnosis for uncertain causes; focused failing-then-passing checks for regression-prone business logic; independent review under [Review](#review). Read applicable maintained contracts in every route. Reuse current evidence and approved decisions; do not add artificial tests for prose/styling or repeat valid checks without changed inputs or another concrete reason. Required final code checks and authenticated UI acceptance remain unchanged.

Continue through necessary authorized tasks until the goal is complete, a real blocker or authorization boundary is reached, or a material user decision is needed. Task/review completion alone is not a stopping condition. Adjust ordering and combine equivalent steps within scope; defer nonblocking improvements without dropping correctness or safety requirements. Small work needs no separate roadmap; use milestones inside its plan when phases need tracking.

## Hotfix workflow

### Admission and escalation

A lightweight hotfix restores a known maintained contract, has a bounded cause and patch, and can be verified without changing product policy or mutating shared data. Diagnosis may start before the cause is known; select this implementation path only after establishing those conditions.

New behavior, ambiguous outcomes, financial/date/auth semantic changes, risky migrations, broad refactors or complex cross-layer effects leave this path. Reuse the diagnosis in a short plan before further implementation. Urgency does not weaken protected-contract review. Pure data repair follows its operator procedure and the [UI applicability rule](#completion-reporting).

### Procedure

1. **Triage.** Record symptom, expected contract, impact, branch/HEAD, existing work ownership and authorized scope. Classify actual command effects. A small fix may use local notes or the completion report; no new tracked incident document is mandatory.
2. **Diagnose.** Load applicable instructions/contracts and trace the failing path. Prefer existing isolated fixtures or synthetic reproduction. Do not probe duplicate financial writes, create shared users, change passwords or bypass login for reproduction.
3. **Confirm the path.** Record why admission holds. Escalate before changing protected contracts or expanding scope; reuse still-applicable authorization and approved decisions.
4. **Correct.** Apply the smallest patch using existing abstractions. Prefer a failing focused business-logic check before changing behavior, then demonstrate the corrected result. Prose/styling uses appropriate evidence rather than artificial unit tests. State blocked reproduction honestly.
5. **Verify and review.** Use affected focused checks during iteration and root lint/typecheck/build for code completion. Follow [review](#review), including uncommitted/new files and any required independent review. UI scope retains real-login/five-viewport acceptance, reported separately if pending or user-deferred.
6. **Deliver within scope.** Implementation stops at changes/checks/review/summary. Separately authorized delivery follows the issue/`Refs` and automatic TEST workflow below. Failed automation grants no manual-publication permission. Revert, rollback, repair and lock operations require their applicable authorization.
7. **Close proportionally.** Report cause, correction, checks, review, residual risk and outstanding acceptance. Update specifications only for authorized contract changes, roadmap only for changed progress/acceptance, and dated delivery evidence only when delivery occurs. Record recovery prerequisites without executing unapproved recovery.

### Minimal record

Use existing local notes or the final report; this is not a new tool/schema requirement.

```text
Symptom / impact / expected contract / cause:
Baseline / ownership / authorized scope:
Patch scope / admission or escalation:
Reproduction / required checks / review:
Implementation / deployment / UI acceptance:
Residual risk / recovery prerequisites:
```

## Review

Review the final task scope across committed changes since the recorded baseline, working/index diffs and relevant untracked contents. A `BASE...HEAD` range alone misses uncommitted work. Identify task changes within modified files without adopting/reverting unrelated work. Give reviewers that scoped evidence, applicable root-to-target instructions/contracts and validation results.

Perform only necessary reviews. Author review applies to every change. Independent review is required for L2/L3 effects, an explicitly requested independent review, or a specific maintained contract requiring it. Combine requirement/specification and code-quality concerns into one whole-scope review when the same reviewer can cover them. Extra task-level, specialist or repeat reviews need a concrete uncovered risk, materially changed scope, or unresolved finding; generic skill wording and task counts do not create additional gates. Reviewers do not automatically dispatch more reviewers.

After a fix, verify the affected behavior and original finding; repeat broader review only when changed risk or scope warrants it. There is no fixed review count that permits unresolved material correctness/security findings. Author review is not independent review. If a required capability is absent, continue unaffected work and report that gate pending/blocked. Keep scope, review reason, findings and disposition in the existing plan or completion report rather than creating another mandatory artifact.

Reuse a completed review for its unchanged reviewed inputs, scope and applicable contracts, identifying the prior coverage. Review changed permissions, targets, retention decisions or procedure logic together with their interactions with retained coverage. Risk classification neither expands review to unrelated resources nor exempts new effects. Explain a repeat or wider review by changed inputs, uncovered risk or an unresolved finding; keep all L2/L3 and specific protected-contract gates.

After independent review, ordinary wording fixes and accurate status/checklist receipts may receive focused author readback. New permissions, targets, retention choices, procedure logic or unresolved material findings require the applicable independent follow-up. Recording a review's disposition does not itself require another reviewer.

Delegate only with actual host support and user/applicable-skill authorization. Prefer inline work for bounded or coupled tasks; use delegation when independent work benefits. Include original scope, branch/HEAD, existing changes, applicable instructions/contracts and authorization/validation limits in every handoff. Keep overlapping writes sequential. Rulings cannot alter protected financial/date/auth contracts, login/viewports or delivery authority.

## Superpowers compatibility

Superpowers and native client tools apply this shared workflow; they do not own additional authorization. Installed versions and observed coverage belong to [Superpowers guidance](operations/superpowers.md) and [client integration guidance](operations/coding-environment.md), rather than becoming universal prerequisites.

Apply local workflow selection instead of unconditional upstream design ceremonies. The selected project route owns capability and review selection; a skill's internal references do not automatically upgrade the route, dispatch agents or add review gates. Apply the necessary independent-review triggers above, including specific protected-contract requirements; this is not a blanket waiver of independent review. Follow the selected checkout/branch policy, omit automatic design/per-task commits without commit authorization, and use the project delivery workflow instead of generic branch/worktree/merge menus. Formal document locations follow this workflow, not upstream `docs/superpowers/` defaults. Use appropriate documentation/styling evidence and existing verification scripts instead of artificial tests or a new test framework; prefer a failing focused check for business logic and do not delete user code merely because it predates TDD.

Implementer/reviewer are responsibilities, not model assignments or mandatory process counts. Shared policy prescribes observable capabilities and evidence. Client adapters own native tool invocation; clients own providers, model/default selection and reasoning settings. Upstream cost/routing advice must not prescribe model tiers, inspect private catalogs/connections or change global configuration. A model/client change needs no project-rule edit and grants no authority. Use actual available capabilities; labels alone establish neither review independence nor correctness.

For a future separately authorized activation or version verification, follow the [activation and upgrade verification procedure](operations/superpowers.md#activation-and-upgrade-verification). These daily compatibility rules remain the adaptation source.

## Jobs and market data

For jobs and market data, inspect existing `apps/jobs/src` patterns and relevant `scripts/verify-*` scripts first. Reuse provider interfaces, job/provider run logging, idempotent inserts, SSM secrets, Scheduler metadata, and redacted structured logs. Do not introduce scraping or another provider approach without a clear data-source decision.

## Frontend verification and runtime configuration

Follow [frontend guidelines](frontend-guidelines.md) for mobile layout and shared navigation, and [authenticated browser acceptance](local-testing.md#authenticated-browser-acceptance) for startup guidance, user agreement/login/readiness, and all five viewport requirements.

The deployed web app uses runtime configuration. `scripts/deploy-aws.ts` writes `apps/web/dist/config.json` during `deploy:web:<env>` from `infra/aws/parameters.<env>.json` and `.env.<env>`. Inspect that runtime file for deployed API URL problems. Do not hardcode `VITE_API_BASE_URL`, create temporary Vite env files, or change Vite `envDir` as a deployment fix; Vite env values are only the local-development fallback.

## Validation

Use the [verification entry point](local-testing.md#verification-entry-point) for reviewed checks, conservative recommendations and actual effect classification. Batch related registered local fixtures in one runner invocation with repeated `--check` options; database/live/operator checks keep their owning procedures. Stale audits and blocked checks remain blockers, not reasons to bypass the runner.

Use focused checks during iteration and required integration checks on the final applicable executable state. Code completion requires root `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm build` and affected verification. Documentation-only changes require meaning/consistency/link/diff review and changed-skill validation; read-only analysis uses evidence review. Pure styling retains appropriate checks and applicable visual acceptance. Mixed changes combine requirements. Do not transfer results across changed dependencies or override current fingerprints/CI gates. Documentation automation cannot establish semantic consistency or deployed state.

Keep successful check results with their inputs and coverage in existing evidence or the completion report. After a localized failure/fix, rerun the affected checks and downstream dependents; retain unrelated valid results. Broaden verification for shared-input changes, inconsistent evidence or uncertain dependency coverage, recording the reason. This is an execution practice, not an automatic skip mechanism: required final code checks, requested checks, current audits/fingerprints and CI gates still apply. Unknown live-write outcomes require reconciliation under the operator procedure before retry, not automatic replay or stale-lock removal.

Finish substantive content and available status records before one final applicable validation batch. Use focused checks during iteration when useful; avoid alternating a complete suite with each prose/status edit. If later edits affect checked inputs, rerun affected checks; cosmetic review receipts need author readback, not another full independent review. Never mark a pending check passed in advance to avoid a final run.

For useful performance observations, record comparable entry-document character counts, duplicated procedure locations, observed redundant source loads and verification invocations. Record wall time with selected checks/environment when measured. Character counts are not billed tokens; incomparable runs prove no speedup or application latency improvement. Routine work needs no telemetry or benchmark. The [tooling/CI plan](plans/2026-12-03-agent-tooling-and-ci-performance.md) records bounded input evidence, batching, conservative CI selection and its measured acceptance. These do not skip explicitly requested local checks or replace full-scope review, independent gates, required final code checks, current effect audits or delivery authorization.

## Applying database migrations on Windows

Migrations live in `supabase/migrations`. Do not assume `psql` is unavailable because `Get-Command psql` fails. Search common installation locations first:

```powershell
Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter psql.exe -ErrorAction SilentlyContinue
Get-ChildItem "C:\Program Files" -Recurse -Filter psql.exe -ErrorAction SilentlyContinue
```

Use the full executable path or temporarily add its bin directory to PATH. Read Supabase connection values from environment files and resolve the password from AWS SSM. Never print passwords, service keys, or secret-bearing connection strings. Fall back to a temporary Node `pg` client only if `psql` cannot be found or run. Keep SQL idempotent where practical and verify the target schema afterward. TEST migration verification and registration must also follow [the deployment contract](test-auto-deployment.md).

## Delivery scope and workflow

Implementation requests, including "finish" or "complete the task," stop after changes, applicable validation, and a summary. They do not authorize issue creation, commit, push, or deployment. Existing explicit authorization persists within its scope; do not ask repeatedly.

Before requesting operation authorization, prepare the concrete reviewable scope under its owning runbook: exact change/deletion and retention targets, required IAM delta, temporary-policy revocation, locks, failure/recovery boundaries and acceptance checks. Reuse explicit authorization already covering those effects. Newly discovered permissions, data changes, force deletion or recovery outside that scope remain separate decisions; preparing a package does not grant blanket failure-repair authority. Continue authorized preparation and unaffected work before presenting the unresolved boundary.

Task-branch commits are development history, not release acceptance. All changes intended for release integration enter `test` first by authorized integration of the selected task scope, then pass applicable local checks, hosted CI and configured TEST qualification before separately authorized `test` to `main` promotion. Documentation/tooling changes have no automatic main-first exemption. An actual policy-confirmed deployment skip can satisfy the applicable TEST publication gate; merely calling a change documentation-only cannot. A selected checkout, task-branch push or successful main CI run does not waive this order. Reconcile conflicting scope or obtain an explicit bounded exception before that operation. PROD publisher activation remains separately authorized; after activation, an authorized main promotion/push uses the main-only automatic route and its release gates.

| Request | Authorized scope |
| --- | --- |
| Commit | Validate/review, reuse the task issue or create one if absent, and commit locally on its task branch with `Refs`; no push or integration. A direct-maintenance-branch request must satisfy its explicit-exception and promotion rules. |
| Push the task branch | Necessary validation, issue/commit preparation and push of the named/current task branch; no integration into `test`, PR creation or deployment is implied. Track only applicable configured checks, subject to the documentation endpoint. Clarify a genuinely ambiguous target. |
| Push to test / deliver to TEST | Includes necessary task commit preparation and ownership-aware integration of that task scope into `test`, then its authorized push and configured CI/automatic TEST delivery. The documentation endpoint still applies unless tracking/qualification was requested. Main promotion and PROD publication remain separate. |
| Default delivery workflow | Execute the TEST sequence below. Main promotion and PROD publication require their separate explicit scope. |
| Deploy current version to TEST | Deploy the identified committed version through the existing mechanism; do not include uncommitted edits. Clarify which version if unclear. |
| Release/ship without a clear environment | Clarify the target before deployment. PROD uses its main-only automatic publisher only after separate activation; before that, it remains operator-run. |

Authorization to push `test` includes its configured automatic TEST deployment. It does not include applying migrations, data repairs, independent infrastructure/configuration changes, enabling automation, or manual deployment/bootstrap/recovery. Obtain separate explicit authorization for those operations, respecting existing verification, registration, and lock requirements. If automation is disabled, blocked, or fails, diagnose and report; do not bypass gates or silently replace it with manual deployment. Read-only diagnosis and ordinary local fixes remain within the authorized task; do not push a new corrective commit without push authorization covering it.

### Documentation-only delivery endpoint

For a complete reviewed change set containing only documentation/instruction Markdown, with no executable, build-input, workflow/client-configuration, skill-behavior, migration or live infrastructure/runtime change, a generic commit/push task ends after applicable local validation/review, the authorized Git operation and exact remote ref confirmation for the authorized branch when pushed. Instruction/review-policy changes still retain their L2/L3 review triggers. Mixed or uncertain scope uses the normal monitored route for that authorized branch; it does not expand integration authority. Explicit requests to monitor CI/deployment, qualify a release or promote to main retain those checks; if the user later narrows that scope, stop at the revised boundary.

A request for the complete default delivery workflow or issue closure includes the applicable qualification evidence and does not take this generic Git-only endpoint. Commit-only requests always stop locally, including executable changes; they do not trigger push or hosted tracking.

Do not poll, diagnose, cancel, rerun or repair background CI/CD solely to complete this bounded documentation task. Report CI/deployment as not tracked and unverified. This endpoint does not disable workflows, implement a deployment skip, claim live acceptance, close an issue automatically or satisfy main-promotion gates. Already observed failures must be disclosed; never relabel them as passed. A later qualification/closure request must obtain the required evidence rather than treating remote-ref confirmation as release acceptance.

Default TEST delivery sequence (execute only under the applicable delivery/branch authorization):

1. Run validation and review `git status --short` and `git diff` to confirm intended changes.
2. Reuse the existing task issue, or create one with `gh issue create` if absent, summarizing the task and validation/deployment plan.
3. Commit on the task branch with `Refs #<issue-number>`. Do not use automatic closing keywords such as `Fixes`; issue closure follows verification.
4. Under TEST integration authorization, reconcile the exact task/test refs and scope, preserve unrelated work and branch-specific CI/CD, integrate into `test`, then push with `git push origin test`. Stop after the requested Git operation if integration/push is not authorized; do not infer authority from a task-branch commit or push.
5. For documentation-only delivery, stop at the endpoint above unless further tracking/qualification was requested. Otherwise wait for GitHub CI and automatic TEST deployment; do not run a duplicate local deployment. Inspect workflow results, summaries, and deployment checks before reporting verified release success.
6. Close the issue only after deployment verification succeeds, or after the documented documentation-only skip evidence below. Report authenticated visual acceptance separately.

Before later main promotion, inspect the exact accepted test/main refs and integration range, preserve branch-specific CI/CD targets and independently owned work, and exclude unaccepted changes. Do not merge an entire divergent main checkout into test merely to move a local patch, or assume main/test workflow files must become identical. Moving uncommitted work from another checkout needs an ownership-aware handoff to the existing test checkout and fresh validation of changed candidate inputs. No merge, cherry-pick, branch switch, push or force-reset follows from this guidance alone.

GitHub CLI authentication is expected to be available. [TEST automatic deployment](test-auto-deployment.md) is the detailed deployment contract: database migrations and non-code infrastructure/configuration changes require independent verification and operator registration; missing approvals and unknown changes fail closed. PROD automatic publication follows the separately activated [main-only route](prod-auto-deployment.md); implementation does not activate it. Bootstrap and incident recovery use the documented independent procedure and shared deployment lock.

A documentation/instruction/client-only deployment skip is accepted only when the actual workflow policy/run establishes it; see [publisher behavior](test-auto-deployment.md#isolated-test-publication). For an authorized issue-closure or release-qualification task using that skip, require applicable local checks/review, successful CI `build` and the expected publisher skip for the exact pushed commit. Narrative-only changes may use the narrower lightweight CI classification; instruction/skill/client-configuration changes still require full CI. Record commit/run evidence and distinguish "CI/CD skipped: documentation only" from "deployment skipped: documentation, instructions or client configuration only" without claiming omitted checks or deployment passed. An unexplained skip, disabled automation or failed/blocked run is not this exception. The bounded documentation endpoint above does not require fetching these results and grants no automatic issue closure or main promotion.

## Completion reporting

- Implementation: report applicable checks passed, failed, or blocked. Documentation-only work uses semantic/consistency/link/diff checks and skill validation when applicable; code changes require typecheck/build and affected focused checks. Mixed changes require both. Read-only analysis does not require build checks.
- Deployment: report not requested, not tracked/unverified under the documentation-only endpoint, passed for an identified commit, legitimately skipped for documentation only, failed, or blocked. Observed release outcomes require workflow evidence; push completion alone is not deployment acceptance.
- Visual acceptance: report not applicable, pending, user-deferred, user-waived, passed, failed, or blocked. Meaningful frontend changes retain all five viewport requirements and the user-login procedure unless the user explicitly waives that scope. Record a waiver as user-waived, never passed; it does not waive future UI changes. Deferred acceptance does not prevent separately reporting completed implementation/deployment or closing a deployment-verified issue; state the outstanding visual acceptance explicitly and do not claim the UI is fully accepted.

Pure data repairs with no changes to UI code, layout, copy, interactions, or display behavior require no visual acceptance; report it as not applicable, never passed. Corrected data appearing through the existing UI does not itself create a visual acceptance requirement. Verify data correctness and preserve all applicable backup, revision, audit, migration and repair authorization requirements. Mixed data/UI changes retain visual acceptance for the UI scope.

## Contract ownership and command effects

Use the [documentation map](README.md#maintained-sources) for contract owners. When sources materially disagree, report evidence and explicitly reconcile the owning contract; neither implementation nor historical release evidence silently overrides intended behavior. Continue unaffected work. Classify verification commands by their actual effects using [local testing](local-testing.md#command-effects); names such as verify, smoke, or dry-run do not imply isolated or read-only execution. Preserve existing authorization within scope, but do not infer live-write permission from generic validation.
