# Legacy application and delivery stack retirement

**Status:** Both authorized stacks reached `DELETE_COMPLETE`; the temporary deletion policy is revoked. Final protected-resource readback and owned-lock release passed.
**Date:** 2026-12-08 (Pacific/Auckland).
**Source:** `test` at `0df53b61ba2b333a03560199606e8bbd53b19cbe`; repository changes are documentation-only and uncommitted.
**Scope:** Continue the [environment-isolation plan](../plans/2026-12-04-aws-project-environment-isolation.md#legacy-deletion-and-retention-list). The user explicitly authorized both named stack deletions, waived independent review for this deletion, and separately authorized the prepared temporary IAM policy and its removal. No Git publication, PROD release, retained-data deletion or operator/certificate-stack deletion is included.

## Execution

Fresh ownership and dependency checks pinned both stack UUIDs and all 37 members. Five old business functions had zero reserved concurrency; five old schedules were disabled. Neither stack had export consumers, no external function used a candidate role, and the old distribution had no aliases. Current TEST/PROD origins, OACs and response-header policies were independent. Durable operator access to the five retained buckets and authentication table passed IAM simulation without reading object contents or authentication items.

The operator acquired the current TEST and retired legacy coordination locks without overwriting an existing lock. CloudFormation preview inspection admitted only the existing operator role's `Policies` property, without replacement. The temporary `LegacyStackDeletionOnly` policy added eight statements on exact old resources, with no wildcard action/resource or data, DNS, certificate or new-environment permissions. Its only invocation grant targeted the existing log-retention helper's Delete callback, whose source skips log creation/retention work on Delete. The proposed template's aggregate compact inline-policy documents were 8,324 characters. Installed readback and token-correlated `UPDATE_COMPLETE` confirmed the grant and unchanged original role configuration.

Standard, token-journaled stack deletion then completed in this order:

| Stack | Final status | Deleted candidates | Retained members |
| --- | --- | --- | --- |
| `family-ledger-test` | `DELETE_COMPLETE` | 24 | 9 |
| `family-ledger-test-delivery` | `DELETE_COMPLETE` | 2 | 2 |

Every candidate has a token-correlated `DELETE_COMPLETE` event; every retained member has `DELETE_SKIPPED`. There were no failed members, forced deletion, skipped failures, bucket emptying or direct resource deletion. The application completed at 21:58:45 Pacific/Auckland; its old functions, five schedules, HTTP API/stage/permissions, dedicated distribution/OAC/header policy and application-only roles/policy were removed. Old delivery's two roles were removed after application completion.

A second inspected operator-role-only preview removed the temporary policy. Token-correlated `UPDATE_COMPLETE`, installed-policy readback and comparison with the original role confirmed revocation; trust, original policies, managed attachments, tags and physical role identity were restored unchanged. The retained operator stack remains available; its later retirement requires separate scope.

Private intents, exact identifiers, policy/template requests, previews, installed readbacks and correlated events remain under ignored `.local/fl-rebuild/legacy-stack-deletion-20261208/`. Earlier protection/recovery evidence remains immutable. A local comparison of absent optional stack metadata stopped before preview creation and was corrected; the scope/negative-preview checks passed before continuation. No cloud deletion failed or required permission expansion beyond the authorized policy.

## Retention and acceptance

The retained application members are `ApiCertificate`, `AuthTable`, `LedgerBackupBucket`, `MarketDataSourceArchiveBucket` and its policy, `StatementBucket` and its policy, and `WebBucket` and its policy. Old delivery retains `Artifacts` and `ArtifactPolicy`. Retained resources are now outside the deleted stacks' CloudFormation management; durable operator custody remains required.

Preserve `family-ledger-test-certificates` and its web certificate, the legacy regional API certificate/shared validation record, six old log groups, all legacy SSM dependencies/evidence, shared OIDC, Route 53 records and the default Scheduler group. Both current databases, current TEST/PROD application/delivery/certificate resources and their normal schedules remain outside deletion scope. The reused legacy web certificate remains a current TEST dependency.

Final readback passed for eight protected stacks, four remaining distributions, twelve current functions, ten schedules, DNS/mappings, shared OIDC/group, five certificates, retained authentication and six log groups. All five buckets preserved metadata/access/encryption/versioning. StatementBucket displays the exact deleted role ID instead of its ARN; recorded identity equivalence and all other fields were verified without a policy write. Wrong-ID and changed-action checks passed. Both current APIs returned health 200. Owned locks were released and absence confirmed.

Validation: private helper syntax and exact-scope/negative-preview guards passed. Repository documentation and diff checks passed. No application executable/build input changed. No database rows, secret values, authentication items or S3 object contents were read or written, and no ledger equality is claimed. Visual acceptance is not applicable; no UI changed. No application deployment, commit or push occurred.
