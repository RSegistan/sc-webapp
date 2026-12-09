# Host management

## Decisions-so-far

- Single flat **Host** role on `/host` (updated `CONTEXT.md`).
- Dedicated `/host/hosts` sub-route linked from `/host` header.
- Operations: List, Create, Reset password, Remove (hard delete). No profile editing; `username` stays immutable.
- Auto-generated (editable, min 12 chars) password shown once in a copyable credentials card.
- Self-removal and last-host removal blocked; password reset revokes all sessions for another host and all *other* sessions for self.
