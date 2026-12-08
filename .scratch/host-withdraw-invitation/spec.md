# Hosts can withdraw and restore invitations

Status: ready-for-agent

## Problem Statement

Hosts sometimes need to retire an invitation from the event without destroying its history — for example after a mistaken invite, a guest who should no longer have access, or a duplicate that should stop counting. Today they can only rotate the private link (access changes, invitation stays live) or force a decline (RSVP changes, invitation stays live). There is no way to remove an invitation from live attendance and catering while keeping the option to bring it back.

## Solution

Hosts can withdraw any invitation. A withdrawn invitation’s private link stops working, it disappears from the main host list and from attendance/catering counts, and hosts can only view it in a withdrawn/history view or restore it. Restore returns the invitation to the event with the same private link and prior RSVP state. Withdrawal is soft retention only (no hard delete) and is orthogonal to RSVP status, per ADR 0001.

## User Stories

1. As a host, I want to withdraw an unanswered invitation, so that its private link no longer grants access to the event.
2. As a host, I want to withdraw an invitation with a pending RSVP, so that it stops awaiting review and no longer appears in live planning.
3. As a host, I want to withdraw an invitation with a confirmed RSVP, so that those guests stop counting toward attendance and the catering summary.
4. As a host, I want to withdraw a declined invitation, so that it leaves the active invitation list without requiring me to recreate workflow elsewhere.
5. As a host, I want to withdraw an invitation marked not-approved, so that retired invitations are handled the same way regardless of RSVP state.
6. As a host, I want withdrawal available in every RSVP state, so that I do not hit artificial blocks when cleaning up the list.
7. As a co-host, I want the same withdraw and restore permissions as any other host, so that shared event management stays consistent.
8. As a host, I want withdrawn invitations omitted from the default invitation list, so that the active list stays focused on live invitations.
9. As a host, I want a way to list withdrawn invitations, so that I can find history and restore when needed.
10. As a host, I want to restore a withdrawn invitation, so that a mistaken withdrawal can be undone without recreating the invite.
11. As a host, I want the same private link to work again after restore, so that guests do not need a new URL unless I choose to rotate it.
12. As a host, I want a restored invitation’s prior RSVP state to return to live counts, so that confirmed or pending answers are not lost by withdrawal.
13. As a host, I want a restored confirmed dinner RSVP to reappear in the catering summary, so that headcount and dietary notes are correct again.
14. As a host, I want withdrawal to drop the invitation from dinner/party/both attendance counts immediately, so that planning numbers stay accurate.
15. As a guest with a withdrawn invitation’s token, I want GET access to fail as not found, so that event details are not disclosed.
16. As a guest with a withdrawn invitation’s token, I want POST/RSVP submit to fail as not found without writing, so that a tab left open cannot update a retired invitation.
17. As a guest, I want an old rotated token to keep failing as not found after withdrawal, so that no prior link revives access.
18. As a host, I want replace-link rejected while an invitation is withdrawn, so that I only manage links for live invitations.
19. As a host, I want seat-allowance changes rejected while an invitation is withdrawn, so that I do not edit retired invitations.
20. As a host, I want RSVP save/review rejected while an invitation is withdrawn, so that approval and edits only apply to live invitations.
21. As a host, I want create, list, and other live-invitation actions unchanged for invitations that are not withdrawn, so that withdrawal does not disturb the rest of the dashboard.
22. As a host, I want withdraw to require authentication, so that anonymous callers cannot retire invitations.
23. As a host, I want restore to require authentication, so that anonymous callers cannot revive invitations.
24. As a host, I want withdraw on an unknown or foreign invitation id to fail safely, so that errors do not leak other data.
25. As a host, I want restore on an invitation that is not withdrawn to fail clearly or no-op safely, so that mistaken restore calls are unambiguous.
26. As a host, I want withdraw on an already withdrawn invitation to fail clearly or no-op safely, so that repeated withdraw calls are unambiguous.
27. As a host, I want withdrawal to preserve the stored RSVP and attendee rows, so that restore can return the prior answer.
28. As a host, I want withdrawal not to rewrite RSVP status into a new “withdrawn” status, so that pending/confirmed/declined meaning stays intact (ADR 0001).
29. As a host, I want no hard-delete/purge in this feature, so that invitation history remains recoverable by restore.
30. As a host, I want no automatic guest notification when I withdraw or restore, so that I control how I communicate changes.
31. As a host editing the dashboard after another host withdraws an invitation, I want the default list refresh to omit that invitation, so that co-hosts see the same live set.
32. As a host, I want concurrent withdraw and guest submit to end with the invitation withdrawn and no successful guest write after withdrawal, so that retirement wins cleanly.
33. As a host, I want concurrent restore and guest access to allow the guest again only after restore succeeds, so that access tracks live state.
34. As a host, I want stale or invalid withdraw/restore payloads rejected without changing invitation state, so that bad requests are safe.
35. As a host, I want the guest deadline rules irrelevant to withdraw/restore themselves, so that I can retire or restore invitations after guests can no longer edit.
36. As a host, I want replace-link after restore to keep working as today, so that I can mint a new link once the invitation is live again.
37. As a host, I want withdrawn invitations excluded from catering copy/summary inputs derived from the live list, so that copied catering text cannot include retired guests.
38. As an unauthenticated caller, I want host withdraw/restore endpoints to return unauthorized, so that session gating matches other host actions.

