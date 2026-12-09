# Host management API

Status: resolved
Type: task
Blocked by: none

## Scope

Implement host management at the domain and HTTP API layer per [the spec](../spec.md):
- `lib/hosts-contract.ts`: shared types (`HostSummary`, action payloads, password length & username validation helpers).
- `lib/hosts.ts`: `listHosts`, `createHost`, `resetHostPassword`, `removeHost` using Drizzle against `user`, `account`, `session` (`lib/db/auth-schema.ts`) and `hashPassword` from `better-auth/crypto`.
- `app/host/hosts/api/route.ts`: `GET` and `POST` handlers gated by `getHostSession`.

## Acceptance

Cover all API behaviors in [the spec](../spec.md) with Playwright request-level tests in `tests/host-management-api.spec.ts` (prior art: `tests/host-auth.spec.ts`, `tests/withdraw-restore-api.spec.ts`). Ensure existing tests continue to pass and `npm run build` succeeds.

## Workflow

Use the `tdd` skill. Confirm the assigned worktree is based on integration branch `feat/admin-host-management` before work; reset onto it if not. Merge that branch's latest tip into your branch before reporting done. Commit implementation and tests. Do not implement `/host/hosts` UI; that is ticket 02.

## Answer

Merged `feat/01-host-management-api` (`98b39df`) into `feat/admin-host-management` by fast-forward. Added `lib/hosts-contract.ts`, `lib/hosts.ts`, `app/host/hosts/api/route.ts`, and `tests/host-management-api.spec.ts` (8 Playwright API tests, `npm run build`, and `npm run lint` passed).

## Comments

Created from the ready-for-agent spec.
