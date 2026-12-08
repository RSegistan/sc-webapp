# Set up host and co-host sign-in

Type: task
Status: resolved
Blocked by: 08

Cover spec stories 27–28 with Better Auth, the username plugin, and the Drizzle adapter. Implement host account provisioning, sign-in and sign-out, server session checks, and the auth table definitions. Verify sign-in through the HTTP or browser entry point. See the [implementation contract](../implementation.md) for shared files and route names.

## Answer

Added username sign-in, verified host sessions, sign-out, closed enrollment, and database-backed rate limits. The provisioning command writes each account and its credential together. Browser tests verified separate host and co-host credentials on the checked-in migration.
