# Host management

## Notes

- Spec: [spec.md](./spec.md)

## Decisions-so-far

- Single flat **Host** role on `/host` (updated `CONTEXT.md`).
- Dedicated `/host/hosts` sub-route linked from `/host` header.
- Operations: List, Create, Reset password, Remove (hard delete). No profile editing; `username` stays immutable.
- Auto-generated (editable, min 12 chars) password shown once in a copyable credentials card.
- Self-removal and last-host removal blocked; password reset revokes all sessions for another host and all *other* sessions for self.
- [01-host-management-api.md](./issues/01-host-management-api.md): Implemented `lib/hosts-contract.ts`, `lib/hosts.ts`, `app/host/hosts/api/route.ts`, and `tests/host-management-api.spec.ts`.
- [02-host-management-ui.md](./issues/02-host-management-ui.md): Implemented `/host/hosts`, dashboard navigation link, and `tests/host-management-ui.spec.ts`.

## Fog

None.
