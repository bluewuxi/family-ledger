# Release efficiency from TEST to PROD

**18 December 2026 · Phase 6.5 · Case 2**

[Workflow issue #157](https://github.com/bluewuxi/family-ledger/issues/157) · [Case 1](2026-12-17-mobile-ui-workflow-evaluation.md) · [Phase roadmap](../roadmaps/ai-native-workflow-optimization.md)

The [PROD run #112](https://github.com/bluewuxi/family-ledger/actions/runs/50202231618) succeeded on its first attempt in **10 min 30 s**. The largest single step was publication at 293 seconds. The clearest opportunity to investigate was the second execution of the same validation action, which took 147 seconds. Only 11 seconds elapsed outside the three jobs.

Case 1 covered the mobile UI work and a small follow-up repair. Case 2 follows the same release through promotion and publication. Together they represent one product delivery. This observation adds release evidence without increasing the count of independent development samples.

## Promotion and operator effort

The user authorized the merge, push and PROD confirmation together. The agent checked the remote heads and reused three pieces of TEST evidence.

| TEST revision | Evidence used for promotion |
| --- | --- |
| `ce7b149` | [Run #109](https://github.com/bluewuxi/family-ledger/actions/runs/49961628714) published the workflow and verification changes. |
| `288f04b` | [Run #110](https://github.com/bluewuxi/family-ledger/actions/runs/50013527108) published the mobile UI changes. |
| `0a0fa40` | [Run #111](https://github.com/bluewuxi/family-ledger/actions/runs/50201519579) classified the last four files as documentation. Lightweight CI passed and publication was skipped. |

The [merge into main](https://github.com/bluewuxi/family-ledger/commit/6d5df6bb985e7ca347c297e833d1430b65195fa7) joined `47ba53d` and `0a0fa40` without conflict. Both the proposed merge and the committed tree matched the TEST tree exactly. The 67 changed files included frontend, verification tooling and documentation. API, jobs, shared packages, infrastructure and GitHub workflows were unchanged.

Local work included ref and tree comparisons, whitespace checks and `verify:docs`. The agent reused prior implementation checks and did not repeat the full local suite. There was no additional user scope decision. Sandbox approvals and status queries were separate from that authorization. The agent combined a running `gh run watch` with repeated status lookups to report progress. The redundant share of those queries and document reads was not measured.

After publication the agent confirmed the remote SHA, HTTP 200 from the public site, the expected stylesheet with the new UI selectors, the PROD API binding and a healthy API. Authenticated PROD phone acceptance remained open. These observations do not extend the earlier TEST visual checks to PROD.

## Hosted timing

Run #112 spanned 14:34:16–14:44:46 in Auckland on 18 December 2026 (UTC+13). The interval starts at GitHub run creation and ends at the completed run's recorded update. It excludes local preparation and subsequent public-site checks. The merge commit timestamp preceded run creation by eight seconds. That interval alone cannot establish Git push duration or total user wait.

| Serial stage | Seconds | Share of 630 s | Included work |
| --- | ---: | ---: | --- |
| CI build | 120 | 19.0% | Classification and 105 s in the shared validation action |
| PROD validation | 154 | 24.4% | Independent classification and 147 s in the shared validation action |
| PROD deployment | 345 | 54.8% | 22 s of setup and other work, 30 s building release artifacts, 293 s publishing |
| Outside jobs | 11 | 1.7% | Initial wait, job transitions and finalization |

Percentages are rounded. Step times are included in their parent jobs. The publication step alone consumed 46.5% of hosted time. Its internal breakdown is unknown. This record cannot attribute the 293 seconds to any one cloud operation.

### Repeated work

The [CI caller](https://github.com/bluewuxi/family-ledger/blob/6d5df6bb985e7ca347c297e833d1430b65195fa7/.github/workflows/ci.yml) and [PROD workflow](https://github.com/bluewuxi/family-ledger/blob/6d5df6bb985e7ca347c297e833d1430b65195fa7/.github/workflows/deploy-fl-prod.yml) each ran the [shared validation action](https://github.com/bluewuxi/family-ledger/blob/6d5df6bb985e7ca347c297e833d1430b65195fa7/.github/actions/validate/action.yml) at the same revision. Across three jobs, checkout, dependency installation and build each ran three times. Lint, typecheck, documentation tests and the core plus selected regression checks ran twice. Only the deployment job published.

| Approximate time to the next logged command | CI build | PROD validation |
| --- | ---: | ---: |
| Lint | 23 s | 34 s |
| Typecheck | 18 s | 26 s |
| Build | 10 s | 13 s |

These intervals include command transitions. The deployment job separately rebuilt the exact release artifacts. Reusing validation results and reusing deployable artifacts are different decisions with different integrity risks.

## Comparison with earlier runs

All three runs succeeded on attempt one. Durations below use the same GitHub Actions timestamps and serial job boundaries. The publication column is a subset of deployment.

| Run | CI build | Validation | Deployment | Of which publication | Outside jobs | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [#108 previous PROD](https://github.com/bluewuxi/family-ledger/actions/runs/49391251407) | 123 s | 165 s | 346 s | 290 s | 13 s | 647 s |
| [#110 mobile TEST](https://github.com/bluewuxi/family-ledger/actions/runs/50013527108) | 107 s | 119 s | 295 s | 232 s | 29 s | 550 s |
| [#112 current PROD](https://github.com/bluewuxi/family-ledger/actions/runs/50202231618) | 120 s | 154 s | 345 s | 293 s | 11 s | 630 s |

The two PROD totals differed by 17 seconds and their publication steps by three seconds. TEST used a different environment and revision. The 80-second gap between #110 and #112 cannot isolate an environment penalty. Two PROD observations also cannot establish a performance trend.

To reproduce the comparison, use `gh run view <run-id> --json headSha,attempt,createdAt,updatedAt,jobs` for the linked runs. Subtract each completed job's start from its end, exclude skipped jobs and subtract the serial job sum from total elapsed time. Use the step timestamps for validation and publication, and adjacent command starts in the logs for the estimates above. No complete timeline of agent reasoning, approvals, user wait or billed tokens was available.

## Candidates for investigation

1. **P1 · Evaluate validation reuse.** Removing just the second 147-second action with all else fixed would yield 483 seconds, or 8 min 03 s, a theoretical 23.3% reduction. This assumes zero replacement cost. Compare trusted same-commit evidence with fresh validation, including failure, missing evidence and manual dispatch cases. Keep independent release classification and the [PROD release gates](../prod-auto-deployment.md#existing-test-gates-retained-for-prod).
2. **P1 · Locate publication time.** Separate preflight, backend update, static upload, invalidation, served-byte checks and final state recording before estimating savings. Preserve target identity, approved manifests, locking, health and access checks.
3. **P2 · Assess web-only publication and artifact reuse separately.** This release also changed tooling. A web-only route would need proof of unchanged backend and delivery inputs. Compare the 30-second rebuild with the cost of provenance checks and artifact transfer before assuming a benefit.
4. **P3 · Compare monitoring and context costs.** Count status queries that reveal a stage change and distinguish necessary release-contract checks from repeated reads on a later promotion.

These are evaluation candidates only. No changes to workflows, permissions, validation requirements or deployment policy were made.