## Implementation Decisions

- Extend the existing host invitation management surface (`/host/api` actions and list) and the existing guest invitation lookup by token. Do not add a parallel admin API or role.
- Represent withdrawal as a fact orthogonal to RSVP status (for example a withdrawal timestamp), not as a new invitation status value. See ADR 0001.
- Default `GET /host/api` (or equivalent list) returns only live invitations. Withdrawn invitations are available only through an explicit include/filter for withdrawn/history.
- Host list payloads used for attendance and catering must omit withdrawn invitations so existing client-side catering summary logic stays correct without special-casing RSVP status.
- Add host actions to withdraw and restore by invitation id. Authenticate like other host mutations (signed-in host session, same origin/JSON rules as today).
- While withdrawn: reject replace-link, set-seat-allowance, host RSVP save, and review. Allow list-with-withdrawn (or dedicated history read) and restore only.
- Guest token GET/POST treat withdrawn invitations like missing tokens: not found / no event disclosure / no RSVP write.
- Restore clears withdrawal and re-exposes the same token; it does not rotate the link and does not alter stored RSVP/attendees/status by itself.
- Schema: add soft-withdrawal storage on invitations (no hard delete). Migration required. No purge endpoint.
- Use domain language in UI/API-facing errors where practical: withdraw / withdrawn / restore — avoid “delete” and “soft delete” in product copy.
- Host dashboard should hide withdrawn invitations from the main list and expose history/restore via a withdrawn filter or equivalent; UI may consume the list filter without a second backend model.
- No new notification, email, or messaging integration.
- Glossary terms already recorded in `CONTEXT.md` (`Host`, `Withdrawn invitation`); ADR 0001 already records orthogonality.

## Testing Decisions

- Good tests assert external behavior only: HTTP status, response shape guests/hosts can observe, persistence visible through those APIs, and that catering/attendance-driving list data excludes withdrawn invitations. Do not assert column names, internal helpers, or UI implementation details beyond what the API guarantees for this seam.
- Single seam: Playwright request-level tests against `/host/api` and `/api/invitations/[token]`, following prior art in `tests/seat-allowance.spec.ts`, `tests/rsvp-api.spec.ts`, and host auth patterns in those files (sign-in via username, rate-limit reset where needed).
- Cover at least: withdraw removes guest access; restore restores same token and prior confirmed catering participation; default list omits withdrawn; explicit withdrawn listing returns them; host mutations while withdrawn fail; unauthenticated withdraw/restore fail; withdraw allowed across RSVP states; guest submit after withdraw does not change stored RSVP.
- Prefer one new spec file (or clearly named additions) at this HTTP seam rather than unit tests of the domain module.
- Host dashboard click-path UI is out of this test seam; API coverage is sufficient for acceptance of the rules above.

## Out of Scope

- Hard delete / purge of invitations or RSVPs
- A separate Admin role or permission model
- Automatic guest notifications on withdraw or restore
- Changing replace-link, seat-allowance, or RSVP review behavior for live invitations
- Bulk withdraw/restore
- Reworking invitation status enum into a broader lifecycle model beyond orthogonal withdrawal
- Email/SMS delivery of invitation links
- Audit log UI beyond being able to list withdrawn invitations for restore
- Playwright host-dashboard UI coverage for the withdraw control and history filter

## Further Notes

- Confirmed in grilling: soft retention; same token on restore; mutations blocked while withdrawn; all RSVP states withdrawable; catering/attendance drop immediately; guest in-flight submit fails as not found.
- Domain vocabulary: prefer **withdraw** / **Withdrawn invitation** / **restore**; avoid deleted, soft-deleted, revoked (revoked remains associated with link rotation).
- Related docs: `CONTEXT.md`, `docs/adr/0001-withdrawal-orthogonal-to-rsvp-status.md`.
