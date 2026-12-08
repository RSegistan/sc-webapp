# New Year's Eve invitation and RSVP

Guests use a private invitation link to see the event details and respond. The host and co-hosts sign in at `/host/sign-in` to manage invitations and RSVPs. The [implementation spec](.scratch/new-years-eve-2026/spec.md) describes the full flow.

## Run locally

Use Node.js 24 and npm. Create a development Neon database or use a local PostgreSQL server.

```sh
npm ci
cp .env.example .env.local
```

Fill in `DATABASE_URL`, `BETTER_AUTH_URL`, and `BETTER_AUTH_SECRET` in `.env.local`. Generate the secret with `openssl rand -hex 32`. Set `DATABASE_DRIVER=pg` for a local PostgreSQL server. For fake event details, set `EVENT_VENUE` and `EVENT_DIRECTIONS_URL` to sample values.

```sh
npm run db:migrate
npm run host:provision
npm run dev
```

The provisioning command reads `HOST_USERNAME`, `HOST_PASSWORD`, `HOST_NAME`, and `HOST_EMAIL` from the environment. Run it once per host or co-host with their own values. Set the password through your shell or secrets manager and clear it from the environment when done. After signing in, create an invitation with a seat allowance and use the dashboard to copy its link.

## Verify changes

Install PostgreSQL with `initdb` and `pg_ctl` on `PATH`, then install the Playwright browser. The test command starts a fresh loopback-only PostgreSQL instance, applies migrations, provisions fake accounts, and discards the database when finished.

```sh
npx playwright install chromium --only-shell
npm run lint
npm run build
npm run test:e2e
E2E_CLOSED=1 npm run test:e2e -- --grep @closed
```

The test runner injects an RSVP clock before the cutoff by default. The `@closed` run sets it to the cutoff and exercises the guest read-only view and late host edits.

## Release to Vercel

1. Use separate Neon databases or projects for production and for development and preview. Configure sample venue values in preview. Omit `DATABASE_DRIVER` in Vercel to use the Neon WebSocket driver.
2. Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL` for each Vercel environment. Set the auth URL to that environment's HTTPS origin. If the app uses a pooled URL, set `DATABASE_URL_DIRECT` in the environment that runs migrations.
3. Generate a migration with `npm run db:generate` when the schema changes. Review the SQL in `drizzle/` and verify it against isolated data. Apply the reviewed migration to the target database with `npm run db:migrate` as a release step.
4. Provision each host and co-host in the target database and deploy the Next.js app on Vercel's Node.js runtime. Verify host sign-in and a sample invitation in preview before sharing production links.

See the [deployment decision](.scratch/new-years-eve-2026/issues/01-deployment-stack.md) for the hosting and database choices.
