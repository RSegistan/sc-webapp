# Host withdraw invitation

## Notes

- Spec: [spec.md](spec.md)
- ADR: `docs/adr/0001-withdrawal-orthogonal-to-rsvp-status.md`
- Glossary: `CONTEXT.md` (`Host`, `Withdrawn invitation`)
- Test seam: Playwright HTTP against `/host/api` and `/api/invitations/[token]`

## Decisions-so-far

- Soft withdraw/restore; orthogonal to RSVP status; same token on restore; mutations blocked while withdrawn; default list omits withdrawn.
- Ticket 01 is resolved by fast-forwarding `feat/01-withdraw-restore-api` (`15f992b`) onto `host-withdraw-invitation-integration`. See [01](issues/01-withdraw-restore-api.md).
- Ticket 02 is resolved by fast-forwarding `feat/02-host-dashboard-withdraw-ui` (`0dd5ff1`) onto `host-withdraw-invitation-integration`. See [02](issues/02-host-dashboard-withdraw-ui.md).
- Code-review findings fixed on `fix/host-withdraw-invitation-review-findings` (`5989e1a`) and fast-forwarded onto `host-withdraw-invitation-integration`: invitation-owned withdrawn state, honest list view, stronger race coverage.

## Fog

- None for implementation.

## Implementation

- Integration branch: `host-withdraw-invitation-integration` at `2a399da`.
- [01: Withdraw and restore API](issues/01-withdraw-restore-api.md) is resolved on integration.
- [02: Host dashboard withdraw UI](issues/02-host-dashboard-withdraw-ui.md) is resolved on integration.
- Review findings addressed on the tip above (includes map commit after `5989e1a`).
- Implementer worktrees and feature branches cleaned up. Not merged to `main`; no PR opened (tracker resolves via ticket Status).
