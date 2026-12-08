# Hosts can edit an invitation's seat allowance

Approved for implementation by the user's implement-spec request.

## Purpose

Hosts can change the total number of people an existing invitation covers without recreating the invitation. Seat allowance includes the invited person, as defined in `CONTEXT.md`.

## Host experience

Each invitation card offers an "Edit seat allowance" action. It opens a number field initialized to the current allowance, with Save and Cancel buttons. Cancel leaves the invitation unchanged. A successful save displays the updated allowance.

Hosts and co-hosts have the same editing permission. They may change allowances after the guest RSVP deadline. This does not reopen guest RSVP editing.

The feature edits one invitation at a time. Bulk editing is out of scope. Editing the people in an RSVP remains a separate existing action.

## Rules

- Preserve existing integer validation: 1 through 2,147,483,647. The minimum includes the invited person.
- Reject an allowance below the current RSVP's attending headcount, whether the RSVP is pending or confirmed. Explain that the host must edit the RSVP first.
- Invitations without an attending RSVP still have a minimum allowance of 1.
- An allowance-only change preserves the RSVP, its attending people, and its confirmation state. It does not itself change catering headcounts.
- Preserve the invitation's existing private link.
- Send no automatic notification. Hosts communicate changes themselves. Reopening an invitation shows the latest allowance.
- Reject stale host saves rather than overwriting a newer change. Ask the host to review the latest state before saving again.

## Guest submissions from an already-open invitation

Validate against the latest stored allowance when the guest submits. If the submitted headcount exceeds it, show the updated limit, preserve entered names, and ask the guest to adjust the list. Never automatically remove anyone. The rejected submission must not modify the stored RSVP.

An allowance change does not bypass the existing guest deadline or other RSVP validation. A successful guest change to the attending list continues to follow the existing confirmation rules.

## Concurrency

Allowance edits and RSVP writes must coordinate through the existing invitation locking and revision protections. Regardless of which concurrent write completes first, the stored RSVP headcount must not exceed the stored allowance. Host conflict handling must cover concurrent allowance changes and RSVP changes relevant to the edit.

## Acceptance examples

1. An invitation allows 4 people and has 2 confirmed attendees. Saving 5 updates the allowance and preserves those attendees and their confirmation.
2. An invitation has 3 attending people. Saving an allowance of 2 fails without modifying the invitation or RSVP. After a separate RSVP edit reduces the headcount to 2, an allowance of 2 can be saved.
3. Saving zero, a negative value, a fraction, or a value above the existing integer limit fails.
4. Two hosts edit from the same state. Once one saves, a conflicting stale save fails and asks the other host to review the new state.
5. A guest opened an invitation allowing 4 people. The host reduces it to 2 while the stored RSVP has at most 2 attendees. The guest submits 3 names, sees the updated limit of 2, and retains the entered names for correction. The stored RSVP remains unchanged.
6. A host changes the allowance after the RSVP deadline. The new allowance is visible when the invitation is reopened, but guest RSVP edits remain closed.
7. Canceling the editor makes no change, and saving an allowance sends no guest notification.

## Documentation

The existing glossary already defines seat allowance, invitation, and RSVP. These decisions add no new domain terms. They do not introduce an architectural trade-off that warrants an ADR.

See [map.md](map.md) for the interview decisions, implementation tickets, and verification results.
