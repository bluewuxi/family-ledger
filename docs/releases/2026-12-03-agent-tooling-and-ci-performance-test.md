# Agent tooling and CI performance TEST delivery

**Date:** 2026-12-03 (Pacific/Auckland).
**Status:** Source full CI and automatic TEST publication/live verification passed.
**Issue:** [#146](https://github.com/bluewuxi/family-ledger/issues/146).
**Plan:** [Implementation and measurements](../plans/2026-12-03-agent-tooling-and-ci-performance.md).

## Scope and local acceptance

Batch audited local checks, retain standalone tooling compilation, introduce bounded input snapshots and opt-in version-2 handoff evidence, and conservatively select a narrative-only CI lane. The fixed 15-check core, full workspace review, effect audits and independent TEST publication gates remain intact. No product UI, schema, ledger data, deployment policy or AWS infrastructure change is included.

Root lint/typecheck/build, the 21-check focused/core selection, independent review follow-up, documentation/diff checks and five comparable baseline/final measurement repetitions passed locally. Measurements cover Windows/Node v24.14.0/pnpm 9.15.4 with existing dependencies; no hosted speedup or native client/model acceptance is inferred.

## Delivery preflight

The existing test checkout and remote both started at 6c1970cb220f5afb3088d750f799ff1f7e47380d. Read-only repository checks confirmed TEST_AUTO_DEPLOY_ENABLED=true, no test branch protection/required-status-check configuration, and no required-status-check rules applying to test. The preceding CI run 47017515333 completed its build and deploy-test / deploy jobs successfully, confirming the existing job identities. No repository settings were changed.

The user's push/deploy request authorized issue/Refs commits and configured automatic TEST delivery. No manual workflow/deployment, migrations, shared-data repair, independent infrastructure/configuration mutation, automation enablement or gate bypass occurred.

## Verified source delivery

- Source commit: [9ff2c3d4c639b9c0889a17c478ca12ef66c55ad0](https://github.com/bluewuxi/family-ledger/commit/9ff2c3d4c639b9c0889a17c478ca12ef66c55ad0), with Refs #146.
- Workflow: [CI #72](https://github.com/bluewuxi/family-ledger/actions/runs/47031919164), completed successfully.
- [build job](https://github.com/bluewuxi/family-ledger/actions/runs/47031919164/job/143998602231): Ubuntu 24.04 / Node 22; actual outer selection mode=full. Lint/typecheck/build, documentation-checker fixtures and all 20 selected runner IDs passed: the unchanged 15 core checks plus CI-policy, tooling-fixtures, input-evidence, docs and coding-environment. No code stages were omitted.
- [Automatic deploy-test / deploy job](https://github.com/bluewuxi/family-ledger/actions/runs/47031919164/job/143999449167): publication and live verification passed for that exact source commit. The manual-validation job was skipped as expected for a push.
- Baseline gates passed. Backend artifacts were unchanged; the pipeline continued with web publication and live checks. Its verified-release message was emitted at 2026-12-03T04:04:27.598Z.
- Verified artifact SHA-256: ab1353b748b8c63d841b6e9a550880d47741ef2fa6328fa82b1b6924b5f54349.

The successful publication procedure checks API health, unauthenticated rejection, exact public runtime configuration, HTML and referenced JS/CSS entry assets after CloudFront invalidation. The verified release state advances only after these checks. No application source was changed, and no financial-data write was authorized or performed by this task.

## Documentation evidence follow-up

This delivery record and the final plan-status update are narrative-only changes. Their exact follow-up commit/run, actual documentation CI mode and independent documentation-only deployment skip are recorded in [issue #146](https://github.com/bluewuxi/family-ledger/issues/146) before closure. A reduced build does not imply code checks ran again; an explicit deployment documentation-only message is required to establish the skip.

## Acceptance limits

Implementation: complete. Deployment: passed for the identified source commit. Hosted acceptance establishes the new full validation path on Ubuntu; follow-up narrative-path evidence belongs in the issue. Native client/model acceptance: not performed. Product visual acceptance: not applicable, because no product UI changed. Current TEST ledger data retains production-level care.
