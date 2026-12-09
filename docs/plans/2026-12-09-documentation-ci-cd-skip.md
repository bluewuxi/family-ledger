# Documentation-only CI/CD skip

**Status:** Implemented and validated locally; independent review completed without material findings. No commit, push or deployment authorized.
**Baseline:** `origin/test` at `3baf5718a9c2efad308c055bf752adf7cd0b5807`; clean checkout, task branch `codex/docs-skip-ci-cd`.
**Contract:** [TEST release contract](../test-auto-deployment.md#release-contract).

## Design and scope

The user requested skipping CI/CD for pure documentation and avoiding deployment for non-code/non-infrastructure files such as instructions and skills. Keep the required `build` job and classify before dependency installation, reusing existing complete Git event discovery through Node's native TypeScript support. Root `README.md` and Markdown under `docs/` qualify for the narrow CI skip; instruction/skill files and coding-client configuration retain full CI. A separate deployment allowlist covers Markdown anywhere and known coding-client configuration. Code, executable helpers, CloudFormation/runtime/build inputs, private/unsafe or uncertain inputs and mixed changes retain normal release handling. Preserve complete push/PR range handling, branch targets, permissions, manual full-validation behavior and release gates. Gate both the CI publisher call and the reusable publisher's own deployment route. Local documentation checks remain mandatory.

This changes CI enforcement (L2). The user authorized one independent whole-scope review; it completed without material findings, separately from author review. Its two minor plan-wording findings were corrected by author readback. There are no live infrastructure, database, application or UI changes.

## Verification and delivery

- Verify allowlist, mixed/unknown/empty ranges, renames, PR merge effects, manual dispatch and the actual dependency-free Node entry point with synthetic temporary Git repositories.
- Review affected script/import effects before updating only their effect-review fingerprints. Run CI-policy, tooling, docs/input-evidence and core fixtures through the maintained runner, after lint/typecheck/build.
- Review working/index/new-file scope and documentation links; run `git diff --check`. Record actual results here. Hosted execution and publication remain unverified until separately authorized delivery.

## Local results

- Root lint, typecheck and build passed. Focused ESLint and verification TypeScript checks also passed after the final summary-output changes.
- The initial batch passed all 15 core checks plus CI-policy, tooling-fixtures, input-evidence, docs and coding-environment. Their unchanged application coverage remains valid.
- After finalizing the separate deployment policy, all eight affected checks passed: CI-policy, tooling-fixtures, input-evidence, docs, coding-environment, fl-targets, fl-resources and fl-delivery. Native no-install fixtures cover narrative skips, instruction-only full CI/deployment skips, malformed events and manual full validation; allowlist fixtures retain code/CloudFormation/mixed-change handling.
- Documentation-checker fixtures, semantic/link/diff review and independent review passed. Effect-review fingerprints were reconciled only for the six reviewed changed dependencies; no new credential, cloud or shared-database access was introduced.
- Implementation is local only. Hosted Ubuntu/Node 22 execution and deployment remain unverified; visual acceptance is not applicable.
