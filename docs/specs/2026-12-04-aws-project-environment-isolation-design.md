# AWS Project and Environment Isolation Design

**Status:** TEST domains, R6 publisher/ref takeover and TEST R10 automatic publication are accepted. TEST code publication ec44c6f passed its real push/CI/deployment; PROD and main stayed unchanged. Old application/delivery stacks are deleted; data, certificates and the operator stack remain retained. The temporary IAM policy was revoked. See [retirement evidence](../releases/2026-12-08-legacy-stack-retirement.md). [Handover evidence](../releases/2026-12-08-test-publisher-handover.md) records the scoped failure/repair, complete approvals and successful retry; PROD steady releases and cleanup remain separate.
**Created:** 2026-12-04 (Pacific/Auckland).
**Updated:** 2026-12-09 (Pacific/Auckland).
**Current acceptance:** [December 9 deployment and schedule evidence](../releases/2026-12-09-isolation-runtime-acceptance.md) verifies TEST d36f593 automatic publication with approval version 4 and actual PROD five-task execution. Thirteen user-confirmed historical holiday dates remain untouched. Real-user PROD acceptance is complete by December 9 user report; normal PROD release qualification remains pending; retained-resource disposition is separate.
**Tracking/working branch:** [Issue #148](https://github.com/bluewuxi/family-ledger/issues/148); codex/issue-148-environment-isolation from verified test d36f59308b2b34038d1b65a013dfe55ba5830096. Documentation edits are local pending authorized delivery. The earlier PROD executable baseline remains acff1c6839a547024e54660efbb9d67c29b8b7a8 (CI #75). Legacy test-ref takeover is complete without history rewriting; this TEST retry did not publish PROD.
**Implementation plan:** [Tasks, gates, and roadmap](../plans/2026-12-04-aws-project-environment-isolation.md).
**Governing sources:** [Project rules](../../AGENTS.md), [workflow](../project-workflow.md), [architecture](../architecture.md), [auth](../auth.md), [API](../api.md), [data model](../data-model.md), [deployment](../deployment.md), [legacy TEST delivery](../test-auto-deployment.md), [time policy](../time-policy.md), [backup/restore](../operations/backup-restore.md), and [local verification](../local-testing.md#verification-entry-point).
**Component instructions:** [Infrastructure](../../infra/aws/AGENTS.md), [scripts](../../scripts/AGENTS.md); future runtime/shared/web changes must load their own root-to-target instructions.

## PROD publication extension

The user selected main CI followed by automatic PROD code publication, reusing TEST rather than creating another release method. The [PROD contract](../prod-auto-deployment.md) owns branch/Environment/OIDC separation, initial original-data readiness confirmation and complete existing release gates. The shared publisher is implemented locally; live role/configuration/approval installation, switch activation and first hosted acceptance remain separate authorized operations. Initial disconnected preparation and binding/activation guards remain unchanged. The thirteen historical holiday dates remain untouched.

## Intent and selected approach

Operate independently named fl-test and fl-prod deployments in the same AWS account. New TEST uses an independently restored database; PROD retains the original real-data database. Create disconnected resources first, then prepare dependencies and contain old writers before reference migration/runtime activation; enable PROD schedules and connect PROD domains as separate explicit steps. Keep new TEST tasks running throughout. Branch publisher/ref retirement and final TEST domains remain separate transitions.

| Approach | Consequence | Decision |
| --- | --- | --- |
| Parallel fresh provisioning | New `fl-test-*` resources and new SSM paths; no adoption, rename, or update of legacy resources | Selected by the user |
| In-place conversion | Change existing names/paths/permissions and coordinate their rollback against the real-data environment | Outside this route |

The selected resource abbreviation is fl, with separate TEST/PROD namespaces, deployment tags and final-domain allocation. Initial generated endpoints avoid legacy domain conflicts; later custom-domain connection requires its own accepted operation.

The repository/package stays `family-ledger`; product UI stays `Family Ledger` / `金财屋`. Only the infrastructure prefix becomes `fl`. No new infrastructure framework, always-on backend, application permission model, or tax behavior is introduced.

## Authorization and ownership

The user authorized implementation/integration, independent PROD creation and bounded actual-failure repair, original-RDB/dependency preparation, old-writer/job/file-route containment, reference migration, runtime activation, then schedule activation and PROD domains. Extra independent review was waived for the later PROD operations. The [runbook](../operations/fl-test-rebuild.md#independent-prod-creation-preparation) records the executed order; [accepted receipts](../releases/2026-12-08-prod-schedules-and-domains.md) distinguish public/configuration verification from pending real-user and scheduled-execution acceptance.

Ownership is resource-specific: new deployment resources have verified stack/attempt IDs; original credentials/files remain preserved; legacy containment was limited to authorized writers/jobs/file routes and two original-RDB reference rows. Shared hosted-zone PROD record changes are accepted, while TEST records and shared OIDC ownership/lifecycle remain unchanged. Future cleanup, branch/publisher transition, TEST-domain takeover and data changes require their own scope.

The consolidated documentation is published to main with CI verification under [issue #150](https://github.com/bluewuxi/family-ledger/issues/150). That delivery includes no additional cloud/data operation or deployment-guard change.

## Current-source evidence and limits

At the branch baseline, templates explicitly name `family-ledger-test-*` resources, runtime state uses `/family-ledger/test-deployment`, and backend secrets use flat `/family-ledger/test_*` paths. Existing delivery accepts the `test` branch and GitHub Environment `test`; bootstrap expects a stable existing application stack. Operator SAM commands use `--resolve-s3`, which must not be reused to upload new artifacts to an existing managed bucket.

Current live evidence covers independent TEST/PROD resources and databases, original-RDB dependency/reference migration, active PROD runtime/jobs and PROD domains. New TEST user login/main-page acceptance and its first backup passed. PROD public HTTPS/configuration/auth-gate checks passed; real-user login/page/file checks and first scheduled executions are still pending. R9 now connects both TEST domains to new TEST, with final-domain user login/main-page acceptance recorded separately from earlier generated-endpoint acceptance.

## Roadmap and branch lifecycle

The accepted main source includes the reconciled legacy application, rebuilt TEST infrastructure/CI and qualified independent PROD creation entry. R5/R7 source integration and CI #75 are complete. R8a resources and R8b operational handover used that unchanged executable baseline. No unrelated application work is included in the cutover.

The completed order was R5/R7, R8a/R8b, R9 TEST domains, then R6 publisher/ref transition and TEST R10 automatic publication. Legacy publisher retirement preceded test-ref reuse. Legacy cleanup and PROD steady-release qualification remain separate.

New TEST's five schedules remain enabled with unchanged configuration. Its scheduled backup and FundRock runs have passed; remaining TEST and PROD first-run checks continue independently. Pending observations and PROD user acceptance do not block R9 or count as passed. Full TEST baseline registration remains a code-publication gate, not a domain-transfer gate.

| Stage | Actual status | Remaining boundary |
| --- | --- | --- |
| R0–R2 design/contracts/implementation | Complete; offline checks and implementation review passed | Fixtures do not establish live acceptance |
| R3 disconnected new TEST | Complete; independent resources, generated endpoints and delivery bindings accepted | Retain original ownership and failure receipts |
| R4 new TEST data/runtime | Complete; independent restore, secrets/files/current verifiers and user-reported login/main-page acceptance accepted; five schedules enabled | Backup/FundRock passed; remaining observations are non-blocking; baseline is required for ordinary publication |
| R5/R7 source integration | Complete; reconciled main acff1c6839a547024e54660efbb9d67c29b8b7a8 passed CI #75 | No automatic PROD release or test-ref takeover |
| R6 publisher/ref transition | Complete; legacy publishing denied and test fast-forwarded to ec44c6f | History, old runtime roles, shared OIDC and independent drafts preserved |
| R8a PROD resources | Complete; existing bootstrap reused, independent application/generated endpoints/static files accepted with DB/runtime/jobs held | Historical held state is not the current active PROD state |
| R8b PROD operations | Complete; original RDB/dependencies, old-service containment, reference reconciliation, runtime, five schedules and PROD domains accepted | First scheduled executions and real-user acceptance remain pending |
| R9 new TEST domains | Complete; public/configuration checks and user-reported final-URL login/main pages passed | Legacy stacks retained; preserve the reused web certificate during later cleanup |
| R10 steady releases | TEST complete; full baseline and automatic publication accepted | PROD operator-run qualification and legacy cleanup remain separate |

New TEST already runs against its independent TEST database; do not repeat its restore, dependency transfer or broad readiness qualification for R9. The user confirms no PROD/TEST data entry and freezes code outside this plan until completion, while allowing parallel specification/documentation edits. Preserve those edits and check relevant conflicts only. At R9 entry TEST domains were logically vacant but still had legacy AWS bindings; the separately authorized transfer is now accepted. Use the [focused remaining checklist](../plans/2026-12-04-aws-project-environment-isolation.md#remaining-work-test-domains-first). Check actual schedule times/in-flight jobs and explain scheduled data changes; wait only for a relevant overlapping execution rather than imposing a general application drain. Keep old writers/jobs paused and active PROD/new TEST schedules unchanged. No-data-entry confirmation is not proof that old deployment runs or issued AWS sessions are absent; inspect those when retiring publishers. Preserve history, current data and required retained resources. R9 had explicit domain-operation authorization; subsequent ref/publisher changes and cleanup retain their own scope.

R1 defines only the contract. R2 and the entire disconnected R3 can finish without a real database; the restore task need not provision one to unblock them. The hard dependency is the start of R4, immediately before the first real database binding, credential creation, or database-capable runtime use. This does not authorize either task to perform the other's data/cloud operations.

R5 source reconciliation is complete. For R6 reuse that evidence under the user's code freeze; inspect only changes related to this plan and relevant conflicts with parallel documentation. An unexpected executable change requires focused reconciliation, not repetition of all completed R5 work. No branch takeover may silently discard financial/auth/security fixes or bypass conflict review.

The [2026-12-07 R5 review checklist](../releases/2026-12-07-r5-version-reconciliation.md) records the observed refs, six legacy promotion commits, zero post-fork committed fixes, overlap reconciliation, local corrections/validation and independent review. F1-F4 are corrected: correlated release-lock retention, complete delivery-source approval, complete Lambda environment comparison and valid synthetic fixture configuration. The IAM catalog warning retains its exact R3-qualified stage grant and a scope regression. New TEST schedule restoration is complete; first-run observation continues. Legacy/main integration, PROD-entry implementation, baseline registration and later cloud/data actions retain separate gates; current offline implementation grants no cloud execution authority.

## Independent PROD creation entry preparation

Early disconnected provisioning exposed AWS permission failures before the original-RDB containment window. The implemented PROD entry was integrated into main and passed CI #75; independent held resource creation then completed using the existing bootstrap. Later original-RDB/runtime/schedule/domain operations were separately authorized and accepted. The generic entry retains generated/unbound/held admission; current service status is maintained in the R8 plan and receipts.

`scripts/bootstrap-fl-prod.ts` supplies an explicit operator-only PROD entry sharing stage-bound provisioning helpers with the environment-checked TEST entry. Admission permits only held PROD on a clean exact accepted `main` commit, with protected legacy/new TEST stack baselines. TEST keeps its feature-only and distinct-project rules; PROD bound operations and CI preparation remain rejected. Local fixtures do not establish live readiness.

The entry requires independently approved `prod`/`main` identity, a clean exact accepted commit, account/role/regions, new stack ownership and protected inventory covering both serving legacy resources and accepted new TEST. Preparation stages are bootstrap, application, endpoint bindings and delivery bindings only. Require `DomainMode=generated`, `DatabaseBindingState=unbound`, `EnableRuntime=false` and `EnableScheduledJobs=false`; API/business-job concurrency stays zero. No secret resolution, DDB credential initialization, SQL, business invocation, custom domain or successful runtime-release registration is allowed. Source/artifact identity and stage proofs must survive every substep and retry; runtime/data operations require their own later bound proofs.

Use distinct PROD roles, artifact storage, locks, journals and `/fl/prod/` metadata. Shared OIDC/DNS are inventoried read-only; there is no update/adoption of TEST or legacy resources, reuse of their locks/approvals, or premature final-domain attachment. Resolve generated endpoints and verify prepared static bytes without a database/runtime probe. Read back exact physical ownership, completed change-set/stack correlation, holds and unchanged protected configuration before accepting resource preparation.

The entry's `protectedStacks` checks hash CloudFormation metadata and Original templates; they are not a live drift detector. Actual operator acceptance also requires separately captured live configuration comparisons for protected resources. Local fixtures establish neither those readbacks nor cloud preservation. New journals are separated by environment and attempt; historical inputs/receipts remain unchanged.

Before execution, select explicit preservation of successful new resources on failure and record durable stack/change-set identities. Missing permission is corrected only from observed service evidence with an exact reviewed role/policy diff; template defects require a new reviewed source commit and change set. Reuse successful owned members through AWS-supported same-stack retry/update after terminal-state reconciliation. Do not delete/recreate a stack, adopt collisions, substitute administrator/legacy authority, release an unknown/active lock or build a general recovery service. Cleanup, failed-rollback recovery and any mutation beyond the approved new-only repair scope require their own authority. No R8a result certifies R8b or enables PROD schedules.

## Naming and resource identity

Use canonical `ProjectId=family-ledger` and `ResourcePrefix=fl`. The logical application environment is `test` on the feature branch; it is not named `feature` or `next`. Resource identity never depends on the current Git branch name, so later branch takeover does not require another AWS rename.

| Resource | New TEST naming | Future PROD naming |
| --- | --- | --- |
| Application stack | `fl-test` | `fl-prod` |
| Certificate stack, when custom domains are authorized | `fl-test-certificates` | `fl-prod-certificates` |
| Delivery/bootstrap stack | `fl-test-delivery` | `fl-prod-delivery` |
| API Lambda / role | `fl-test-api` / `fl-test-api-role` | `fl-prod-api` / `fl-prod-api-role` |
| Jobs / Scheduler group | `fl-test-{purpose}` / `fl-test-jobs` | `fl-prod-{purpose}` / `fl-prod-jobs` |
| Auth table | `fl-test-auth` | `fl-prod-auth` |
| Resource Group | `fl-test` in each relevant region | `fl-prod` in each relevant region |
| Buckets | `fl-test-{purpose}-{account-id}-{region}` | `fl-prod-{purpose}-{account-id}-{region}` |
| Lambda log groups | `/aws/lambda/fl-test-{purpose}` | `/aws/lambda/fl-prod-{purpose}` |
| SSM root | `/fl/test/` | `/fl/prod/` |

Use lowercase ASCII and hyphen-separated purpose names, validate full service-specific name limits, and derive account/region tokens at runtime or through CloudFormation pseudo parameters. Do not commit actual account IDs, ARNs, bucket names, or other generated identifiers. Explicitly name resources that support names; generated AWS IDs remain acceptable for types without controllable physical names. Inventory all such exceptions.

Names must be unoccupied before initial creation. An existing `fl-test` name is not automatically owned by this task: reject it unless a recorded, verified provisioning attempt established ownership. The first application preview must contain only approved additions and no legacy resource import, update, replacement, removal, or ownership transfer. Later retries may manage only resources proven to belong to this new deployment.

## SSM hierarchy and tags

SSM parameters are freshly created at new paths; legacy parameters are not renamed, copied by default, rewritten, or deleted. The secret paths below are reservations until R4: do not seed fake credentials, dummy project URLs, or placeholder service keys during disconnected preparation. New infrastructure/state metadata can exist without runtime secrets.

| Purpose | New TEST path |
| --- | --- |
| Supabase URL | `/fl/test/secrets/supabase/url` |
| New database service key | `/fl/test/secrets/supabase/service-key` |
| Database password, if separately needed by operator tools | `/fl/test/secrets/supabase/database-password` |
| Trading-password gate verifier | `/fl/test/secrets/trading/gate-verifier` |
| Account trading password | `/fl/test/secrets/trading/accounts/{account-id}/password` |
| Migration approval | `/fl/test/delivery/approvals/migrations` |
| Infrastructure approval | `/fl/test/delivery/approvals/infrastructure` |
| Successful release / status | `/fl/test/delivery/releases/last-success` / `/fl/test/delivery/releases/status` |
| Deployment lock | `/fl/test/delivery/lock` |

PROD uses the `prod` environment segment. Account IDs in trading paths are stable application UUIDs, not user-supplied names. New TEST PostgreSQL credentials come from its independent database handoff, never a fallback to the original project's keys. PROD explicitly binds the original database through separately verified `/fl/prod/` parameters under the R8 handoff below; this is not a legacy-path fallback. Runtime values remain server-side; no secret values or verifiers enter logs, source, checkpoints, or frontend configuration.

New approval records attest to independently verified effects on the new database/resources. An R3 infrastructure attestation is explicitly scoped to the disconnected skeleton; database/migration approval remains absent or pending until R4. Do not invent approvals or seed `last-success` as a fully accepted application release while runtime is held. Prepared artifacts and metadata checks are preparation evidence only. Do not copy legacy approvals or lock state, even when source hashes match. The new lock governs only the new resource/data scope; it cannot authorize or coordinate a mutation of legacy resources.

All supported new resources require `Project=family-ledger`, `Environment=test|prod`, and an explicit `Component`. Add `Deployment=fl-test|fl-prod` to distinguish the new deployment from legacy resources with the same project/environment tags. Resource Groups query project/environment/deployment; users can additionally filter component.

Use components `application`, `web`, `api`, `jobs`, `auth`, `attachments`, `market-data`, `backup`, `secrets`, `observability`, and `delivery` as defined by responsibility. Shared DNS/OIDC inventory entries can be classified `dns`/`identity` without changing their actual tags. Log groups follow their function's component; the cross-component retention helper is `observability`.

Tag only supported types. Scheduler schedules are represented by their newly created tagged group; unsupported DNS/configuration/policy wrappers are listed with their owning parent/stack. Preserve per-resource component overrides rather than inheriting a generic stack component. No tagging request targets legacy/shared resources.

## Final domains and bootstrap endpoints

The final mapping is fixed in the design now:

| Environment | Final web | Final API |
| --- | --- | --- |
| TEST | `https://test-fund.kidrawer.com` | `https://test-fund-api.kidrawer.com` |
| PROD | `https://fund.kidrawer.com` | `https://fund-api.kidrawer.com` |

This table reserves intended ownership; it is not a DNS or CloudFront/API binding operation. Existing association/availability must be independently inspected before cutover. A CloudFront alternate domain cannot be attached to two distributions at once; see [AWS domain restrictions](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/CNAMEs.html).

Use the implemented explicit DomainMode=generated|custom:

- `generated` is the mandatory initial creation mode while legacy resources remain untouched. Use the new distribution's AWS HTTPS hostname and the new HTTP API's generated HTTPS endpoint. Do not create/update custom-domain associations, Route 53 records, or DNS-validation records. Certificate/custom-domain resources remain deferred.
- `custom` is a separately authorized later phase. The future certificate stack is in `us-east-1` and the API certificate remains regional. Releasing occupied legacy aliases/API mappings and changing existing DNS records requires its own cutover approval; the new provisioning role/CI cannot do it.

Both endpoint modes keep browser configuration limited to `{ apiBaseUrl }`. The selected API URL comes from validated new-stack outputs, not a legacy Vite fallback. Resolve CORS against the actual selected new web origin. An unready custom domain fails; do not silently redirect the frontend to legacy API/data.

Generated mode requires an explicit acyclic sequence. First create the new distribution, HTTP API, and storage while runtime is held, cross-origin access is omitted/closed, and CSP permits only safe bootstrap sources. Then read the actual new outputs, bind the new provisioning policy to their exact API/distribution/header-policy IDs through an owned delivery-stack policy update, and apply a separately reviewed application update to those newly owned resources using literal validated origin parameters for API/S3 CORS, CSP, and runtime config. This avoids CloudFront → CSP → API/bucket → CloudFront intrinsic-reference cycles. `EndpointBindingState=unresolved|resolved` records the phase; runtime cannot be enabled until exact endpoint bindings are verified and registered. Do not use wildcard CORS, a legacy domain, or a fake endpoint to break the cycle. This entire sequence is database-free.

## New database and external dependencies

### Required only at the late binding gate

Use a discriminated `DatabaseBindingState=unbound|bound`. `unbound` is valid for local work, AWS skeleton creation, endpoint binding, artifact preparation, metadata inventory, and restricted delivery-role setup. Its target contract requires AWS/resource/branch expectations but no actual Supabase project, database secret, restore certificate, or live database probe. Omit database connection values rather than substituting fake/legacy defaults; API/business runtime and schedules remain held, and a config resolver rejects connection attempts before any secret read.

`bound` is required immediately before real database/credential binding or any database-capable activation. Only then require the independent handoff, exact project/endpoint/user metadata, schema evidence, and appropriate data/credential authorization. CloudFormation rules and runtime guards reject `unbound` plus enabled runtime/schedules, unresolved endpoints plus enabled runtime, or any attempt to treat skeleton verification as data acceptance. Normal live-release success requires bound/verified activation; disconnected preparation does not weaken the delivery gates.

The other task owns database provisioning, schema/restore/data validation, mappings, and any data changes. Schedule its real project creation/restoration as late as practical before R4. Its handoff must identify the new Supabase project and approved endpoint metadata, source backup version/checksum/time, compatible migration/exporter/RPC state, verification evidence, and explicit status for pending leases/repair state and external dependencies. The new TEST project must differ from the original real-data project. Future PROD is the separately approved exception that must bind the original project; TEST's original-project deny must not become an unconditional rule that makes R8 impossible. Legacy AWS resource mutation restrictions remain separate and unchanged.

The restored database remains a sensitive copy of family data. A test label does not authorize destructive fixtures or cleanup. The original database is now bound to PROD; test changes are never copied/merged back to it.

### Database recovery and one-time dependency preparation

The selected data backup/recovery boundary is databases: RDB/Postgres and DDB/DynamoDB, with independent procedures. The existing scheduled application bundle contains only allowlisted RDB tables; it is not a synchronized RDB/DDB backup. DDB retains its own recovery procedure, but this fresh TEST environment needs no old authentication-table restore. See the maintained [backup boundary](../operations/backup-restore.md#backup-scope) and [authentication recovery](../operations/auth-recovery.md).

| Data or dependency | Selected new TEST treatment | Acceptance boundary |
| --- | --- | --- |
| RDB ledger | Restore the verified application backup into the independent database, preserving stable identities and exact values | Compare every restored table and row; retain original restore evidence |
| DDB authentication | Use a fresh target table; selectively transfer enabled users' current live-source password verifiers; import no source sessions or rate counters | Match stable identities/current access, condition-check source payloads, advance independent target credential versions and invalidate prior target sessions; real-user login remains separate |
| SSM trading passwords and extra-password gate | One-time, explicitly authorized in-memory transfer to new tagged SecureString paths | Source remains read-only; compare destination values without logging or backing up decrypted secrets |
| S3 retained CSV/PDF bytes and versions | One-time exact-version copy into the new private versioned bucket, including retained unlinked versions | Verify bytes/metadata and keep a private old-to-new VersionId mapping; do not invent attachment associations |
| Database file references | Reconcile only references whose destination versions have passed verification | One guarded target transaction; preserve financial data and identities, keep triggers enabled, and allow normal affected-row update timestamps |

SSM/S3 transfer is external environment preparation, outside the database backup/recovery mechanism. The small data volume and one-time purpose justify bounded operator copies; no automatic secret/file backup, synchronization service or general recovery engine is introduced. DDB authentication items contain no file/SSM references and require no writes for the SSM/S3 copy itself. Missing source bytes cannot be recovered from database metadata.

For login continuity, the user separately selected [current-verifier transfer](../operations/auth-recovery.md#current-verifier-transfer-into-an-isolated-environment) for enabled users. Copy only the supported current scrypt verifier from the running source, in memory; do not restore historical credential payloads, source credential versions, sessions, rate counters or sign-in history. Preserve target SQL identities/roles/grants, skip inactive identities, require ordinary non-temporary source credentials and use one DDB transaction with source read assertions and target compare-and-swap writes. Existing target temporary credentials and sessions become invalid through increased target versions. Future password changes are independent between environments; this is not credential synchronization. Historical/PITR recovery continues to require fresh credentials.

The user-authorized [one-time dependency copy](../operations/fl-test-rebuild.md#one-time-external-dependency-copy) and [current-verifier transfer](../operations/fl-test-rebuild.md#current-password-verifier-transfer) are complete. Separate supplemental handoffs accept trading secrets/files/versions and the two enabled users' current credential data while preserving original RDB/bootstrap/file-copy evidence. The later [user-reported acceptance](../releases/2026-12-07-fl-test-user-acceptance.md) separately accepts manual login and the main pages within its stated scope. Source credentials remain unchanged, target versions advance independently, and no source sessions/rate counters or inactive-user credentials are imported. Offline implementation alone still grants no source access or target data mutation; future copies require their own scope. Data preparation does not authorize publishing, schedule activation, domain/branch changes or PROD cutover.

Fresh infrastructure provisioning must explicitly set `EnableScheduledJobs=false` and proposed `EnableRuntime=false`. The API and business-job Lambdas start with reserved concurrency zero so public requests or accidental invocations cannot initialize data; the isolated log-retention CloudFormation helper remains runnable because it manages only the new log resources. Endpoints/outputs can be checked as infrastructure metadata without invoking the application. Enabling runtime is an independently authorized configuration step within R4, after verified database binding and resolved endpoints; schedules remain separately disabled until their own activation scope is granted.

Do not invoke market-data, snapshot, backup, catch-up, repair, or business write endpoints for acceptance. Authentication initialization, login/session writes, and other data-writing tests need their separately defined scope; they are not part of the current offline implementation request or a zero-data-write provisioning phase.

## PROD database and external-dependency handoff

R8 follows the successful new TEST methods with PROD-specific target guards and a controlled serving-system handover. This section selects the migration design only; live inventory, source reads, target writes, writer containment, domains and activation require the separately authorized R8 procedure. Existing TEST acceptance does not establish PROD readiness.

The sole source is the still-serving legacy system and its latest real state. R8a prepares independent `fl-prod` / `fl-prod-delivery` resources, `fl-prod-auth`, private purpose-specific buckets and reserved `/fl/prod/` paths from the reviewed R7 `main` commit, without database binding or runtime secrets. R8b separately binds the original authoritative Supabase RDB while new runtime/schedules remain held, then performs the controlled dependency/service handover. Preserve current identities, roles, grants, financial values and durable control state; do not restore a stale backup over it, create a replacement ledger or copy any new TEST data back to it.

| Dependency | Selected PROD migration | Required evidence |
| --- | --- | --- |
| DDB credentials | In memory, copy only current supported ordinary scrypt verifiers for identities enabled in the original RDB; create target credentials conditionally in the fresh table, or CAS-replace only independently reviewed target state | Atomic source `USER#` payload/version conditions plus target-only credential writes; independent target versions above any existing target credential/session versions, no bootstrap change-password requirement, no source versions/sign-in history or inactive-user credentials imported |
| DDB sessions and rate counters | Do not read or copy source `SESSION#` or `RATE#` items; require users to log in to PROD again | Fresh target state, or exact preservation of independently created target items; any earlier target sessions become invalid when credential versions advance; source sessions cannot authorize against the new table |
| Database configuration | Bind the original project's exact URL/service key, and operator DB credential only if needed, into the verified PROD secret paths | Values resolved from approved current source secrets in memory; target SecureString/tag/value readback, no accidental TEST-project binding or credential rotation affecting the old service |
| Trading secrets | Copy current account passwords and the extra-password gate into `/fl/prod/secrets/trading/accounts/{uuid}/password` and `/fl/prod/secrets/trading/gate-verifier` | Stable account UUID coverage, supported gate format and in-memory equality; no plaintext/verifier files or logs |
| S3 statement sources | Copy every required retained CSV/PDF version, including retained unlinked history, into the new private encrypted/versioned attachment bucket | Pinned source versions, exact bytes/SHA-256/size/content metadata and private source-to-target key/VersionId mapping; no fabricated attachment links or expired pending bytes |
| RDB file references | After verified destination availability and old-service containment, reconcile only affected keys/VersionIds in the original RDB | One locked, baseline-checked transaction with normal triggers enabled; full-ledger comparison allows only reviewed reference substitutions and affected-row update timestamps; preserve financial values, identities and audit attribution |
| Other storage and delivery state | Inventory market-source archives and historical backups separately; retain source evidence/buckets with verified ownership/access and their existing retention until an explicit disposition. Any required copies need their own manifest/retention checks. Build web/code artifacts from the reviewed commit | No blanket bucket clone, TEST-data copy, invented backup success or copied legacy approvals/locks/release records; initialize new PROD approvals and release state from actual verification |

Initial target secret creation is non-overwriting. Prepare initial credential/secret copies without overwriting targets; revalidate current source values/versions after source changes are contained and reconcile any delta before activation. Pre-copied files are reusable only after current version/reference revalidation; transfer any final retained-file delta and stop on missing bytes. A conflicting target parameter or changed capture is a reconciliation gate, never an implicit overwrite. Any necessary target-only secret correction needs exact reviewed versions/values, an exclusive owner lock, held target writers and explicit correction scope; SSM has no assumed value-level CAS guarantee.

Before final capture, contain and drain legacy application/business jobs and all relevant identity/password, trading-secret, upload/link and ledger mutations. Keep new writers off. Record a current backup/checkpoint, current SQL access, selected source credential versions, SSM metadata and referenced S3 versions. Re-read these inputs under the cutover window; use atomic DDB source read assertions, target conditions and post-transfer access checks as in new TEST. SQL/DDB/SSM/S3 do not form one distributed transaction: use durable per-store intent/readback, fresh revalidation and separate acceptance; unknown outcomes retain the owner lock and block activation.

The original RDB is shared during handover. Once its file references point to the PROD bucket's versions, the old API configured for the old bucket must not serve those file routes or resume writes. Maintain an explicitly reviewed maintenance/containment boundary through reference reconciliation, coherent new-runtime activation, real-user acceptance and traffic handover. Preserve legacy DNS/old TEST aliases until their separately authorized R9 transition. Enable PROD schedules only after old writers/jobs are proven contained and their separate activation scope is approved; never run both job sets against the original ledger.

Recovery preserves the current original RDB plus both source/destination files and latest auth/secret state. Any inverse reference mapping or prior-service return needs fresh exact-state/compatibility checks and its own authority; old application configuration cannot read new-bucket VersionIds by assumption. After any accepted PROD write, never restore a stale DB/auth snapshot, overwrite newer secrets or blindly revive old writers. Prefer a compatible forward fix. Original migration evidence stays immutable; the PROD handoff records its own actual results and first-write checkpoint.

TEST-specific operators retain their distinct-project guards. The executed PROD handover used bounded private operators with independently checked original-project identity, fresh-table conditional credentials, PROD paths and exact owned resources; it did not bypass TEST checks by changing an environment string. Additional independent review was waived by the user. The [R8 checklist](../plans/2026-12-04-aws-project-environment-isolation.md#r8-prod-dependency-migration-and-handover) records completed operations and pending acceptance. The generic disconnected PROD entry does not become a bound/runtime release executor.

## Fresh deployment and pipeline isolation

Future provisioning requires separate new artifacts and execution identities. Do not reuse `--resolve-s3` to upload into an existing SAM-managed bucket. Create the new private artifact/bootstrap resources first, then package to their exact outputs; create the new application stack, and only then finish the new restricted code-delivery bindings and verified baseline. Do not run the legacy bootstrap script against the legacy target as a shortcut.

Use a new GitHub Environment `fl-test`, a new role trusting the actual repository's discovered OIDC subject for that Environment, a new lock/state root, new concurrency identity, and branch restrictions initially limited to `codex/fl-test-rebuild`. Existing Environment `test`, roles, repository deployment switches, workflows on the old branch, and state remain unchanged during new-environment construction. At the separately authorized R6 handover, explicitly retire the legacy publishing eligibility before the branch name `test` is reused: stop/drain queued and running jobs, contain already issued deployment sessions or wait for verified expiry, and block further legacy Environment/role assumption from the retired route. A push-enable switch or superseded-head check alone does not prove this boundary. Do not revoke old API/jobs runtime roles or stop the still-serving old service before R8. Keep the shared OIDC provider intact. Do not enable new automation under current authorization. Future PROD stays operator-run.

A target context must independently verify project, prefix, logical environment, AWS account/role, application/certificate regions, new stack ownership, endpoint mode, binding state, and permitted branch. Database reference/readiness is mandatory only for bound operations; disconnected operations are not allowed to resolve credentials or make database calls. Mutation before the applicable preflight, including lock creation, is forbidden. Reject unauthorized legacy Supabase/SSM/bucket/auth/resource references and all unknown defaults rather than broadening IAM or falling back to old configuration.

Runtime and operator identities may access only their intended new resources. Read-only references to AWS-managed/public/shared dependencies must be enumerated; runtime permission policies must not grant write access to legacy log groups, secrets, or storage. Bootstrap IAM creation authority is not granted to normal CI. Code-only delivery retains full-manifest approvals, actual change-set inspection, live-equivalence checks, sanitized release evidence, and no manual fallback after failure.

The initial operator is a separately created `fl-test-bootstrap-operator-role`, trusted only by the exact approved operator IAM user, with a one-hour maximum session and a bootstrap-only inline policy. Its initial mutations are limited to the new delivery bootstrap stack, its exact artifact bucket and three child roles through CloudFormation, and its owner-checked deployment lock; no managed administrator policy, PassRole, object contents or service secrets are included. This operator-owned role remains outside CloudFormation ownership. Collision checks exempt only its exact independently approved current-caller ARN and IAM resource type; every other unowned resource remains blocking. Creating/verifying this role authorizes no other resource creation or stage execution. See the [operator procedure and policy limits](../operations/fl-test-rebuild.md#standalone-bootstrap-operator-role).

Independent unbound operator inputs are separate from future bound CI target variables. Record account/role provenance from the authorized creation receipt, a separately inventoried protected-resource baseline and actual shared OIDC subject metadata; never make expected identity follow the live caller or infer subject format solely from default customization. Preparation may identify narrowly scoped permission gaps without modifying IAM or running a creation probe. The GitHub Environment, branch rules and delivery variables must be ready before OIDC delivery use; inactive operator-driven bootstrap needs only the exact prepared trust inputs, not GitHub setting changes or a new database.

The [first-bootstrap checklist and failed-attempt record](../operations/fl-test-rebuild.md#first-bootstrap-final-execution-checklist) freeze one CREATE of the new delivery stack, five logical additions, both bindings false and exact input/request identities. The authorized invocation did not reach its change set. Tagged PutParameter's AddTagsToResource dependency was omitted from earlier qualification; CloudTrail now confirms the original AccessDenied for that action. Local state diagnostics retain only allowlisted service metadata, and failed acquisition cannot retry, release or advance. The separately authorized exact-lock/four-fixed-tag grant is now installed with unchanged surrounding role configuration; IAM cannot restrict AddTagsToResource to creation with the unsupported ssm:Overwrite condition, so direct same-tag retagging of that exact path remains a disclosed residual capability. Metadata/simulation cannot substitute for live handler qualification. Installed-role simulation and refreshed target/collision preflight pass. The frozen retry initially paused at DescribeChangeSet; separately authorized exact-resource permissions and one recovery of the retained change set then completed five-resource acceptance and owner unlock. No fresh attempt/lock/change set was created; the accepted ownership ledger must be reviewed separately for later stages, without rewriting old inputs or replaying completed helpers; this historical bootstrap checkpoint included no later application stage or publication. Full authorized disconnected R3 acceptance is recorded in the current checklist; activation and legacy/shared mutation remain excluded.

## Recovery and future cutover boundaries

Before any new resource is authorized, capture a sanitized new-resource creation/ownership ledger: target, intended names, new stack IDs/outputs, artifacts, status, and retained resources. Initial create failure may affect only the new resource set. Leave the legacy service/data untouched, stop new progress, inspect failed creation/rollback, and retry only after new ownership/stack state is understood. Do not delete a name merely because it matches `fl-test-*`.

The approved [R3 correction](../operations/fl-test-rebuild.md#bootstrap-read-permission-correction-proposal) permits only exact `us-east-1` collision-stack reads and CloudFormation-mediated artifact-bucket ACL/list reads after local safety validation; it grants no cleanup or creation authorization. Initial bootstrap failure uses explicit preservation (`OnStackFailure=DO_NOTHING`), with no new delete grants. The local adapter records exact new identities durably and retains its lock for in-progress/unknown outcomes. CREATE/UPDATE completion requires the exact change set's execution-complete result, a matching stack change-set pointer and operation-specific final status; durable completion precedes packaging or the next preview. Owner-checked release also requires observed cloud quiescence and a durable checkpoint. Local R3 UPDATE ordering is corrected; actual stage/handler execution, later-stage permissions and R4/release adapters remain separately gated. Any cleanup/rollback/retry needs exact new ownership and separate scope.

Keep auth/storage retention and protect schedule groups from accidental deletion of member schedules. Partial metadata/bootstrap operations require a per-resource/key journal. Failed automated publication is incomplete, not permission for manual deployment, lock deletion, administrator escalation, or database restore. Cleanup or recovery of new resources retains its separately approved scope.

The later production/domain/branch handover requires a separate checkpoint and procedure covering old/new writers, in-flight work, user sessions, final-domain availability and bindings, independent secrets/auth, artifacts, DNS/cache behavior, recovery targets, and acceptance. It may modify legacy resources only under that later explicit authorization. Do not enable PROD writers before containing old writers, and do not claim the current zero-legacy-mutation promise extends automatically to future takeover.

Recovery must record the first accepted PROD write as a distinct boundary. Before that boundary, restoring a verified prior writer/domain arrangement is possible only after the new writers are contained. After accepted writes, never restore an older database snapshot or blindly restart legacy writers/SSM state: the same real database and new external auth/secret/file state may have advanced. Prefer a compatible application forward-fix/recovery on the current data/state; any return to old runtime needs independently proven compatibility and explicit authorization. A later TEST-domain failure does not reverse completed PROD handover: keep PROD stable and use verified generated TEST endpoints until the domain problem is resolved.

## Acceptance and current state

Documentation acceptance: route, naming, domain reservations, restore handoff, roadmap, and authorization boundaries are consistent; links/whitespace pass; a builder check reviews important planning gaps. A plan review is not deployed proof.

R2 implementation acceptance: pure naming/target/SSM/tag fixtures; no legacy-resource mutation; generated-domain configuration; fresh-bootstrap ordering; exact new-only previews; jobs disabled; independent code-only delivery; root lint/typecheck/build and affected reviewed checks.

Live acceptance is staged: fresh infrastructure, external-dependency readiness, permitted runtime/auth/browser checks, optional scheduled work, and final domain/branch/PROD takeover are separate. Real user login and viewport requirements follow the maintained browser procedure when that acceptance is authorized; no bypass or synthetic shared writes.

Current TEST/PROD completion and acceptance limits are maintained in the stage table above, the [implementation plan](../plans/2026-12-04-aws-project-environment-isolation.md) and the [operator runbook](../operations/fl-test-rebuild.md). Immutable phase receipts retain their original scope and results; enabled schedules and public endpoint checks do not establish first-run or authenticated visual acceptance.
