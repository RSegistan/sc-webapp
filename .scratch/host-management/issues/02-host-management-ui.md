# Host management UI

Status: resolved
Type: task
Blocked by: 01

## Scope

Implement the `/host/hosts` UI and navigation per [the spec](../spec.md):
- `app/host/hosts/page.tsx`: server component gated by `getHostSession` (redirects to `/host/sign-in`), loads initial hosts via `listHosts()`, passes `currentHostId` and `initialHosts` to `HostsManager`.
- `app/host/hosts/hosts-manager.tsx`: client component following `docs/design-system.md`, `app/ui/classes.ts`, and `@ui-sdk/react` primitives:
  - Header with link back to `/host` ("Back to invitations") and `SignOutButton`.
  - Create host form (`name`, `username`, `email`, auto-generated editable password with "Generate" button).
  - One-time copyable credentials card (`username` + `password`) after creating a host or resetting a password.
  - Host list showing `name`, `username`, `email`, created date, a badge/marker for the current host, inline Reset password form, and inline-confirmed Remove button (hidden/disabled for the current host).
- `app/host/host-dashboard.tsx`: add a link to `/host/hosts` ("Manage hosts") in the header.

## Acceptance

Cover the UI flows in [the spec](../spec.md) with Playwright E2E tests in `tests/host-management-ui.spec.ts` (prior art: `tests/host-dashboard.spec.ts`). Ensure `npm run build` and Playwright tests pass.

## Workflow

Use the `tdd` skill. Confirm the assigned worktree is based on integration branch `feat/admin-host-management` before work; reset onto it if not. Merge that branch's latest tip into your branch before reporting done. Commit implementation and tests.

## Answer

Merged `feat/02-host-management-ui` (`02cc8dd`) into `feat/admin-host-management` by fast-forward. Added `app/host/hosts/page.tsx`, `app/host/hosts/hosts-manager.tsx`, "Manage hosts" link in `app/host/host-dashboard.tsx`, `generateHostPassword` in `lib/hosts-contract.ts`, and `tests/host-management-ui.spec.ts` (4 Playwright UI tests, `npm run build`, and `npm run lint` passed).

## Comments

Created from the ready-for-agent spec.
