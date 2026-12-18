# Mobile UI workflow field evaluation

**17 December 2026 · Phase 6.5 · Observation 1**

[Workflow issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Product issue #159](https://github.com/bluewuxi/family-ledger/issues/159) · [Phase roadmap](../roadmaps/ai-native-workflow-optimization.md)

The clearest avoidable costs were starting verification before its build input existed and declaring login ready after checking only the web page and API preflight. The most useful extra work was independent review of private reads and measuring layout during the resize. Both exposed defects that a successful build and a settled screenshot could miss.

## Evidence and counting

The [product commit](https://github.com/bluewuxi/family-ledger/commit/288f04b83853043e847ca9e61cd713c414b14eee) contains both samples. The [plan and results at that revision](https://github.com/bluewuxi/family-ledger/blob/288f04b83853043e847ca9e61cd713c414b14eee/docs/plans/2026-12-17-mobile-ui-refinement.md#results) record local work. The conversation establishes the sequence within the commit. The [hosted run](https://github.com/bluewuxi/family-ledger/actions/runs/50013527108) establishes the later TEST outcome. The plan predates publication.

| Measure | A · Planned refinement | B · Follow-up repair |
| --- | --- | --- |
| Question | What did a multi-page UI change cost across design, implementation and acceptance? | What work remained for one CSS correction with the workspace and login already available? |
| Boundary | From the UI assessment through discovery of transient overflow | From the request to fix that overflow through the targeted retest |
| Product scope | Trends, distributions, maintenance reads and filters, dashboard hierarchy and shared styling | One mobile declaration and an explanatory comment in the shared shell |
| Context available | Approved plan, separate checkout from TEST, then recovery during implementation | Same checkout, fixtures, authenticated preview and known failing pages |
| Verification observed | 75 local checks passed in the broad batch and 45 in the later targeted batch | Lint, typecheck, build, three registered checks and two browser retests |
| Delivery | One shared commit and one TEST publication across A and B | No separate release or new branch decision |

The combined diff from `ce7b149` to `288f04b` spans 26 files, 721 insertions and 273 deletions. B measures marginal effort inside A. It inherited setup savings and a shared stylesheet with verification dependencies. Treat this as **one product case with two samples**. Neither a fresh start for B nor a matched run under the earlier workflow was observed.

## Sample A · Planned refinement

### Recovery and repeated reading

The original checkout held delivery records for earlier work. The user chose to commit and push those records separately, then use an independent checkout based on TEST. That separation protected both histories. After context compaction the continuation retained the task branch, base, untracked plan and delivery limits. A later tool-session reset lost helper bindings. Worktree inventory, Git status and service checks recovered the execution context without recreating the checkout.

The task revisited the workflow entry, scoped instructions and authenticated acceptance procedure. Rechecking the branch and local changes after interruption was useful. The second browser initialization also returned extensive tool documentation for a narrow retest. That output came from the client. Shortening repository instructions would not eliminate it. The available record cannot reliably separate every necessary read from redundant text. No independent new-session handoff was tested.

### Decisions, interruptions and environment

| Observation | Interpretation |
| --- | --- |
| The user selected the branch base and workspace, confirmed the plan, requested implementation and later authorized TEST delivery. | These decisions changed the authorized scope. No repeated request to approve the same TEST push was evident. |
| The user agreed to authenticated acceptance, received a login link and was prompted again for readiness. The initial login failed. | Agreement and page readiness are different facts. The extra reminder concerned the same pending readiness. Changing the endpoint required a new login. |
| The separate checkout lay outside the default writable root. File edits and verification repeatedly needed host approval handling. One automatic review failed due to quota. | Tool requests do not establish how many prompts the user saw. Keep the quota interruption separate from project authorization. |
| The local page and preflight succeeded, and even the health endpoint responded. The legacy local configuration lacked the identity and binding metadata required by the authentication runtime. | The user encountered a 503. A temporary loopback preview routed reads and login to the verified TEST API. The user logged in and confirmed the target page. No authentication bypass was used. |

### Verification and review

The changed-path plan selected 75 runnable checks and two blocked database checks, `verify:price-acquisition-db` and `verify:investment-groups-db`. Neither database procedure ran. The first broad attempt stopped after six passes when the deployment fixture could not find the web build output. The other 68 checks had not run. After the build, all 75 passed. Later edits prompted the 45-check batch. These counts describe overlapping invocations. They cannot be summed as distinct coverage or classified wholesale as waste.

The final registry diff added one fingerprint and changed five. It hides intermediate updates, including the later CSS change in B. Shared inputs widened the recommendation set. The record does not establish which checks could safely be omitted or how much time fingerprint assessment consumed.

The selected-account fixture revealed an initial request for a hidden category before session initialization. Independent review identified a failed-filter mismatch, stale detail responses and gesture cancellation issues. The fixes gated initial reads on scope, advanced applied filters after successful reads and restored the previous point on cancellation. Touch emulation also exposed a browser-cancelled horizontal drag. These findings support retaining scoped checks and independent review for comparable interaction and private-read changes.

## Sample B · Transient narrow-screen overflow

The settled pages fitted the screen. During the first mobile layout, a 260 ms desktop margin transition still reserved up to 248 px for the sidebar. Applying `transition: none` to the main content at 820 px and below released that space immediately. Desktop collapse behavior and table-local scrolling remained available.

| Peak document overflow after switching from 1440 px to 320 px in isolated Chrome | Before | After |
| --- | ---: | ---: |
| Holdings with currency allocation expanded | 234 px | 0 px |
| Asset snapshots | 77 px | 0 px |

After the fix, frame sampling also found zero overflow at 393, 430, 768, 820 and 821 px. In the authenticated Chinese dark preview, both pages had 20 rows. Immediate and follow-up measurements showed zero document overflow from 1440×1000 to 320×740, 393×852, 430×932 and 768×1024. Those authenticated observations were discrete samples. Only the isolated test sampled animation frames.

The product edit was small. The surrounding work included reproducing the failure, checking shared CSS effects, updating the stylesheet fingerprint and plan evidence, reconnecting the browser, running the three root commands and checking chart presentation, distribution behavior and documentation. All passed. No new login or separate independent review was needed for B. The frame comparison directly tested the defect. The broader checks covered integration risk. Their marginal benefit and elapsed cost cannot be inferred from the size of the patch.

## Shared outcome and comparison

Both samples reached TEST in `288f04b`. The hosted build, isolated validation and publisher passed. The live stylesheet and API health were checked. PROD was skipped. The authenticated preview covered four pages at five sizes across Chinese and English and both themes before the targeted repair. Physical touch and rotation, browser zoom and exhaustive focus checks remained open. Publication alone does not establish those outcomes.

Against the [Phase 6.0 measures](2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison), recovery preserved key decisions in this conversation, but a fresh reader's lookup time is unknown. The earlier 79 recommendations came from a historical replay on a different cross-layer change. Comparing them with this task's 77 recommendations cannot establish a speedup. The earlier issue-creation interruption and this quota failure also had different causes. No paired catalog-versus-search trial was performed. Exact reread counts, billed tokens, active work time and user wait time remain unknown.

## Candidates for the next comparison

1. **Check sequencing first.** Compare a build-first run with the observed premature attempt. Count failed prerequisites and repeated checks on unchanged inputs separately from reruns after edits. The existing [validation guidance](../project-workflow.md#validation) already supports focused rechecks.
2. **Test preview readiness earlier.** Compare the documented local startup path with the current authentication prerequisites before sending a login link. Count failed handoffs separately from actual permission decisions. Keep credentials and login with the user.
3. **Observe a genuinely independent small change.** For a similar layout task started in a fresh session, compare the first useful action, sections revisited, settled decisions asked again, host interruptions and validation batches with B. Record which check found the defect and which checks only confirmed surrounding behavior.

One or two further independent product cases would support a better comparison. This retrospective changes no workflow rules, approval boundaries or verification gates.
