# Deployment stack

Type: research
Status: resolved

## Question

What is the lowest-maintenance way to deploy the invitation, RSVP form, and authenticated dashboard with Next.js, Neon Postgres, and Drizzle?

Verify hosting, database connectivity and transactional writes, schema migrations, environment management, and a practical host sign-in option against current first-party documentation. Recommend the smallest stack that meets the brief and identify any choice that depends on the host's account or preferences.

## Answer

Deploy one Next.js App Router app on Vercel's Node.js runtime. Use Hobby for this personal, noncommercial project, Neon Postgres Free for data, and Drizzle ORM and Drizzle Kit for queries and migrations. Use a separate Neon project with fake data for development and previews. Run reviewed migrations as a release step. [Vercel plans](https://vercel.com/pricing) · [Neon plans](https://neon.com/docs/introduction/plans) · [Drizzle migrations](https://orm.drizzle.team/docs/drizzle-kit-migrate)

Use Drizzle's WebSocket-based Neon driver to apply RSVP edits and approval changes in one transaction. Use Better Auth in the Next.js app with its username plugin and Drizzle adapter for the host's and co-hosts' password sign-in. Account setup is part of [Host dashboard and catering handoff](06-host-dashboard.md). Guests use their private invitation links. [Drizzle Neon drivers](https://orm.drizzle.team/docs/connect-neon) · [Better Auth username plugin](https://better-auth.com/docs/plugins/username) · [Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle)

See the [deployment research](../research/deployment-stack.md) for the recommended release steps and account requirements.
