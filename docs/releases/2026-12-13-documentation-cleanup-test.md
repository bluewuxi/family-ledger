# Documentation Cleanup: TEST and PROD Delivery

**Date:** 2026-12-13 (Pacific/Auckland).
**Tracking:** [Issue #154](https://github.com/bluewuxi/family-ledger/issues/154).
**Status:** TEST publication passed for `093032f`; the separately authorized PROD publication passed for `7a78049`.

## Scope and authorization

The user authorized committing and publishing this documentation cleanup to TEST and explicitly authorized its delivery issue. Task commit `093032fafc7955f36addee59bb99764b7dd1e100` was fast-forwarded into `test` and the exact remote ref was confirmed. That TEST scope excluded main promotion and PROD publication; the user subsequently authorized the PROD release below. Neither scope included migration, repair or independent infrastructure changes.

The change removes obsolete plugin configuration and execution instructions, consolidates current native-skill guidance, retains dated plugin evidence, repairs documentation references and reconciles README and maintained deployment/feature status. The historical client-path allowlist remains unchanged in behavior; its explanatory comment and review fingerprint were updated. Application behavior and CI release gates are unchanged.

## Validation and review

Root lint, typecheck and build passed on the final local state. Reviewed documentation, CI-policy and coding-environment fixtures passed. Author semantic review and `git diff --check` passed. An offline scan of 142 Markdown files found no broken relative links/anchors or documents without an incoming Markdown link. No independent review is claimed for these documentation, inventory and comment changes.

## Automatic publication

[CI #98](https://github.com/bluewuxi/family-ledger/actions/runs/49057801973) completed successfully for the exact task commit. The full build, publisher validation and automatic TEST publication jobs passed. The publication step finished at 02:52 UTC. The PROD job was skipped by branch rules.

The successful publisher requires accepted release evidence after its source/approval and live-target gates, backend processing, static publication, completed CloudFront invalidation, exact served-file verification, API health and unauthenticated private-route rejection. This record relies on that completed workflow, not a separate manual deployment or independent AWS state readback.

This receipt and its documentation-map link are a later documentation-only follow-up. They do not change the application release accepted above; any hosted validation/publication skip for that follow-up is separate from the successful publication of `093032f`.

## PROD promotion

The user separately authorized publication to PROD after TEST acceptance. The remote TEST ref was `8bd4e195995c179b20756ded54c64c5931ae4062`; remote main was `79e01dc8075dfbc05a8dde95e9ece8b6bf0f3bbf`. The scoped comparison contained only this cleanup and its TEST receipt, with no application, workflow, infrastructure or SQL changes. A history-preserving merge created `7a780499577101e8f58d9e87ef5cac7213fda8e4`; its complete tree matched accepted TEST exactly before the authorized main push.

[CI #100](https://github.com/bluewuxi/family-ledger/actions/runs/49086444541) completed successfully for that exact main commit. The full build, PROD publisher validation and automatic PROD publication jobs passed; the TEST job was skipped by branch rules. The successful shared publisher requires accepted evidence after its target/approval gates, backend processing, static publication, invalidation, exact served-file checks, API health and unauthenticated private-route rejection. This is completed workflow evidence, not a separate manual AWS state readback. No manual publisher, automation activation, approval registration or recovery operation was used.

The PROD acceptance update to this receipt follows the same TEST-first path before main promotion. It is documentation only and does not replace the application release accepted by CI #100.

## Acceptance boundaries

UI acceptance is not applicable: no UI code, copy, layout, interaction or display behavior changed. This task performs no new authenticated browser or historical financial-data acceptance. G1/G2 source inclusion in later releases does not itself prove the original online SQL application; backup-format implementation is separate from acceptance of a particular scheduled cloud backup.
