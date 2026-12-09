# New Year's Eve invitation and RSVP

Guests use a private invitation link to see the event details and respond. The host and co-hosts sign in at `/host/sign-in` to manage invitations and RSVPs. The [implementation spec](.scratch/new-years-eve-2026/spec.md) describes the full flow.

The visual design system (tokens, typography, components) is in [docs/design-system.md](docs/design-system.md). Tokens live in `app/globals.css`.

## Run locally

Use Node.js 24 and npm. Create a development Neon database or use a local PostgreSQL server.

```sh
npm ci
if [ ! -e .env ]; then cp -n .env.example .env.local; fi
```

Fill in `DATABASE_URL`, `BETTER_AUTH_URL`, and `BETTER_AUTH_SECRET` in your local environment file. The auth secret needs at least 32 characters. Generate one with `openssl rand -hex 32`. Set `DATABASE_DRIVER=pg` for a local PostgreSQL server. For fake event details, set `EVENT_VENUE` and `EVENT_DIRECTIONS_URL` to sample values.

T3 Env validates settings when the app or a command uses them. Next.js loads the app's environment files. The migration and provisioning commands use dotenv to read `.env.local` before `.env`. Exported values take precedence. For migrations, an exported database URL takes precedence over either file. At the same level, Drizzle uses `DATABASE_URL_DIRECT`, then Neon's `DATABASE_URL_UNPOOLED`, then `DATABASE_URL`.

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

### Verify the Neon services

`neon.ts` declares a private `uploads` bucket. After linking the intended branch, review `neon config plan` and run `neon deploy` to provision the bucket and load the branch's database and storage settings. Leave `DATABASE_DRIVER` unset so the app uses Neon's WebSocket driver.

```sh
npm run build
NEON_VERIFY_SERVICES=1 npm start -- --hostname 127.0.0.1
```

The opt-in startup check runs a read-only Drizzle transaction against the invitation and auth schemas. It uploads, reads, and deletes a temporary object with synthetic content using `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`.

## Release to Vercel

1. Use separate Neon databases or projects for production and for development and preview. Configure sample venue values in preview. Omit `DATABASE_DRIVER` in Vercel to use the Neon WebSocket driver.
2. Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL` for each Vercel environment. Set the auth URL to that environment's HTTPS origin. Set the direct `DATABASE_URL_UNPOOLED` in the environment that runs migrations. Use the bucket credentials for that same Neon branch when running the Object Storage check.
3. Generate a migration with `npm run db:generate` when the schema changes. Review the SQL in `drizzle/` and verify it against isolated data. Apply the reviewed migration to the target database with `npm run db:migrate` as a release step.
4. Provision each host and co-host in the target database and deploy the Next.js app on Vercel's Node.js runtime. Verify host sign-in and a sample invitation in preview before sharing production links.

See the [deployment decision](.scratch/new-years-eve-2026/issues/01-deployment-stack.md) for the hosting and database choices.
