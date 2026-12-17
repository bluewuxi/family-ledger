# PROD Preparation Baseline Main Integration

**Date:** 2026-12-07 (Pacific/Auckland).
**Status:** Local source integration is complete. Exact pushed-commit and hosted CI acceptance are maintained in [issue #149](https://github.com/bluewuxi/family-ledger/issues/149); this pre-push receipt does not itself establish remote/CI success. AWS provisioning, deployment and runtime acceptance are excluded.
**Contracts:** [Design](../specs/2026-12-04-aws-project-environment-isolation-design.md#roadmap-and-branch-lifecycle), [R8a plan](../plans/2026-12-04-aws-project-environment-isolation.md#r8a-independent-prod-creation-entry-and-resource-preparation), [delivery scope](../operations/project-workflow-procedures.md#delivery-scope-and-workflow), and [operator boundary](../operations/fl-test-rebuild.md#independent-prod-creation-preparation).

## Source reconciliation and integration

| Reference | Frozen source / result |
| --- | --- |
| Previous remote/local main | `acff11d917c627be46b3b2e56c30dc97471e9469` |
| Legacy test, unchanged locally/remotely at preflight | `8fa7bee3d7043af987f5e415c58e9c428ba7d100` |
| Previously accepted rebuilt candidate | `8db3080271c6986e94849f5d8b20f1b67a56e3ad` |
| Validated PROD-entry commit | `d7479464ef8af0139f81e20b7d9c15c90e79c7c4`, `Refs #149` |
| Integrated implementation tree | `b6d8a6b96b030e1908d39991f636d3c5ec4425eb` |

Immediately before integration, direct remote-ref inspection matched the frozen main/test refs; no remote feature ref existed. Legacy test is an ancestor of the rebuilt candidate, and main is an ancestor of legacy test. The six legacy commits and their post-fork reconciliation retain the [R5 review evidence](2026-12-07-r5-version-reconciliation.md); there were no new upstream commits to port.

The 26-file validated change set was committed on the existing feature branch, then main was advanced with `git merge --ff-only test`, followed by `git merge --ff-only codex/fl-test-rebuild`. No history was rewritten, branch created/deleted, or TEST ref reused. The resulting main tree exactly matched the committed feature tree. This receipt and current-status links are subsequent documentation-only changes; they do not alter the validated executable source.

The separate legacy TEST checkout retains its modified documentation index and untracked recovery-rehearsal plan. Neither file was staged, copied, cleaned or discarded. Feature history remains available locally. Only main is authorized for push; pushing the feature or test route could enter a different publishing policy and is excluded.

## Verification and delivery boundary

The accepted executable source passed root lint/typecheck/build, 24 core/affected/CI/tooling/documentation checks, final rebuild/document regression checks, independent whole-scope review and the implementer's RED/GREEN fixes for both reported material findings. Changed delivery-template static validation has zero unexpected matches and only the exact recorded W3037 catalog exception. See the [offline evidence](../plans/2026-12-04-aws-project-environment-isolation.md#offline-prod-entry-implementation-evidence) for failures, review limits and sandbox handling. Fresh CI-policy/document checks passed before the implementation commit; tree equality establishes unchanged executable source after fast-forward integration.

The final pushed main commit must receive full hosted build validation, including the actual integrated source. Its `deploy-fl-test` job must be skipped by the main-ref condition, and no AWS credentials or manual publication may be used to substitute for a failed check. The CI result, exact commit and run URL belong to issue #149; do not infer them from this local receipt. No additional repository commit is needed solely to copy that external result back into this receipt.

No AWS read/write, IAM/GitHub deployment activation, migration, data copy, PROD creation/deployment, DNS operation or TEST schedule/publisher change accompanies this integration. New TEST's five schedules retain their existing operational state. Last recorded evidence remains first backup passed and four other first runs pending; no new task observation is claimed. R6 ref/publisher takeover, full TEST release-baseline registration, R8a live provisioning/repair and R8b data/traffic handover remain separate gates. Product visual acceptance is not applicable to this operator-tooling integration.
