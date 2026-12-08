# Persist private invitations and RSVPs

Type: task
Status: resolved
Blocked by: 08

Implement the server service and guest HTTP endpoints in the [implementation contract](../implementation.md). Cover spec stories 1–2, 9–26, 29–30, and 33–39 at the server boundary. Use transactional row locking for guest and host actions and the guest response projection for dietary privacy. Write the guest public-API tests first. The host-auth ticket owns its schema. The integration branch generates the combined migration.

## Answer

Implemented the private invitation and RSVP service with one response per invitation, transactional edits and approvals, server-side seat allowances, and the Panama cutoff. The guest response exposes names and saved-answer indicators. The host response includes dietary notes.

Five guest API checks passed against disposable Postgres on Node.js 24. A separate run verified that guest submissions are closed at the cutoff.
