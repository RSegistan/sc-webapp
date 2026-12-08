# Implementation contract

The [spec](spec.md) owns product behavior. The integration branch is `nye-2026-integration`. Use the established guest HTTP and host browser seams for tests. Coordination files and package dependencies are owned by the integration branch.

## Database and server code

- The integration branch owns `lib/db/index.ts`. It exports synchronous, lazy `getDb()` and `closeDb()` for CLI scripts. It uses `DATABASE_URL` with Drizzle's Neon WebSocket driver for deployment and `DATABASE_DRIVER=pg` for a local PostgreSQL connection in development and testing.
- The invitations ticket owns `lib/db/rsvp-schema.ts`, `lib/rsvp.ts`, `lib/event.ts`, and `app/api/invitations/[token]/route.ts`. Include a development-only `RSVP_TEST_NOW` override for cutoff tests, gated by `NODE_ENV !== "production"`. Compare against `2026-12-16T04:59:00.000Z`, December 15 at 11:59 p.m. in Panama.
- The auth ticket owns `lib/db/auth-schema.ts`, `lib/auth.ts`, `app/api/auth/[...all]/route.ts`, `app/host/sign-in/`, and `scripts/provision-host.ts`. It may add `lib/host-session.ts` or auth UI components under `app/host/`. Expose `getHostSession(requestHeaders: Headers)` from `lib/auth.ts`, returning a verified Better Auth session or `null`, and a protected sign-out control. Accounts are provisioned from the command line using environment variables. Public signup is disabled.
- Drizzle config and release migration use both schema files. Both tickets can use `npx drizzle-kit push --schema lib/db/<owned>-schema.ts --dialect postgresql --url <isolated local URL>` for early isolated tests. Final migrations use the shared config. Avoid applying schema changes to any existing database.
- `npm run test:e2e -- <test-file>` starts a fresh local Postgres database and a Next.js server using `scripts/test-e2e.mjs`. The project has `initdb` and `pg_ctl` available on PATH in the development environment. During implementation the script pushes the current schemas. When the final migrations exist it applies them. It provisions the sample host from `HOST_USERNAME`, `HOST_PASSWORD`, `HOST_NAME`, and `HOST_EMAIL` when the provisioning script exists. Use those environment variables in Playwright. Filter cutoff tests with `E2E_CLOSED=1` and an explicit test path or `--grep`.

## Guest page and service

- Guest links are `/i/<token>`. Load the invitation on the server and render a generic missing-link response for invalid, missing, or replaced tokens. No event details appear at `/`, in global metadata, or in other public output. Use private, uncached guest responses and a no-referrer policy on event links and pages.
- `getGuestInvitation(token)` returns `GuestInvitation` or `null`. The guest page and the `GET /api/invitations/[token]` endpoint use this same read. `POST` on that endpoint takes `RsvpInput` as JSON. Successful guest writes return `GuestInvitation`; failures return `{ error: string }` with an appropriate status.
- `GuestInvitation` contains `seatAllowance`, `status`, `attendance`, `attendees` with only `id`, `name`, and `hasDietaryAnswer`, `canEdit`, and `event` containing `venue` and `directionsUrl`. Never send saved dietary answers or notes to this route or in guest UI props. Use server-only `EVENT_VENUE` and `EVENT_DIRECTIONS_URL` overrides with the confirmed details as app defaults. Test environments must use sample values.

## Host service and dashboard

- `listInvitations()` returns `HostInvitation[]`. Each includes `id`, `label`, `token`, `seatAllowance`, `status`, `attendance`, `listVersion`, and `attendees` with `id`, `name`, `dietary`, and `note`.
- `createInvitation({ label, seatAllowance })` creates an unanswered invitation. `replaceInvitationLink(id)` changes only the secret token. `reviewRsvp(id, { decision, listVersion })` takes `decision` of `"approve"` or `"reject"`; the service verifies pending status and the reviewed guest list version together in a transaction. `saveHostRsvp(id, input)` applies the same state transitions as guests and skips the guest cutoff. The host ticket keeps these operations behind a verified host session on each request, including direct calls.
- Use `RsvpError` with `status` and `message` for safe write errors. Define shared data types in `lib/rsvp-contract.ts`. Treat inputs to the service as untrusted. Lock the invitation before resolving a current token or reviewing, editing, declining, or rotating its RSVP. Keep the one RSVP per invitation invariant and confirm only the guest list the host reviewed.

## UI ownership

- Guest ticket owns `app/i/`, the unprivileged entry page, invite-specific assets, root styling, and typography. Keep the UI SDK CSS imports at the top of `app/globals.css`. `app/fonts/` contains the exact approved prototype's WOFF2 font files and licenses for `next/font/local`.
- Dashboard ticket owns `app/host/page.tsx`, private dashboard components and write endpoints/actions, and dashboard-specific styles. Route unauthenticated users to `/host/sign-in`. Reuse shared type names. Build the summary and attendance counts from the same confirmed-only selection.
