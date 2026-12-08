# Persist private invitations and RSVPs

Type: task
Status: ready-for-agent
Blocked by: 08

Implement the server service and guest HTTP endpoints in the [implementation contract](../implementation.md). Cover spec stories 1–2, 9–26, 29–30, and 33–39 at the server boundary. Use transactional row locking for guest and host actions and the guest response projection for dietary privacy. Write the guest public-API tests first. The host-auth ticket owns its schema. The integration branch generates the combined migration.
