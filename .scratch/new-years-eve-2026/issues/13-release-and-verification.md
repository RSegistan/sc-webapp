# Verify the guest and host flows against isolated Postgres

Type: task
Status: resolved
Blocked by: 11, 12

Generate and inspect the Drizzle migration. Document isolated data, host setup, and the Vercel release workflow for story 42. Run the production build and the guest and host tests against sample data in Postgres. Review the integrated changes for repo standards and spec coverage.

## Answer

On Node.js 24, 16 guest and host checks passed in the normal run and 3 passed in the cutoff run. The tests provisioned separate host and co-host accounts and applied both checked-in migrations to disposable PostgreSQL databases. The production build, lint, TypeScript, Drizzle migration check, and npm audit passed. The [README](../../../README.md) covers Vercel, Neon, and host account setup.

### Standards review

Resolved five findings. Host saves use an RSVP revision checked under the write lock. The dashboard validates write origins and JSON content. Guest reads lock the invitation while resolving its current link. Explicit release credentials take precedence over local defaults. Guest editor rows use stable keys.

### Spec review

Resolved seven findings. The dashboard loads the current response when an edit starts, fetches the latest catering summary before copying, shows named attendance groups, and offers cancellation for existing RSVPs. Dietary answers survive a switch to party-only attendance for the same guest. A guest reaching the cutoff while editing sees the current response. Tests verify an actual co-host edit after cutoff and prove that a third attendee cannot replace a valid two-seat RSVP.
