# Documentation Cleanup: TEST Delivery

**Date:** 2026-12-13 (Pacific/Auckland).
**Tracking:** [Issue #154](https://github.com/bluewuxi/family-ledger/issues/154).
**Status:** TEST automatic publication and its online checks passed for `093032f`.

## Scope and authorization

The user authorized committing and publishing this documentation cleanup to TEST and explicitly authorized its delivery issue. Task commit `093032fafc7955f36addee59bb99764b7dd1e100` was fast-forwarded into `test` and the exact remote ref was confirmed. No main promotion, PROD publication, migration, repair or independent infrastructure change was authorized or performed.

The change removes obsolete plugin configuration and execution instructions, consolidates current native-skill guidance, retains dated plugin evidence, repairs documentation references and reconciles README and maintained deployment/feature status. The historical client-path allowlist remains unchanged in behavior; its explanatory comment and review fingerprint were updated. Application behavior and CI release gates are unchanged.

## Validation and review

Root lint, typecheck and build passed on the final local state. Reviewed documentation, CI-policy and coding-environment fixtures passed. Author semantic review and `git diff --check` passed. An offline scan of 142 Markdown files found no broken relative links/anchors or documents without an incoming Markdown link. No independent review is claimed for these documentation, inventory and comment changes.

## Automatic publication

[CI #98](https://github.com/bluewuxi/family-ledger/actions/runs/49057801973) completed successfully for the exact task commit. The full build, publisher validation and automatic TEST publication jobs passed. The publication step finished at 02:52 UTC. The PROD job was skipped by branch rules.

The successful publisher requires accepted release evidence after its source/approval and live-target gates, backend processing, static publication, completed CloudFront invalidation, exact served-file verification, API health and unauthenticated private-route rejection. This record relies on that completed workflow, not a separate manual deployment or independent AWS state readback.

This receipt and its documentation-map link are a later documentation-only follow-up. They do not change the application release accepted above; any hosted validation/publication skip for that follow-up is separate from the successful publication of `093032f`.

## Acceptance boundaries

UI acceptance is not applicable: no UI code, copy, layout, interaction or display behavior changed. This task performs no new authenticated browser or historical financial-data acceptance. G1/G2 source inclusion in later releases does not itself prove the original online SQL application; backup-format implementation is separate from acceptance of a particular scheduled cloud backup.
