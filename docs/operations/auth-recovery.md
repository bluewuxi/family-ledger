# Authentication Recovery

This procedure is operator-only. Preparing scripts does not authorize provisioning, password reset, SQL writes, DynamoDB restore, or deployment. Use the exact reviewed environment and stable application UUID; never place passwords in command arguments, files, logs or chat.

## Provision or reset a user

The local `.env.<environment>` must select the verified database and `AUTH_TABLE_NAME`. Existing backend database credentials resolve from SSM. The operator needs only the environment's SQL service access and DynamoDB item/transaction permissions. The browser never receives those credentials.

Run from an interactive terminal, only after explicit authorization:

```powershell
corepack pnpm exec tsx scripts/manage-auth-user.ts provision --env test --user-id <uuid> --email <email> --role admin --apply
corepack pnpm exec tsx scripts/manage-auth-user.ts reset --env test --user-id <uuid> --apply
corepack pnpm exec tsx scripts/manage-auth-user.ts provision --env test --user-id <uuid> --email <email> --role viewer --random-password --apply
corepack pnpm exec tsx scripts/manage-auth-user.ts activate-first-admin --env test --user-id <admin-uuid> --email <admin-email> --apply
```

Without --random-password, the prompts accept a temporary password twice without echoing it. With --random-password, provision/reset generates 24 random bytes as a 32-character base64url temporary password in process; it is not printed or written to files, environment or logs. Plaintext references are released after hashing (JavaScript does not guarantee memory erasure). The administrator can later reset an undisclosed random password. Provision refuses existing credentials and does not silently reset them. Reset does not create an unknown SQL identity or activate access. Passwords expire after 24 hours and require change on first login. Send the temporary password manually through an appropriate separate channel; the command never prints it.

Provisioning creates/retains the stable identity and profile, initializes inactive access, and then conditionally creates credentials. A failure between stores can leave a partial inactive user. Inspect both stores before retrying; if credentials now exist, use explicit reset rather than replaying provision. Profile preference values are not overwritten. Activation is separate: an existing admin can resume the user. The activate-first-admin operation requires matching UUID/email, an existing admin role and valid credentials, revokes prior sessions, then calls the service-role-only revision-checked activate_first_app_admin RPC. Apply 20261031110000_first_admin_activation.sql before using it. The RPC refuses another active administrator, a stale revision or a non-admin target; it does not promote users. A repeated activation reloads the revision and revokes sessions again; partial failure never rolls back a newer permission change. Run this only during the authorized maintenance/bootstrap window.

For the first administrator or a sole administrator who lost their password, use operator reset. Preserve the UUID and role. No email recovery or application self-reset endpoint exists.

## Authentication-table loss or PITR recovery

Never reconnect a restored DynamoDB table directly. PITR can restore previously revoked sessions and old passwords, including passwords for inactive users.

1. Place the application in maintenance and quarantine the restored table from API IAM/configuration.
2. Discard every restored session/rate item and every restored user password verifier, including inactive identities. For two users, using a fresh verified table and reprovisioning credentials is simplest. No old credential payload is imported.
3. Use authoritative `app_users` and current `user_roles` from SQL. Reprovision enabled users with new temporary passwords; leave inactive users without credentials until explicitly provisioned before future resume.
4. Verify old tokens and passwords fail, temporary-password login allows only password change, inactive users remain denied, and current permissions apply.
5. Independently verify/register the new table/configuration and reconnect through the authorized cutover procedure. Record target environment, commit and sanitized evidence. Do not include passwords, tokens, email mappings or exported credential items in release records.

Ledger backups contain identities and permissions, not credentials. Restoring SQL is not a synchronized authentication-store restore. A fresh auth table plus new temporary credentials avoids reviving historical secrets.

For isolated new TEST preparation, the table and sessions start fresh. The [SSM/S3 dependency copy](fl-test-rebuild.md#one-time-external-dependency-copy) required no DDB writes. The separately authorized current-verifier transfer below replaces only enabled users' target credentials so they can use their existing passwords. Neither operation restores an old authentication table. DDB remains within database recovery planning; the scheduled RDB bundle contains no DDB items.

## Current-verifier transfer into an isolated environment

This is a separately authorized live-source transfer, not historical-table/PITR recovery. The user authorized it for new TEST on 2026-12-07 (Pacific/Auckland). It supersedes random temporary credentials for currently enabled users only; the historical recovery procedure above continues to discard old verifiers and sessions.

1. Independently verify operator/account, source and target table/stack identities, distinct database projects and matching stable user UUID/email mappings. Read current roles from both databases; select only users enabled in both and reject conflicting identity/role/active-state mappings. Do not enable users or change SQL roles, grants or financial rows.
2. Read only each selected source `USER#<uuid>` item; never enumerate or copy source sessions/rate counters. Require supported, well-formed current scrypt verifiers and ordinary non-temporary source credentials. Expired, temporary, missing or unsupported credentials need their own handling, not a silent bypass of password-change requirements.
3. Keep verifiers and credential payloads in operator memory only. Do not print, hash into evidence, export, back up or persist them. Private receipts may contain target UUIDs, versions, timestamps and success flags, never salts/hashes/payloads/tokens.
4. Preserve a durable new-target owner-lock intent before creating the lock, then recheck ownership and current identity/access state. Submit one target-only credential replacement transaction with source `ConditionCheck` assertions and target compare-and-swap conditions. Source condition checks assert current payload/version without modifying source items. Create each target payload from its own metadata plus the source verifier; advance the target credential version beyond its existing credential/session versions, clear the bootstrap temporary-password restriction, reset target last-sign-in metadata and retain all other identities unchanged. Do not import source credential versions, audit history, sessions or rate counters.
5. Verify committed target verifiers equal their current source verifiers in memory, target versions advanced, no temporary-password requirement remains, previous target sessions fail version checks, inactive users are unchanged, and all target session/rate items remain unchanged. Recheck source credential items, current SQL access and complete target ledger equality; source remains read-only. Preserve sanitized immutable intent/transaction/readback evidence; unknown outcomes retain the lock and require reconciliation before retry. Release only the verified owner lock after acceptance.

The transfer establishes credential-data readiness without knowing plaintext passwords. It does not prove a real-user login or browser acceptance. A later password change in either environment is independent; this is a one-time copy, not ongoing credential synchronization. No IAM/configuration change, deployment, schedule activation, commit or push is included.
