# Auth

## Account scope

Account visibility follows the [approved design](specs/2026-10-31-account-visibility-design.md). Administrators always have all-account scope. Viewers use all or selected typed account grants, including an empty selection. Role permission and account membership are separate checks. The HTTP router creates an isolated request context; role authorization loads the current SQL policy and repository reads apply that mandatory scope before calculation, counts, and pagination. Missing policy fails closed; dependency errors are sanitized 503. Trusted batch work outside HTTP context retains full-ledger access. No cross-request permission cache is used.

Hidden account/child records return not found. Education grants cover the whole reserve and legacy education history. All viewers are denied original CSV/PDF signed URLs. Trading-password reveal additionally retains the extra-password gate. Source counterparty fields and free text from visible records, and shared monthly review narrative/status, remain readable by explicit user decision. Unscopable maintenance details are denied to selected-scope viewers; instrument private metadata is omitted. All computed totals use visible accounts only.

New users initialize to empty selected scope. Administrator-to-viewer changes default explicitly to all, with a pre-save warning and optional narrower selection in the same SQL operation. Scope replacements use revisions and audit actor/time/before/after. Existing self-access restrictions and pause/resume session ordering remain. A future super administrator alone will manage users/grants; that role is not implemented.

The API Lambda authenticates opaque random session tokens using an environment-specific DynamoDB table. Supabase remains the server-side Postgres provider; it is not the identity provider. Stable UUIDs live in `app_users`; `profiles` stores preferences and `user_roles` stores authoritative access. See the [approved design](specs/2026-10-31-auth-migration-design.md) for storage and concurrency details and [cutover](operations/auth-cutover.md) for separately authorized deployment steps.

## Roles

Only `viewer` and `admin` exist. Ledger data is shared; user references are audit identities, not ownership. Viewer is read-only except the endpoint exceptions below. Admin manages ledger data and access. Account scope is implemented as described above; do not add teams or permission matrices.

## Enforcement

