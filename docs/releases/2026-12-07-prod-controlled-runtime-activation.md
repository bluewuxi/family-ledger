# Controlled PROD Runtime Activation

**Date:** 2026-12-07 (Pacific/Auckland).
**Status:** Authorized containment, final capture, original-RDB file-reference migration and generated-endpoint runtime activation are accepted. Real-user login/page/file acceptance remains pending. PROD schedules and DNS were not enabled or changed.
**Baseline:** [Held dependency preparation](2026-12-07-prod-held-dependency-preparation.md), using the existing application/template artifacts from executable main `acff1c6839a547024e54660efbb9d67c29b8b7a8`. No source/template change, commit, push or merge occurred. Extra independent review was explicitly waived; no unperformed review is claimed.
**Contracts:** [R8b plan](../plans/2026-12-04-aws-project-environment-isolation.md#r8-prod-dependency-migration-and-handover), [dependency handoff](../specs/2026-12-04-aws-project-environment-isolation-design.md#prod-database-and-external-dependency-handoff), and [operator procedure](../operations/fl-test-rebuild.md).

## Old-service containment and capture

Identified five legacy business functions connected to the independently verified original RDB, five corresponding schedules and the old API file-signing role. Saved exact prior concurrency, schedule configuration and bucket policy. Set only those old functions to reserved concurrency zero and disabled only their five schedules, preserving every other schedule field.

Appended an explicit deny for the old API signing role to its original attachment bucket, blocking reads/writes through previously issued signed URLs as well as new old-file routes. The original bucket policy remains otherwise unchanged and original files are retained. AWS normalized a singleton principal array to a string; the initial strict readback stopped, then read-only semantic comparison verified equivalence. Containment was not blindly replayed.

Waited the maximum configured invocation timeout of 300 seconds plus margin after all old invocation gates were closed. Verified no active original API database transaction and no private-table write grants for direct anonymous/authenticated/public clients. Original PostgreSQL access used the historical explicit session-pooler tuple, matching original-project/user UUID checks and `verify-full` TLS, with its password resolved only in memory.

Captured a fresh original-RDB backup/control baseline under containment. Rechecked 14 current secret values/versions, two enabled-user credential verifiers and seven retained file versions against their prepared targets. No secret, credential or file delta required correction/copy. Source sessions/rate counters were not read or copied. Source identities/credentials/secrets/objects were not modified.

## File references and runtime

One original-RDB transaction locked and re-compared all exported ledger tables and its control revision, then updated two statement rows' reviewed CSV/PDF VersionIds. Normal triggers stayed enabled. Both transaction-internal and committed full-export comparisons allowed only the reviewed reference versions and affected-row `updated_at`; financial values, user access, other rows/tables and identities were unchanged. Original and destination files and exact version mappings remain retained.

Reused the exact existing version-pinned application template/code and owned provisioning execution role. The runtime UPDATE changed only `EnableRuntime`; inspected resource changes were limited to the five business function environments/reserved concurrency and configuration-identical disabled schedule Target propagation. Accepted exact stack/change-set completion correlation, unchanged template, expected parameters and actual function/runtime configuration.

Generated-endpoint checks passed: public health returned 200/`ok`, private accounts without a token returned 401, and public frontend configuration matched the generated API origin. No authenticated user was synthesized, no password/session bypass was used, and no business job was invoked. Real-user login and affected page/file/secret acceptance remain pending.

## Final state and recovery boundary

- PROD business runtime is enabled against the original RDB and remapped retained files. All five PROD schedules remain disabled.
- Old five business functions remain at zero concurrency; old five schedules remain disabled and old signed-file access remains denied. Do not blindly restore old writers/file routes after the reference migration.
- New TEST's five schedules remain enabled with full configuration hashes equal to their accepted baseline. New TEST data/runtime were not changed.
- Owner lock absence was read back. A final original-RDB export still matched the accepted post-reference snapshot after runtime probes.
- DNS, aliases and custom-domain bindings were not changed. Confirmed future web targets are PROD `fund.kidrawer.com` and new TEST `test-fund.kidrawer.com`; verification used generated endpoints.

Private backup, original settings, SQL, version mappings, intents, transaction acknowledgement and cloud receipts are under ignored `.local/fl-rebuild/prod-activation-20261207/`. Key receipts are `final-capture-accepted.json`, `reference-update-accepted.json`, `runtime-accepted.json`, `unauthenticated-runtime-checks.json`, `completed.json` and `final-accepted.json`. No application secret value, verifier or session token is persisted in those receipts. The private RDB backup contains protected ledger data.

Preserve the latest original RDB and both file stores. Any later recovery needs current compatibility checks; no stale restore, automatic inverse reference map or old-writer reenable is authorized by this acceptance. Real-user acceptance, PROD scheduled activation and domain/traffic handover remain separate pending steps. No full scheduled/traffic handover or authenticated visual acceptance is claimed.
