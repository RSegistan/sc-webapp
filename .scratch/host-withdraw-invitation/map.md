# Host withdraw invitation

## Notes

- Spec: [spec.md](spec.md)
- ADR: `docs/adr/0001-withdrawal-orthogonal-to-rsvp-status.md`
- Glossary: `CONTEXT.md` (`Host`, `Withdrawn invitation`)
- Test seam: Playwright HTTP against `/host/api` and `/api/invitations/[token]`

## Decisions-so-far

- Soft withdraw/restore; orthogonal to RSVP status; same token on restore; mutations blocked while withdrawn; default list omits withdrawn.

## Fog

- None for implementation.

## Implementation

- Integration branch: `host-withdraw-invitation-integration`
- [01: Withdraw and restore API](issues/01-withdraw-restore-api.md)
- [02: Host dashboard withdraw UI](issues/02-host-dashboard-withdraw-ui.md)
