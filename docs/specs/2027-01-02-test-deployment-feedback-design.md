# Faster TEST deployment feedback

**Status:** #174 closed. TEST accepted the single-validation route and the full Phase 6 rollout. See [Phase 6 evidence](https://github.com/bluewuxi/family-ledger/issues/174#issuecomment-8292671345). [#176](https://github.com/bluewuxi/family-ledger/issues/176) owns outstanding qualification and proposed optimizations. Phases 3 and 4 remain deferred. PROD is outside scope.

**Tracking:** [Issue #174](https://github.com/bluewuxi/family-ledger/issues/174) · [Implementation plan](../plans/2027-01-02-test-deployment-feedback.md) · [TEST release contract](../test-auto-deployment.md#release-contract) · [Validation](../local-testing.md#verification-entry-point)

## Objective

Show the first actionable deployment error sooner and reduce time to an accepted TEST release. Reduce repeated deterministic checks and builds while retaining independent checks of changing AWS state. Measure the effect on both failed and successful runs.

## Scope and exclusions

Apply the optimizations only to automatic pushes to `test`. Preserve existing narrative and deployment skip decisions as separate outputs. Keep standalone manual validation full, with its existing release restrictions. Leave PRs, other branches, [PROD delivery](../prod-auto-deployment.md#release-route), local completion checks and authenticated UI acceptance unchanged. No database operations, new provisioning, general infrastructure automation or expansion of the #173 runtime transition policy.

## Rules

### 1. Measure and validate once

The current [CI caller](../../.github/workflows/ci.yml) and [TEST workflow](../../.github/workflows/deploy-fl-test.yml) both run the [validation action](../../.github/actions/validate/action.yml). Keep the required CI build job. For automatic TEST, the caller must use `needs: build`, require success and an explicit deployment-required result, and pass only completed build outputs through declared `workflow_call` inputs. Include SHA, run ID, producing attempt, validation mode, policy revision and completed check set. The callee cannot read the caller's job graph. Before credentials, require repository `bluewuxi/family-ledger`, event `push`, ref `refs/heads/test`, workflow ref `bluewuxi/family-ledger/.github/workflows/ci.yml@refs/heads/test`, enabled automation and matching context and evidence. Independently recompute deployment eligibility. Validate expected checks against completed checks. Reject unknown, missing, skipped or inconsistent results. This relies on the reviewed caller wiring and protected workflow sources. Inputs alone cannot prove success. Keep standalone dispatch on its own full-validation path.

Use the existing automatic classification once within the build job. The composite action's second CLI invocation currently defaults to full and performs no further diff discovery. Avoid that startup for preclassified TEST work without accepting a new skip flag. Preserve other callers. Keep all 15 core and eight additional runner checks by default. Benchmark two workers only for fixtures proven independent, opt in on automatic TEST only and preserve serial execution elsewhere. Keep separate compilers until file coverage, flags and diagnostics are equivalent. Prefer a smaller publisher build over moving artifacts between jobs.

Record sanitized start, end, outcome and stable reason code for setup, discovery, install, preflight, lint, typecheck, build, regression checks, artifact transfer, lock wait, live validation, preview, execution, web publication and final verification. Identify the run, attempt and SHA. Distinguish skipped, reused, failed and unobserved stages. Include the first failing phase and safe next action even on early exit. Exclude protected values, raw provider errors and traces. Use GitHub timestamps for queue and job gaps. Measure elapsed time on the critical path, counting overlapping intervals once.

Time ordinary preparation separately from runtime transitions. Retain its independent trusted checks even on a no-change result. Measure the sequential static upload and HTTP verification paths. If material, test bounded concurrency within each upload group only, keeping assets first, remaining public files second and index last. Wait for invalidation before verifying every file and runtime. Drain in-flight operations before releasing ownership. No failure can advance acceptance.

### 2. Fail early

Run cheap checks after classification and before costly work. Use existing parsers and audited fixtures for target shape, manifest completeness, infrastructure and migration input changes, trusted workflow pins, IAM actions and resource scope, and preview classification. Use synthetic target data in unprivileged CI. Distinguish candidate policy from installed policy. Validate both runtime delivery and execution roles against the required operations. An offline success cannot establish effective AWS access.

Use offline preflight in build and keep live checks in the existing trusted preparation and publisher jobs. No concurrent reader or new IAM grant is planned. Reconsider only under separate review if repeated live-only failures dominate measured feedback. Reject superseded heads before expensive publisher setup where possible. Never move AWS credentials ahead of candidate build scripts to save time. Keep the authoritative pre-lock manifest comparison and all locked rechecks.

Keep uploads, real change-set creation, classification and execution in the authorized locked path. Compare the exact inspected template, identities and changes. Recheck ownership, approvals, live target and head before mutations. Preserve quiescence, partial-release and recovery procedures. The publisher already compares manifests before SAM packaging. Move eligible failures ahead of the separate release build without removing that comparison.

### 3. Select deterministic validation

**Conditional, default full.** Apply the [measurement gates](../plans/2027-01-02-test-deployment-feedback.md#decision-gates) after simpler changes. If deferred, keep full validation for every current full case and introduce no prior-run lookup. The following rules apply only if selected.

Initially report the proposed selection alongside full CI. Enable pruning only for covered cases after differential review. Keep the existing complete-history classifier, both rename endpoints and deleted paths. Derive impact against a proven successful ancestor with coverage for every omitted check and unchanged relevant inputs. A green run alone cannot prove full coverage. Require a reviewed, authenticated full-suite receipt binding the trusted TEST workflow revision, run and attempt, commit, policy, input fingerprints and complete successful check list. Verify origin independently of receipt contents. Any cross-run retrieval permission such as `actions: read` needs explicit review. Without a trustworthy receipt mechanism defer pruning. Start with a successful full TEST validation as the anchor. Accumulate changes since that anchor, including intervening unsuccessful pushes. If the anchor or coverage cannot be verified, run full. Refresh the anchor on successful full validation. Never use TEST release credentials for discovery.

For non-narrative TEST changes always validate selection policy, registry integrity, applicable effect audits and input evidence. Retain locked installation, lint, typecheck and the root release build for deployable code. Select regression checks by audited source, dependency, fixture and configuration inputs, including downstream consumers. Use a single deduplicated runner selection. Report included and omitted IDs with reasons. Every current full-suite obligation must be executed or have an explicit reviewed reason for omission. Do not infer coverage from the spending pilot catalog or directory names alone.

| Proven impact | Required coverage beyond common checks |
| --- | --- |
| Narrative only | Preserve current lightweight classification and skip |
| Instructions or client configuration only | Documentation, applicable coding-environment and tooling checks. Keep deployment skipped |
| Isolated IAM policy or template change | Target, resource, delivery, isolation, IAM and preview fixtures plus affected consumers |
| Bounded CI or publisher helper | Workflow, tooling, delivery and affected compilation and tests |
| Web, API or jobs only | Affected package, shared dependencies and downstream regression checks including cross-layer consumers |
| Mixed known changes | Union of obligations, deduplicated. Any full requirement wins |
| Runtime, shared package, dependency, migration, selector, workflow trust, registry or coverage change | Full validation |
| Unknown path, unsafe diff, incomplete history, empty diff or unproven isolation | Full validation. Invalid audits or failed prerequisites block execution |

A template with a runtime change requires full validation even if its path also matches the IAM rule. Unknown semantics default to full. Only reuse compilation when compiler options, inputs, outputs and diagnostic coverage match. Keep distinct verification compilation and bundling when they serve different purposes.

### 4. Reuse verified artifacts and jobs

Prefer the existing failed-job retry route and a fresh publisher build trimmed only where equivalence is proven. Reconcile uncertain writes and repeat live gates on every retry. Evaluate artifact transfer independently under the [measurement gates](../plans/2027-01-02-test-deployment-feedback.md#decision-gates). If deferred, add no artifact actions or permissions. The following transfer requirements apply only if selected.

Produce public web distribution files and reproducible Lambda build inputs or bundles once in credential-free CI. Keep environment-specific SAM validation, private upload, packaging and change-set checks in the publisher. Require equivalence with the existing build before retiring its replacement work. Exclude credentials, protected configuration, arbitrary workspace files and executable deployment tooling from the transfer.

Bind an immutable artifact ID and digest to the trusted producer job, repository, run, producing attempt, exact SHA, lockfile, build inputs and tool versions. Pass expected ID, producer binding and digest directly from successful build outputs via the guarded caller inputs in phase 1. Do not derive them from the download or select by name. If provenance cannot be established with those outputs, keep rebuilding. Prove environment neutrality by comparing clean web builds under distinct synthetic `VITE_*` settings. Reject embedded target values and generate `config.json` from the verified target at publication. Check the downloaded bytes and a file manifest in an isolated directory before use. Reject unexpected files, links, traversal, mismatched digests or provenance. Preserve the separate final release digest. Retain artifacts only for the agreed retry window under repository limits.

Prefer rerunning failed jobs in the same run. An earlier successful producer attempt is eligible only with the original matching evidence. Missing or expired artifacts require a fresh trusted build. Mismatch stops publication for investigation. A new SHA requires new selection and production. Never reuse a live check, preview, lock or mutation outcome as authority. Reconcile uncertain writes before retry, acquire current ownership and repeat live gates even when preparation previously succeeded. Never automatically unlock, replay or roll back.

### 5. Qualify on TEST

Use the [baseline and protocol](../plans/2027-01-02-test-deployment-feedback.md#baseline-and-measurement) for comparable before and after measurements. Require a real accepted automatic TEST publication and separate evidence of faster failure feedback. No intentional live permission breakage or replay of an obsolete runtime transition.

Under the bounded #173 preparation policy, restrict the scheduled-job protection window (`Asia/Shanghai` 05:00–09:00, `Pacific/Auckland` 19:00–22:00) to transitions where `next.runtime === true` (Lambda runtime/template mutations that can affect scheduled jobs), failing closed on unknown or non-boolean transition shapes (`assertScheduledJobWindowForTransition`). Proven delivery-only approval transitions (`next.runtime === false`) may proceed at any time while retaining all lock, head, migration, digest, installation, readback and quiescence checks. Report scheduled-window rejections explicitly as stage `runtime-window` instead of `control-digests`. Activating this change in hosted TEST requires a separately authorized pinned-tool rotation (`TestRuntimeToolSha`, `FL_TEST_RUNTIME_TOOL_SHA` and the pinned `prepare-test-runtime.yml` reference).

### 6. Selective TEST publication

**Approved for #174.** Preserve the current event classifier. Its existing documentation and client-only skips stay credential-free. Introduce a second decision inside the automatic TEST publisher for pushes that already require delivery. Continue full CI, caller evidence checks, pinned preparation, the clean release build before credentials, OIDC, approval comparison and live verification. The deploy job runs even when application publication is omitted. No extra reader role, service, state store, caller-supplied skip switch or early AWS credentials.

#### Decision and evidence

1. Restrict the optimization to the enabled automatic TEST route with successful preparation. Dispatch, holds, maintenance, recovery and any required end-to-end qualification are ineligible. Keep their existing gates. A preparation failure, failed CI or invalid caller evidence cannot become a skip.
2. In the publisher, after pre-lock manifest comparison, acquire the existing owner lock and repeat head, target, code role, approvals including migrations, function, schedule and quiescence checks. Use the existing TEST publisher read permissions. The pinned preparation role lacks read access to `last-success`. Its independent registration of a reviewed delivery baseline may already have occurred. Registration alone proves no application acceptance.
3. Read `releases/status` and `releases/last-success` for this bound TEST target under the lock. A matching preparation checkpoint for this stack, commit, run and registered producing attempt requires full publication. The pinned tool writes that checkpoint even for a delivery-only registration. For a skip require matching accepted status, exact nonzero full commit and SHA-256 web digest. The digest covers public files only. For an otherwise eligible candidate, missing or inconsistent live records, an unfinished or failed release, lost ownership, drift or an unknown operation stop the new path for operator reconciliation. Do not turn uncertainty about live writes into a retry. Preserve the existing separately authorized recovery procedure.
4. Compare the last accepted application commit directly with the exact triggering commit. Require complete local history, both real commit objects, ancestry, clean checkout and a nonempty two-tree diff. Use bounded Git plumbing with no replacement objects, lazy fetch, external diff, text conversion or rename folding. Parse NUL-delimited raw entries strictly. Include both sides of moves. If history cannot establish eligibility, retain the normal full path subject to every existing gate.
5. Only allow ordinary in-place content edits to tracked non-executable regular files with unchanged mode. Require the matching audited registry update for each listed verification edit. Permit safe narrative Markdown companions. Require at least one eligible verification edit. Reject new files, deletions, renames, links, submodules, mode changes, unsafe names, unknown input or mixed scope from the optimization. A missing proof of isolation always selects full publication.
6. Before returning a skip, recheck live equivalence, owner, remote head, both approvals, both release records and quiescence. Fail on drift. Do not invoke the application packaging, change-set, release-state write, web upload or invalidation callbacks. Run owner-checked cleanup. Report success only after confirmed release of the lock. Unknown quiescence retains ownership for reconciliation. Preserve the first failure through cleanup. Keep skip-path failures outside the publisher catch that writes failed application status.

| Cumulative change from accepted application SHA | Decision |
| --- | --- |
| Only `scripts/verify-ci-policy.ts` or `scripts/verify-fl-resources.ts`, optionally with safe narrative docs | Candidate for omission after isolation evidence and all checks above. Any file in `scripts/fl-rebuild` changes the delivery manifest and requires full qualification |
| Verification registry metadata | Full by default. Permit a companion change to `scripts/verification/registry-data.json` only when a strict structural comparison proves only audited fingerprints for the changed checks differ. No command, input scope, effect, dependency or selection changes |
| CI or deployment workflows, shared action, classifier, trusted tool, permission, packaging or publishing logic, including this feature and the MIME fix | Full. These require actual end-to-end qualification |
| Application, shared package, lockfile, build input, infrastructure, runtime, migration, unrecognized or mixed path | Full with independent approvals where applicable. A rejected gate stops delivery |

Eligibility requires proving that the selected files are absent from application, bundler and publisher execution inputs and cannot alter their outputs. Membership in the delivery manifest still requires verification. If a file becomes an executable dependency, remove eligibility. Require reviewed policy changes and fixtures to expand the list. This initial scope intentionally excludes broad workflow and directory wildcards.

**Example.** With A accepted, a qualifying fixture edit B can finish with `publication=skipped`, `reason=verification-only`, candidate B and deployed A. A later qualifying C must compare A to C. If B instead changed the API and failed before mutation, C still includes the API change and requires full publication. If B failed after mutation and left uncertain state, C stops for reconciliation. An identical-SHA retry receives the existing full checks.

Expose candidate SHA, deployed SHA, run, attempt, outcome, safe reason, lock result and omitted stages in the Actions summary. Keep both SSM release records unchanged on skip. Distinguish a verified skip from publication, a cancelled job and a failed decision. No skip counts as a fresh deployment or proves the current contents of every live object.

#### Static asset response types

On full TEST publication, derive expected media types from the existing `webContentType` mapping. After the existing invalidation completes, compare every public GET response with its expected bytes and normalized media type (trim, lowercase and ignore parameters). Reject missing or unexpected types, HTML fallbacks, redirects and byte mismatches. Cover HTML, CSS, JavaScript, JSON, manifest, icons, SVG, PNG and WebP. Require a deliberate mapping for new formats. Preserve the existing upload order and immutable asset policy.

For the observed stale WebP, derive the exact hashed desktop and mobile login image paths from the current build and include them in the existing TEST invalidation alongside index, configuration and flags for the corrective rollout. Bound the paths to the known image family. Never purge all assets. Use a fresh GET after completion. A repeated wrong type blocks acceptance even with matching bytes. A query string or a correct origin response alone cannot establish an edge fix. Record observed cache hits and misses separately. Remove temporary paths after verified correction in a later reviewed change. Existing browser caches cannot be cleared by a CDN invalidation.

#### Early diagnostics

Instrument automatic TEST checkout, Node and pnpm setup, change discovery, dependency installation, evidence verification, publisher head check, SAM setup, release build, credential setup and metadata loading before the existing publisher timer. Give steps stable IDs and collect actual outcomes. Use job-local, always-run summaries with a minimal shell fallback independent of checkout, Node, pnpm and installed dependencies. Use GitHub step timestamps for external actions when local duration is unavailable. Mark unknown durations unobserved. Distinguish skipped, failed, cancelled and unobserved steps. Never infer success from absent evidence.

Report run, attempt, SHA, job, first failing step, stable reason and safe next action. For example, `node-setup-failed` directs the operator to inspect runner availability and the pinned Node version. Retain the first failure if later cleanup fails and keep the publisher's more specific failure and lock result. Exclude raw errors, environment values, credentials and traces. Avoid duplicate intervals. Runner loss or cancellation can prevent summaries. Use Actions status and timestamps as fallback. Keep the pinned preparation workflow unchanged.

## Observable behavior

- **Discriminating example.** A proven IAM-only change missing runtime template read access reports a role and operation category before application build. An otherwise identical change that also modifies the Lambda runtime selects full validation. Neither may skip deployment classification.
- **Failure case.** A policy-only correction after an unsuccessful shared-package push still selects full validation. If transfer is enabled, an altered artifact with the right SHA stops before publication. A stale lock enters reconciliation.
- **Verification limits.** Synthetic fixtures can reproduce known IAM requirements and preview shapes. Only AWS establishes effective access and the actual change set. A successful release proves neither authenticated UI behavior nor PROD readiness.

## Significant alternatives

Removing the duplicate suite first saves a measured job per push at low maintenance cost. Selective validation adds coverage maintenance, so retain a full fallback and enable each category only with evidence. Same-run artifact reuse bounds provenance and retention complexity. Cross-run caches and new runners add operational cost without addressing the observed validation duplication. A separate read role requires its own justification and approval.

A workflow-wide skip would avoid more setup but lose the protected comparison with the accepted application and any required preparation. A locked publisher decision reuses existing permissions and verification at the cost of keeping the job and its setup. Restricting the first list to verification files makes fewer pushes eligible and keeps the proof small. The original #174 publisher rewrite would still require a full rollout.

## Contract impact

At implementation update [TEST delivery](../test-auto-deployment.md), [deployment routing](../deployment.md#automatic-test-delivery), [verification](../local-testing.md#verification-entry-point) and [workflow validation](../project-workflow.md#validation) together with affected policy fixtures. Reconcile the staged preparation wording against the [accepted #173 receipt](../releases/2026-12-31-test-runtime-node26.md) and current wiring before changing pins. Both publishers include workflow sources in the [delivery manifest](../../scripts/fl-rebuild/release-manifest.ts). Review TEST digest and registration effects before delivery. A changed shared manifest will block PROD publication against its old approval. Before any future main integration, require separately authorized verification and registration of the exact candidate PROD delivery manifest under the PROD procedure. Keep that work outside #174. Preserve the current TEST runtime pin unless a separately authorized rotation updates trust, protected settings and caller together. No product specification index, API, schema or UI changes.

## Acceptance Criteria

### Functional Acceptance Criteria

- An eligible automatic TEST push runs each required deterministic check once. Dispatch still validates fully. Existing event-level skips receive no AWS credentials. Phase 6 uses the ordinary restricted TEST session to decide whether to omit publication.
- An eligible verification-only candidate records a distinct skip and retains the accepted SHA, digest and status. No SAM packaging, application change set, Lambda code update, web write or invalidation occurs. The lock is released. Mixed inputs select full delivery. Uncertain operations block.
- A stale WebP with correct bytes and `application/octet-stream` fails full TEST acceptance. The correct type passes after targeted invalidation. A failed setup reports the earliest known failure without leaking provider output or blaming an unstarted check.
- The two #173 regressions are covered before packaging. Unknown or unsafe live changes still block execution.
- If phase 3 proceeds, a covered narrow change demonstrates fewer executed tests with an auditable explanation. Mixed, stale and incomplete cases follow the specified escalation rules.
- Evaluate same-commit retry and repeat live gates. If phase 4 proceeds, prove matching output reuse and reject tampered or cross-commit artifacts. Record measurements and rationale for each deferred phase. Deferral does not block TEST qualification.
- Comparable timing evidence shows faster feedback and a successful TEST release with all applicable gates, final verification, accepted state and lock release. Report unmet targets and missing observations explicitly. PROD remains unchanged.

### Applicable Global Acceptance Criteria

Apply [project validation](../../AGENTS.md#validation), [review](../project-workflow.md#review), [local verification](../local-testing.md#verification-entry-point) and [completion reporting](../operations/project-workflow-procedures.md#completion-reporting).
