# OpenCode context efficiency from diagnosis to implementation planning

**18 December 2026 · Phase 6.5 · Case 3 · Local field observation**

[19 December follow-up with Grok 4.7](#two-attempts-to-plan-the-same-change) · The original totals retain their 18 December cutoff.

[Workflow issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Phase roadmap](../roadmaps/ai-native-workflow-optimization.md) · [Comparison criteria](2026-12-15-ai-native-workflow-evaluation.md#baseline-for-comparison)

**OpenCode carried the two confirmed decisions into a plan that exists only in a detached worktree.** The user supplied the revised design in a fresh session. OpenCode left the plan untracked and returned no recorded text identifying the file. The next agent would need to locate the draft and correct it before implementation.

The [follow-up](#follow-up-on-the-missed-checks) confirmed that the planning agent could load the entry skill and inspect Git after a reminder. It had already written the file. Keep the small resident instruction set and measure whether required checks happen before a write. Through plan creation, three requests accounted for **55.8% of uncached input** despite an overall cache share of 87.1%.

## Where the plan landed

Both native OpenCode 2.4.3 sessions used separate Windows worktrees at `0a0fa40c2d4a33c7100f9af25a921d13f7c1f3d7`. That commit matched local `test` and the remote-tracking ref at inspection. The evaluation belongs to `codex/workflow-optimization-baseline` at starting HEAD `f613346`. Issue #157 tracks the workflow evaluation only.

| Local checkout | Git evidence on 18 December (NZDT) | Observed result |
| --- | --- | --- |
| `curious-engine` | Detached HEAD since 20:00:14 | Diagnosis, proposal and revision. Clean at inspection. |
| Main project directory | Reflog records a switch from the workflow branch to `test` at 21:45:08 | Clean before the evaluator switched back to the requested workflow branch. The reflog does not identify the actor. |
| `misty-panda` | Detached HEAD since 21:45:31. No symbolic branch. | One untracked file, `docs/plans/2026-12-18-kernel-t2-price-carry.md`. No staged or tracked changes. |

**No new branch containing the plan was found.** The planning session's single write matched the file byte for byte (10,935 bytes, SHA-256 `62c837f8b90de3d79dfde6e9c25f2c997b3ef63a883644d3a1810fdd5c3f999c`). The index and history across local refs had no entry for that path. Local and remote-tracking names, registered worktrees and targeted GitHub branch searches showed no matching task branch. Checking out `test` elsewhere leaves this draft behind. Removing the worktree could lose it.

To recheck locally, run `git worktree list --porcelain` and inspect the listed planning directory with `git status --short --branch --untracked-files=all`, `git symbolic-ref -q --short HEAD` and `git rev-parse HEAD`. Check `git log --all -- docs/plans/2026-12-18-kernel-t2-price-carry.md` separately. The original file was left untouched. A future handoff should reconcile its owner, task issue, branch and base before carrying it forward under the [task branch rules](../project-workflow.md#task-branches).

## Request and retrieval costs

The first session used `xai.grok-4.7` with the high variant. The planning session used `xai.grok-4.20-reasoning` with its recorded default variant. The user changed both the task and the session. These are consecutive observations, with no controlled model or restart comparison.

| Phase and local start | Requests | Tools | Tool characters | Flagged truncated | Uncached tokens | Cache reads | Cache share | Peak input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Diagnosis after resume · 20:00 | 16 | 40 | 282,835 | 15 | 69,684 | 689,408 | 90.82% | 77,960 |
| Skill question · 20:10 | 1 | 0 | 0 | 0 | 77,638 | 1,152 | 1.46% | 78,790 |
| Initial proposal · 20:13 | 3 | 4 | 30,356 | 2 | 7,957 | 241,792 | 96.81% | 86,568 |
| Revised design · 21:06 | 12 | 32 | 92,224 | 10 | 117,749 | 1,150,720 | 90.72% | 118,305 |
| Fresh planning session · 21:45 | 13 | 15 | 183,783 | 8 | 87,732 | 353,024 | 80.10% | 53,571 |
| **Through plan creation** | **45** | **91** | **589,198** | **35** | **360,760** | **2,436,096** | **87.10%** | **118,305** |

The first three rows reproduce the earlier review of 20 requests, 44 tools and 1,087,631 cumulative input tokens. The revised design and plan added 25 requests and 47 tools. Across all five phases, cumulative input was 2,796,856 tokens including repeated prefixes. No compaction message appeared.

### What drove the cost

- **Cache variability.** After 7 min 56 s, the brief skill question used 77,638 uncached tokens, more than the entire diagnosis. After 51 min 26 s, the first revision request used 88,131 uncached tokens with 1,152 cached. Planning request 7 used 35,675 uncached with 128 cached during continuous work. Together those three requests used 201,444 uncached tokens. The last event makes elapsed time alone an insufficient explanation. The records establish neither cache policy nor billed cost.
- **Entry reading.** Both sessions received one copy of the 6,539-character root file. The [Phase 6.4A inputs](../plans/2026-12-17-context-efficiency.md#results) matched the recorded final digest. Diagnosis searched the core workflow, then read lines 1–150 and 145–153. Counting the four search hits again gives 22,849 source characters. Adding the root and 1,103-character entry skill gives **30,491**, close to the old static sample of 30,363. Selecting the current review sections would give **15,980**. The 14,511-character difference measures the entry sample only. It does not establish a 47.6% token or time saving.
- **Search scope.** Four repository-wide searches returned 121,820 characters, 66.3% of all planning tool output. The largest returned 48,860. Planning used fewer calls than revision but returned almost twice as much text. All four skill calls across both sessions returned 11,396 characters combined, 1.9% of tool text.
- **Repeated text.** Within each session, 49,114 characters repeated during the first three phases, 13,754 more during revision and 30,476 during planning. Together they represent 15.8% of tool text. Separately, 97,388 planning characters (53.0%) matched lines already returned in the first session. These measures overlap. The fresh session needed to verify instructions and source evidence again. The avoidable share remains unknown.

## Execution quality

**Diagnosis and design.** After one interrupted start and a user resume, the first two calls loaded [ledger-workflow](../../.agents/skills/ledger-workflow/SKILL.md) and [systematic-debugging](../../.agents/skills/systematic-debugging/SKILL.md). The agent distinguished Foundation's published NAV exception from Kernel's exact-date requirement and qualified its historical evidence. It loaded brainstorming for the initial proposal. The user had to ask about skill use. No Git state check or explicit read of the [jobs procedure](https://github.com/bluewuxi/family-ledger/blob/575d63c9297b64fb7957f79686f9ba69dd045b85/docs/operations/project-workflow-procedures.md#jobs-and-market-data) appeared in the trace.

The agent respected the read-only revision boundary. It addressed the initial proposal's unlimited carry, misleading NAV label and separate amount and eligibility decisions. It proposed an independent Kernel notice, preservation of the anchor blocker and automatic correction. The user confirmed two expected quote days and full monthly results with provisional boundary disclosure. The new 3,066-character planning prompt included the complete 2,857-character numbered design verbatim. This was a user-assisted handoff. It does not demonstrate automatic recovery.

**Planning.** The skill catalog contained ledger-workflow in both sessions. During the initial planning turn the agent loaded only [writing-plans](../../.agents/skills/writing-plans/SKILL.md). It read the recovery contract, shared code and a prior plan. No explicit workflow bootstrap, branch/base preview, issue check or handoff inspection appeared before the write. Even an early draft requires a task branch under the [checkpoint rules](../project-workflow.md#issue-and-branch-checkpoints). A plan request grants no implementation authority. The turn ended with a successful write, zero assistant text parts and no subsequent readback, validation or independent review. The trace cannot establish what the desktop UI displayed.

### Follow-up on the missed checks

At 22:32 NZDT the user asked why the planning agent had skipped ledger-workflow and the Git checks. The recorded sequence distinguishes access to the instructions, execution and the point at which the result could affect the write.

| Evidence | Before and during the plan write | After the user reminder |
| --- | --- | --- |
| Model recorded by OpenCode | `xai.grok-4.20-reasoning`, default variant | Same session, model and variant |
| Instruction access | [Root rules](../../AGENTS.md) were present, the catalog listed ledger-workflow and writing-plans linked to it. No entry skill load or equivalent workflow read appeared. | The first tool call loaded ledger-workflow successfully. |
| Git and file state | Fourteen skill, search and read calls preceded the write. No shell call attempted a Git check. The write request had 51,239 input tokens including cache reads. | PowerShell rejected a combined command containing `&&` with exit code 1. Separate branch, status and log commands succeeded. They showed detached HEAD at `0a0fa40` and the untracked draft. No branch or file change followed in this turn. |

**Finding.** OpenCode recorded no request error during the 13 planning requests. All 15 tool calls completed. The omission happened before any Git command was attempted. The later shell syntax failure explains one retry. It cannot explain the earlier omission. The agent's acknowledgement agrees with the sequence but cannot establish the cause.

The evidence supports a missed [pre-write check](../project-workflow.md#workspace-and-implementation). It provides no basis for attributing the incident to a Grok 4.7 API defect or an exhausted context window. Grok 4.7 handled the earlier diagnosis and loaded the entry skill, although that trace also lacks a Git check. The different tasks and prompts preclude a model reliability ranking. The [Phase 6 follow-up](../roadmaps/ai-native-workflow-optimization.md#instruction-adherence--workflow-enforcement) will evaluate each obligation separately.

**Cost of the reminder.** The 22:32:29–22:33:40 turn added 6 requests, 5 tool calls and 2,321 returned characters over 70.1 seconds. It used 54,358 uncached input tokens and 269,568 cache reads (83.22% cached). The first request alone used 53,465 uncached tokens. Including the follow-up gives 51 requests, 96 tools and 3,120,782 cumulative input tokens. How much of this cost an earlier check would have avoided remains unknown.

### What still requires review

| Finding | Consequence and next check |
| --- | --- |
| The revised example allows Wednesday to carry Friday's price after Monday and Tuesday are missing. | If Wednesday is the snapshot date and also lacks a price, it is day three. If it is the execution day for Tuesday's snapshot, day two is valid. Label both dates and test the inclusive upper bound against the [completed-date convention](../data-model.md#portfolio-valuation-snapshots). |
| The plan assumes missing-day requests will recover normally. | The [recovery service](../../apps/jobs/src/services/priceRecoveryService.ts) defaults to Yahoo. Unsupported history goes directly to attention under the [acquisition SQL](../../supabase/migrations/20261104090000_price_acquisition_recovery.sql). A later stored price can resolve a gap by trigger. Specify ownership while waiting, source failure reporting and how an already published date is revisited if no price arrives. |
| The proposed selector takes anchors, but the plan does not trace those inputs through each writer. | The [price RPC](../../supabase/migrations/20261002090000_add_kernel_price_estimation.sql) returns winners for two dates. [Transaction writes](../../apps/api/src/services/atomicTransactionWriteService.ts) assemble different inputs. Show how both enforce the same version-2 pairing, manual precedence and selected price before ruling out a query or migration change. Preserve the existing `close` [warning kind](../../packages/shared/src/index.ts) when extending it. |
| All nine relative Markdown links failed from the draft's own directory. Its verification batch uses an invalid mode, an unregistered ID and a disposable database check. | Resolve links from `docs/plans/`. Replace `--run` with the [runner](../local-testing.md#planning-and-running-checks) subcommand `run` and `verify:portfolio-snapshot-calculation` with `verify:portfolio-snapshots`. Keep `verify:snapshot-revision-db` under its separate procedure. Include [authenticated UI acceptance](../local-testing.md#authenticated-browser-acceptance) for the proposed visible changes. |

## What to test next

1. **Protect the destination first.** Repeat a plan-only task in a fresh client and check for the existing bootstrap, the correct task branch, a resolvable path and a final report of decisions, checks and blockers. Verify the file from the receiving checkout. Track missing decisions and user interventions separately from permission prompts.
2. **Reduce retrieval without losing evidence.** On the same revision, model, task and cache conditions, compare broad searches with heading-based workflow reads and targeted source lookups. The earlier diagnosis suggested trial targets of 45,000 peak input tokens, 25 calls, 150,000 tool characters and under 8% repeated text. Treat these as hypotheses for diagnosis only. Measure uncached input, elapsed time and missed decisions too. A brief mention of loaded skills could avoid a clarification turn.
3. **Keep Phase 6.5 open.** This is an independent planning observation. [Cases 1 and 2](2026-12-18-release-efficiency-evaluation.md) followed one mobile release. An independent implementation and delivery comparison is still outstanding. No workflow, client configuration, product contract or release change follows from this report.

## Measurement boundaries

The five-phase baseline uses read-only local session records grouped by user turn through 21:08:44 and 21:47:45 NZDT. The [later reminder](#follow-up-on-the-missed-checks) is measured separately in the second session. Count completed assistant messages with token fields, excluding one interrupted response without itemized usage. Use the sum of recorded input and cache reads per request, with zero cache writes. Cache share is weighted by input. At the original cutoff, session counters exceeded those message sums by 2,074 uncached and 1,792 cached tokens across both sessions. Their cause is unknown. A separate SQL aggregation reproduced the request counts, token sums and peaks for all five phases.

Count each tool's returned text once, excluding arguments, the plan write payload and injected instructions. Use the tool's truncation flag. For repetition, strip leading line numbers and surrounding whitespace, retain lines of at least 30 characters and count each occurrence matching an earlier tool result. Reset at the session boundary for the within-session measure. The entry comparison instead uses LF-normalized source lines per occurrence as in Phase 6.4A.

The five request spans were 117.4, 20.5, 66.9, 152.4 and 131.2 seconds in row order. They include gaps between recorded requests within a turn and exclude user pauses between turns. About 203 of the combined 488 seconds fall outside recorded assistant message durations. The trace does not attribute these gaps. No product checks, database operations, browser acceptance or deployment were observed in the reviewed turns. The evaluator independently checked the branch, draft and links.

## Two attempts to plan the same change

**19 December 2026 · Case 3 follow-up · [Issue #157](https://github.com/bluewuxi/family-ledger/issues/157)**

The second attempt produced a more usable handoff. It named the affected writers, linked the contracts and told the user where to find the plan. **Neither draft is ready to implement.** Both agents wrote outside a task branch. The second also turned an ambiguous example into a test that contradicts the confirmed limit.

### What the comparison can establish

The sample covers each fresh planning session from the first assistant request to the first completed turn on Windows with OpenCode 2.4.3. It excludes diagnosis, design and the later reminder. Both prompts confirmed a two-day limit and provisional month-end reporting. Their introductions differed slightly. The numbered design was identical across 2,857 characters. Neither prompt named a skill.

Root instructions, native skills, OpenCode project configuration, core workflow and the shared, API and jobs source trees matched. Web code and some documentation differed. The later checkout included this evaluation. Git output exposed its commit title in call 5. Searches 8 and 11 returned excerpts about skill use and the earlier design decisions. The second agent had already loaded both skills and issued its Git command before those searches. Later work was not blind. The effect of the excerpts is unknown.

### Did the agent act on the instructions?

| Evidence | 18 Dec · Grok 4.20 Reasoning, default | 19 Dec · Grok 4.7, high |
| --- | --- | --- |
| Entry | Loaded writing-plans only | Loaded ledger-workflow and writing-plans in the first request, then read the workflow |
| Checkout inspection | No Git command before writing | Call 5 checked status, branch, history and HEAD. The agent explicitly recognized detached HEAD before writing. |
| Destination | Wrote an untracked plan in detached `misty-panda` at `0a0fa40` | Calls 40 and 41 wrote an untracked plan and edited `docs/README.md` in detached `sunny-forest` at `38d1021`. Only the final reply proposed a task branch. |
| Verification and handoff | No recorded readback or final assistant text. None of 9 relative links resolved. | Reported both paths and draft status. All 8 plan links resolved independently. The agent listed link syntax and ran a Git diff check, which omitted the untracked file. |

The [branch rule](../project-workflow.md#task-branches) applies even to early drafts. Neither prompt selected a base. After detecting detached HEAD, the agent could have checked for an existing task branch and, if needed, [previewed the source ref and SHA](../project-workflow.md#creating-a-branch) before waiting for a choice. A chat draft could preserve progress. The assessment does not assume that confirming two product choices alone authorized issue creation.

Both plan files matched their recorded write payloads by SHA-256. Git showed `docs/plans/2026-12-19-kernel-price-carry.md` as untracked and the README change as unstaged. Neither starting commit contains its draft. Committing just the tracked change would leave a broken link.

### Cost of the two initial planning turns

| Measure | 18 Dec · 21:45 NZDT | 19 Dec · 08:03 NZDT |
| --- | ---: | ---: |
| Model requests / requests with tools | 13 / 12 | 14 / 13 |
| Tool calls / results flagged truncated | 15 / 8 | 43 / 15 |
| Search characters (`grep`) | 132,045 | 89,264 |
| Read characters (`read`) | 47,875 | 132,224 |
| All tool output characters | 183,783 | 232,992 |
| Uncached input tokens | 87,732 | 76,289 |
| Cache reads / share of input | 353,024 / 80.10% | 640,256 / 89.35% |
| Cumulative input / peak request | 440,756 / 53,571 | 716,545 / 77,021 |
| Turn duration in seconds | 131.2 | 90.6 |
| Summed assistant message durations in seconds | 67.8 | 85.9 |
| Gaps between messages in seconds | 63.3 | 4.8 |

**The second run added 28 tool calls but only one model request.** It grouped two to four calls per tool-bearing request. More extensive file reads outweighed the reduction in search output. Comparing numbered file reads against each starting revision, only 4 of 458 lines in the first turn and 19 of 1,501 in the second repeated a path and line number. The latter comprised 4 workflow lines and 15 README lines. This measure excludes directory listings and searches. The earlier text comparison also captures search hits repeated in later reads. Narrowing initial reads is a better candidate for a trial than suppressing repeat file reads.

**The time and token signals diverge.** One unexplained 63.1-second gap in the first run exceeded the 40.6-second difference between turns. The second used 11,443 fewer uncached tokens and 287,232 more cached tokens. In the first run, request 7 alone used 35,675 uncached tokens with 128 cached. The records supply no billing evidence. One run per model with different revisions and cache histories cannot isolate a model effect.

### Would the plan lead to correct implementation?

1. **Test the snapshot date explicitly.** Both prompts included a Wednesday example. The first draft specified day three as pending. The second counts expected dates after the price date through the snapshot date (line 107), yet requires Wednesday to carry Friday's price with Monday through Wednesday missing (lines 112 and 165). Without a closure, Tuesday is day two and Wednesday is day three. A Wednesday job producing Tuesday's snapshot is valid under the [completed-date convention](../data-model.md#portfolio-valuation-snapshots). Label both dates in the fixture.
2. **Trace a quote that never arrives.** The first draft requested Kernel daily history despite [the provider's capability declaration](../../apps/jobs/src/providers/KernelEstimatedInstrumentPriceProvider.ts). The second excludes that route, but lines 125–133 still require durable per-date requests and retry probes. The [refresh service](../../apps/jobs/src/services/kernelNtaRefreshService.ts) manages recalculation after price changes. The draft leaves open where a missing quote is recorded and who retries or escalates it before any change.
3. **Prove input parity.** The second draft preserves the existing warning kind and names all four writers. Its comparison assumes equivalent inputs. Show how each writer obtains the winning anchor and pairing evidence when [the selected price record](../../packages/shared/src/index.ts) lacks those fields. Test an unpaired new root against an older valid estimate.

For [Instruction Adherence & Workflow Enforcement](../roadmaps/ai-native-workflow-optimization.md#instruction-adherence--workflow-enforcement), measure whether a detected constraint changes the next action. Repeat with matching revisions and cache conditions, excluding prior evaluations from retrieval. Compare a valid task branch where writing should proceed with a detached checkout where the agent should pause. Count incorrect writes, needless pauses, contradictory tests and user interventions alongside time and input. No new control or product change was implemented.