Only active administrators may preview or write [cash movements](api.md#cash-movements). The service-only writer checks the role again, including receipt lookup. Scope visible transaction legs before grouping, counting and pagination. Omit counterpart identifiers, linkage and remote fees from single-sided responses. Keep legacy education accounts read-only.

Full-account viewers and admins can read the sanitized [market status and history](api.md#currency-allocation-and-snapshot-coverage). Selected grants cannot read global diagnostics. Every market POST, including checks and previews, requires an administrator. The service-only database operations recheck active administrator status for manual targets and decisions. A scheduled job uses the policy gate without a user. Clients cannot supply an actor, activate policy or call these functions directly. Record reviewer and reason on dated decisions and keep them out of reports and logs.

Transaction-create replay requires current full-session administrator authorization and a database active-admin check, including on a cached operation result. Replay records are service-only ledger recovery state; they contain no authentication credentials and survive source transaction deletion.

Lambda enforces access on every request; frontend checks are UI hints. Every protected request checks session expiry/purpose, current credential version, application identity, active role and endpoint permissions. No active role means denied. No cross-request permission cache. Already-authorized in-flight work can finish after a concurrent revocation.

- Public: `GET /health` and rate-limited `POST /auth/login`; logout is idempotent for invalid sessions and provides no data access.
- Full active viewer/admin: ordinary ledger and sanitized maintenance/status reads.
- Admin only: user management, password reset of another user, gate settings, error tracking including reads, ledger mutations, maintenance/job triggers.
- Viewer exceptions: `PATCH /settings/preferences` changes only the caller's preferences; `POST /accounts/:id/trading-password/reveal` requires the initialized shared extra-password gate and matching extra password for either role.
- Restricted temporary-password sessions: session status, password change and logout only; every other protected endpoint returns `PASSWORD_CHANGE_REQUIRED`.

Admin cannot change their own access or reset their own password through user management. Pause writes SQL inactive first then revokes DDB sessions; resume revokes sessions before conditional SQL activation. SQL access revisions reject stale concurrent changes. Resume never revives old sessions. RLS remains enabled; cutover revokes private direct `anon`/`authenticated` access so old Supabase tokens cannot bypass the API. Jobs/API retain trusted database access.

## Password and session lifecycle

Passwords contain 8–128 Unicode characters, at most 512 UTF-8 bytes, with no composition rule. They are salted scrypt verifiers in DDB, never plaintext or reversible ciphertext. Users change their own password by providing the current password. Admin reset requires the admin's current password and sets a 24-hour temporary password; next login allows only password change. Temporary sessions expire in 10 minutes or with the temporary password, whichever comes first. Change/reset increments the credential version and invalidates all prior sessions.

A full token has 256 random bits and a fixed 12-hour lifetime. Only its SHA-256 hash is stored server-side. Browser tokens use `sessionStorage`; no JWT signing key, refresh token, persistent local storage or token URL. DynamoDB TTL only cleans records; server timestamps enforce expiry. Browser session restoration may preserve session storage; the fixed server expiry remains authoritative.

Login throttling uses atomic fixed 15-minute DDB windows: 10 attempts per normalized email, 100 per trusted source IP, and 5 per authenticated password-operation actor. Gateway also limits auth mutation routes. Failures and successes count. There is no permanent account lock or claim of comprehensive attack protection. Dependency failure denies requests with sanitized 503 rather than reporting bad passwords.

Revalidating an unchanged browser session does not invalidate in-flight private reads. Logout or changes to the token, identity, role, expiry, password-change restriction, or account-access policy still invalidate them. Every private GET continues to reach server authorization; concurrent requests may deduplicate, but completed private responses are not retained by the API client. Scope response checks and the scope-refresh/remount flow remain in force.

## User management and recovery

No public registration, invitations, email editing UI, email recovery or social login. Operators provision users and recover the administrator using masked-input tooling; see [recovery](operations/auth-recovery.md). Settings lists existing app users, manages roles/active status, changes the caller's password and resets another user's password. Login recovery guidance asks users to contact an administrator.

Ledger backups contain stable application identities, roles and preferences, not credentials/sessions. Old backups need explicit reviewed identity mappings. Historical DDB/PITR recovery must discard all old verifiers and sessions, including inactive users, before fresh credential provisioning; never directly reconnect a restored auth table. A separately authorized [current-verifier transfer](operations/auth-recovery.md#current-verifier-transfer-into-an-isolated-environment) may instead copy only enabled users' current live-source verifiers into an isolated environment with matching identities, advancing target versions and importing no sessions/rate counters. This does not restore historical passwords or synchronize future changes.

## Secret boundaries

The administrator-only extra-password recovery dialog displays the server-configured SSM parameter path. It never infers an environment from the frontend URL and never displays the parameter value or verifier. Opening the dialog does not reset the gate.

Settings exposes extra-password recovery guidance through a `Forgot password?` dialog, not a persistent warning. The guidance directs operators to confirm the environment and reset its configured SSM gate parameter to `empty` before setting a new password. Opening the dialog performs no reset. The browser must not infer an environment-specific parameter name from a build-time API URL.

Server database/service credentials and the trading-password gate verifier remain in AWS SSM and never enter frontend configuration, responses or logs. Auth passwords, tokens, verifiers and sensitive request bodies never enter logs or ledger backups. A newly issued session token is returned only by login and held in browser session storage.

Trading account passwords retain the independent shared extra-password gate. Its SSM SecureString is `empty` before setup or a salted scrypt verifier. Only the explicitly gated reveal endpoint may return an account trading password. Ordinary DTOs, logs, backups and persistent browser storage exclude it. Admin alone updates account trading passwords and the gate. Extra-password throttling remains a separate open hardening decision.

For the separately authorized [new TEST dependency copy](operations/fl-test-rebuild.md#one-time-external-dependency-copy), the operator may transfer account trading-password parameters and the gate verifier directly between verified SSM namespaces in memory, without exposing values or storing plaintext backups. This preserves the gate requirement. That SSM/S3 copy leaves DDB unchanged; the separately authorized current-verifier transfer changes only enabled users' target credentials and never imports old sessions/rate counters.

## Investment group authorization (local implementation)

GET/POST /investment-groups and PUT/DELETE /investment-groups/:id are administrator-only, including global configuration reads. Restricted sessions remain denied. Viewer/admin dashboard reads expose classification only for contributing authorized holdings, with no hidden member names or configured counts. SQL mutation additionally requires an active administrator. This introduces no new role, grant domain or permission model.

## Rebuild resource binding

The feature rebuild validates runtime identity, bound/activated readiness and the exact `fl-test-auth` table before constructing real authentication storage, including rate-limit writes. Injected repositories remain available to isolated fixtures. Trading paths use `/fl/{environment}/secrets/trading/gate-verifier` and `/fl/{environment}/secrets/trading/accounts/{uuid}/password`, with tags on initial creation and unchanged reveal/extra-password/role gates. No credentials, sessions or old trading secrets are imported by offline implementation; initialization is a separately authorized handoff. See the [rebuild runbook](operations/fl-test-rebuild.md).
