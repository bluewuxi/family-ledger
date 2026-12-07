# TEST Domain Cutover (R9)

**Date:** 2026-12-08 (Pacific/Auckland).
**Status:** R9 complete. Public/configuration verification passed at 09:27 Pacific/Auckland; the owned lock was released at 09:27:48. The user subsequently confirmed login and normal main pages at the final TEST URL. PROD and old stacks/data were preserved.
**Scope:** The user explicitly authorized transferring test-fund.kidrawer.com and test-fund-api.kidrawer.com to the already operating new TEST, verifying the result, preserving PROD and retaining the old stacks. The [remaining plan](../plans/2026-12-04-aws-project-environment-isolation.md#remaining-work-test-domains-first) and [operator procedure](../operations/fl-test-rebuild.md#remaining-transition-procedure) apply. This operation does not include Git publication, publisher/ref transition, database changes or cleanup.

## Operation

Reused the accepted new TEST application template and deployed code. Added TEST-domain permissions through the existing new delivery and legacy operator stacks; reviewed previews modified only the intended role policies. The legacy application update removed its web alias, four A/AAAA records and API custom domain/mapping while retaining its stack, certificate, runtime and data resources. Its five business functions remained paused and five old schedules disabled.

The new TEST update uses its standard custom-domain mode, new regional API certificate/domain/mapping and four A/AAAA records, with aligned API origin, CORS and CSP. It reuses the issued web certificate in the existing legacy certificate stack. That certificate stack remains a dependency of new TEST and must be preserved during any later cleanup unless the certificate is separately replaced or transferred.

Private requests, previews, execution receipts and read-only checkpoints are retained under ignored `.local/fl-rebuild/r9-domains-20261208/`. Secret values, credential payloads and session tokens are excluded. Before/after SQL checks use read-only transactions with verified database targets and TLS; they record ledger revisions and recent scheduled-job results only. No user login is synthesized.

## Acceptance

- Both stacks completed their exact updates; new CloudFront is Deployed and owns the TEST web alias. New TEST owns both A/AAAA pairs and the API mapping targets its API. Legacy stack membership no longer includes those DNS/domain/mapping resources; all remaining legacy physical resource IDs were preserved.
- TEST web and API health HTTPS returned 200; unauthenticated private access returned 401. Public config, CORS preflight and CSP match the final TEST API/web origins. Cache invalidation completed.
- Application code hashes, API runtime role policies and attachment bucket policy were unchanged. Only expected TEST origin environment settings changed.
- PROD stack/template/parameters, distribution/domain/mapping, DNS, public config and schedules matched the before-state; PROD health remained 200. All new TEST schedule definitions were unchanged, and the old five functions/schedules stayed paused.
- Read-only TEST/PROD ledger revisions and recent job records were equal before/after. No job was manually invoked, no schedule was changed and no SQL mutation was performed.
- The exact owner lock was released after all four updates and verification; its absence was read back.
- The user reported successful final-domain login and normal main pages. This is user-reported scoped acceptance, not agent browser inspection or evidence of all roles/workflows/five viewports. Earlier private completion receipts retain their then-pending login status; supplemental user acceptance records the later result.

Next: R6/R10 ordinary TEST delivery and a separate legacy deletion/retention review. No stack/bucket/table deletion, publisher/ref change, automation enablement, commit or push occurred. Preserve the legacy web certificate dependency.
