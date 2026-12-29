# Dashboard quote refresh and business-day movement

**Status:** Implemented locally under [#168](https://github.com/bluewuxi/family-ledger/issues/168). L2. Branch `task/dashboard-quote-refresh` from `main` at `307a3898eb4b5446e2f5b201c3c515948688fd1a`.

## Investigation and decision

TEST showed successful acquisition, followed five minutes later by repeated empty quote reads with no new attempts or source cooldown. The server clamps overdue hints to its valuation instant. A browser more than a second behind the server treats each new hint as future on fast reads. For example a request returning in 300 ms with a 1.5 s clock difference skips acquisition by 1.2 s on every poll. Cache expiry also discarded same-day observations and the Western date shift rejected live quotes.

Use existing response timestamps, the existing quote row and one visible-page timeout. This avoids clock synchronization, extra cache storage and repeated cached reads. Preserve source constraints, account visibility, prior close, current quantities, FX and total-assets denominator. No schema, data repair, jobs or historical changes.

## Implementation order and acceptance

1. Reproduce with injected providers and browser clocks in `scripts/verify-dashboard-calculation.ts`, `scripts/verify-time-policy.ts` and `scripts/verify-valuation-client.ts`. Review fixture effects and update only reviewed hashes.
2. In `packages/shared/src/index.ts` and `apps/api/src/services/priceAcquisitionService.ts`, match each provider date directly to the [app business date](../time-policy.md#app-business-dates). Reuse a valid same-day active quote during expiry, failure and after close. Verify rollover at 06:00 Shanghai, partial failure, source matching and manual floor. Keep [market-data recovery](../specs/market-data-and-snapshot-recovery.md) eligibility and acquisition separate.
3. In `apps/web/src/lib/useValuation.ts` and `apps/web/src/pages/DashboardPage.tsx`, compare server hints to server valuation time. Trigger one auto request when due, pause in background, resume overdue work once, and back off failed refreshes for three minutes respecting later cooldowns. Preserve cached-first initial reads and explicit refresh. Align [API](../api.md#dashboard-read-api) and [investment overview](../specs/investment-overview.md) contracts.
4. Record verification and whole-scope author and independent review below. Run [authenticated acceptance](../local-testing.md#authenticated-browser-acceptance) with user login at all five viewports when available.

## Verification

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm verify:checks -- plan --changed
corepack pnpm verify:checks -- run --profile core --check verify:valuation-client --check verify:dashboard-quote-timeout --check verify:instrument-active --check verify:account-purposes --check verify:loading --check verify:account-detail --check verify:price-recovery --check verify:price-acquisition --check verify:snapshot-availability --check verify:source-price-correction --check verify:account-secrets --check verify:api-error-logging --check verify:transaction-table --check verify:i18n-phase3 --check verify:i18n-phase3-client --check verify:i18n-phase3-state --check verify:i18n-phase3-accounts --check verify:docs
corepack pnpm verify:price-acquisition-db
git diff --check
```

## Local review

The old hook reproduced the missed auto request with a slow client clock. The previous date mapping returned zero for a same-date US quote with a positive movement. Both regressions passed after the changes. The fixture transport uses injected quote data, a controlled browser clock, visibility events and an in-memory request queue. Reviewed changes to the audited inputs add no live dependencies.

Author review covered the complete working tree against the recorded base. Independent L2 review found that a null intraday deadline could suppress the business-day rollover for daily-only assets. A separate cached read at the boundary now covers that case. The controlled rollover check and independent follow-up passed. The user subsequently authorized the task commit, integration into `test` and push through the automatic TEST pipeline. PROD is outside scope.

Lint, typecheck, build, the 32 non-documentation checks in the batch and disposable PostgreSQL acquisition verification passed. Documentation consistency passed after correcting the plan status format.

## Local authenticated acceptance

The user limited acceptance to one viewport for this change. At 1138 × 1261, the signed-in local dashboard retained quote coverage and nonzero movement across the five-minute acquisition boundary. Acquisition time advanced without intervention and the amount changed. The remaining four sizes were waived. After replacing obsolete local bindings and restarting the local adapter with its default ignored configuration, the same session retrieved the latest TEST quote batch. No deployment or production-data operation was performed.
