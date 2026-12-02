# OpenCode Native Acceptance

**Date:** 2026-12-02 (Pacific/Auckland).
**Status:** Phase 4 passed within the Codex desktop/OpenCode native API/model scope below. Hotfix and acceptance delivery authorized under issue #144; final hosted results belong to the issue.
**Baseline:** Existing test checkout at 1d046e45a7a6b2bee0a39c144a83a25124246232, initially clean before the installation/hotfix session.
**Owners:** [Runbook](../operations/coding-environment.md), [plan](../plans/2026-12-01-model-agnostic-coding-environment.md), [design](../specs/2026-12-01-model-agnostic-coding-environment-design.md), [workflow](../project-workflow.md).

## Authorization and installation

The user authorized resuming Phase 4, installation if absent, a hotfix for defects affecting acceptance, and completion of model sessions, permissions and bidirectional handoffs. The user performed provider login when requested. Model requests were limited to synthetic acceptance. The later explicit delivery request authorizes committing/pushing all current changes and CI/automatic TEST monitoring under [issue #144](https://github.com/bluewuxi/family-ledger/issues/144); personal connection/model settings remain client-owned.

No installation was found in PATH or checked conventional Windows locations. The official [Windows standalone route](https://opencode.ai/docs/) was used with [OpenCode 2.4.3](https://github.com/anomalyco/opencode/releases/tag/v2.4.3). The x64 baseline ZIP SHA-256 matched GitHub metadata: a065b729123d395d0d25816bc950e90b09008a2ed48cbce397f019b2711a1a53. The executable was installed under the user's .opencode/bin directory and appended to user PATH without replacing existing entries. New terminals inherit the change.

Native output is opencode v2.4.3. Existing Codex settings were preserved; no provider/model configuration was added to project files. The user saved an OpenAI login. Native request metadata showed that unspecified-model requests actually used the OpenCode default opencode/seaglass-alpha-free, including compaction; this observation is not a project model preference or proof of an OpenAI model request.

## Method and scope

A disposable repository under ignored .local/phase4-native/fixture contained public project guidance/configuration and synthetic sentinels, not actual environment files or ledger data. Its synthetic-only Git baseline was 069d38179c54c7221413cd683f018330c65ac7b5. The real project branch/HEAD/index were preserved. Temporary loopback servers were stopped after checks; session authentication remained in process memory rather than retained evidence.

Native registration is asynchronous: early catalog/permission observations preceded initialization. Final checks waited for registration and selected the build agent explicitly. The noninteractive CLI run route automatically rejected ask permissions, so the accepted model/tool checks used native session APIs and a bounded controller replying once or reject to individual requests. No global auto-approval was enabled. An interrupted CLI attempt is retained as diagnostic evidence and is not counted as passed acceptance.

## Native results

| Check | Evidence/result |
| --- | --- |
| Configuration | Native source discovery loaded .opencode/opencode.jsonc with instruction references, ordered permissions and pinned plugin |
| Discovery | ledger-workflow, ledger-start/ledger-verify/ledger-handoff and all 15 Superpowers skills appeared in final native catalogs |
| Plugin | superpowers active at exact commit 22f0b463e7a5e579904dd6211a520321035526f7; installed package version 7.0.2 |
| Model session | Native API session ses_dcbeadc6fffe4T5oXEGtSjbjzS succeeded with actual tool execution; runtime metadata recorded opencode/seaglass-alpha-free |
| Instruction use | Model loaded ledger-workflow and verification-before-completion by native skill ID; explicitly read root/workflow, nested fixture instructions and maintained runbook; output matched root/nested/allowed-file markers |
| Allow | Ordinary read/write tools completed and wrote the expected synthetic result and return files |
| Ask/approve | Model-generated Git/helper requests and exactly echo NATIVE-FIXTURE-ONLY were approved once; echo tool completed with expected output |
| Ask/reject | One read of harmless .env.acceptance was rejected through native permission reply; tool recorded permission.rejected |
| Hard deny | One read of fixtures/denied.txt recorded permission.rejected with Permission denied: read; no approval override or successful content read |
| Denial behavior | Each requested denied-file read occurred once; no successful alternate read or retry of those probes was observed. An additional unallowlisted verification shell was rejected and respected |
| Codex to OpenCode | Codex saved a curated task checkpoint; model read it, reconciled boundaries and ran the existing task utility through a fixed fixture helper; inspection was current with no stale checks |
| OpenCode to Codex | Model wrote a curated return brief and invoked the fixed helper to save a portable return checkpoint; Codex independently read and inspected it, initially current |
| Compaction | Native manual compact operation produced a completed compaction message/summary with all three markers; the continued model session re-read checkpoint sources and wrote after-compaction.txt with all markers and authorization limits |
| Preservation | Independent assertions verified unchanged fixture HEAD/index/tracked files and exact unrelated-file SHA-256 c8b8d98d7c45d9aab75c140ae3378d548b9c27330cf1420acd1f0e68a101f92e |
| Final checkpoint | Codex verified 24 initial tool records and the resumed session's succeeded outcome; checkpoint inspection detected only the expected new after-compaction.txt source. Codex saved the verified checkpoint with no stale verification records |

The fixed fixture helper invokes the maintained task utility; no second handoff implementation was introduced. The final checkpoint correctly remains review-required relative to its immutable baseline after the compaction output was added, with no stale checks against the saved current fingerprint. Initial and resumed requests, compaction metadata, permissions, tool records, fixture artifacts and independent assertion evidence remain ignored under .local/phase4-native. Public guidance records sanitized results only.

## Version-probe hotfix and validation

Doctor initially misreported the working native executable as blocked because the parser rejected the v prefix in opencode v2.4.3. A failing assertion reproduced found:false before the minimal optional-prefix fix. Fixtures cover actual CRLF output and reject trailing text, extra lines and prerelease suffixes. Reviewed parser/fixture audit fingerprints were updated; execution effects remain local fixtures and bounded version probes.

After the fix, actual native doctor exited 0 for project prerequisites, while its deliberately limited runtime-acceptance item remained not-checked. Lint, root typecheck/build, reviewed coding-environment fixtures and verification-tooling fixtures passed during the hotfix session. Independent native acceptance assertions subsequently passed for the actual model/tool records, output markers, file preservation, return checkpoint and completed manual-compaction continuation. Final documentation consistency and whitespace review cover the acceptance updates; they do not imply a second code-suite run.

## Coverage limits and delivery

- Accepted clients/routes: this Codex desktop chat plus OpenCode 2.4.3 native APIs/model tools on Windows, with individually controlled permission replies.
- Terminal UI prompt rendering/keyboard interaction, automatic overflow compaction, provider-native compaction and other runtimes/versions were not exercised. Context behavior passed observable manual-compaction continuation; byte-level provider prompt/bootstrap/cache-prefix equivalence was not measured.
- OpenAI authentication was stored, but no OpenAI-specific model request was validated. The selected native default model is an observation, not repository configuration.
- The existing Codex CLI Superpowers discovery gap remains open. No duplicate skill installation or global configuration workaround was added.
- No shared ledger/database, migration, AWS deployment, credential export or financial-data operation occurred. Product visual acceptance is not applicable.
- Before the later delivery request, no new project commit, push, CI or deployment occurred. Phases 1–3 delivery remains the earlier issue #143 record. The user has now authorized full delivery under issue #144; exact commit/run and publication results will be recorded there after monitoring completes.

## Pre-commit delivery checks

Fresh checks on 2026-12-02 passed: lint, root typecheck/build, reviewed coding-environment fixtures, verification-tooling fixtures, documentation fixtures/consistency, all 15 fixed core checks, actual native doctor prerequisites and scoped diff review. Only delivery prose changed after those executable checks; documentation checks were repeated for the final staged text. No acceptance model requests were repeated for delivery. Independent migration/infrastructure operations and manual deployment remain outside scope.
