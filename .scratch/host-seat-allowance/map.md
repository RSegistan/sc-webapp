# Host seat allowance editing

## Notes

- Request: allow hosts to edit the seats available for a guest.
- Interview uses grill-with-docs, grilling, and domain-modeling.
- `CONTEXT.md` defines seat allowance as the total number of people an invitation covers, including the invited person.
- The existing glossary distinguishes seat allowance from the people named in an RSVP.
- Interview thread: http://localhost:50115/#thread=msg_01M9BM0WTPTHMBWM9TAD0SKD1B
- Hosts currently set allowance only when creating invitations. Validation accepts integers from 1 through 2,147,483,647 (`lib/rsvp.ts:148`).
- The allowance is the only headcount limit; there is no shared event capacity limit (`.scratch/new-years-eve-2026/issues/05-rsvp-changes-and-capacity.md:18`).
- Host and guest RSVP writes enforce the stored allowance. Changing names or headcount returns a confirmed RSVP to pending (`lib/rsvp.ts:27`, `lib/rsvp.ts:104`).
- Hosts and co-hosts share permissions and can edit RSVPs after the guest deadline (`.scratch/new-years-eve-2026/issues/06-host-dashboard.md:19`).
- RSVP writes use invitation row locks and revision checks. An allowance update will need compatible concurrency handling (`lib/rsvp.ts:195`).
- An open guest page retains its loaded allowance. Submission checks the latest value, but a validation error does not refresh that loaded allowance (`app/i/guest-rsvp.tsx:106`).

## Decisions-so-far

- Round 1: the host edits the invitation's seat allowance only. Existing RSVP editing remains a separate action.
- Round 1: edit one invitation at a time; bulk changes are out of scope.
- The user accepted the recommended answers with "Defaults".
- Continue the interview in chat at the user's request because they are on their phone. The Inbox questions were withdrawn.
- Existing glossary definitions already cover the settled terms and remain unchanged.
- Round 2: reject a reduction below the number of people in the current RSVP. The host must edit that RSVP first.
- Round 2: keep the minimum allowance at 1, including the invited person.
- Round 2: allowance-only edits preserve RSVP confirmation because they do not change the attending people.
- Round 2: hosts and co-hosts may edit allowances after the guest RSVP deadline. Guest editing still closes at the deadline.
- Round 2: send no automatic notification. Guests see the new allowance when reopening their invitation; hosts communicate changes themselves.
- Round 2: reject stale concurrent host saves and ask the second host to review the newer state.
- The user accepted all round 2 recommendations with "Defaults".
- Round 3: each invitation card offers an "Edit seat allowance" action with a number field and Save/Cancel buttons.
- Round 3: guest submissions check the latest allowance. If the submitted list exceeds it, show the updated limit, preserve entered names, and ask the guest to adjust. Never remove people automatically.
- The user accepted both round 3 recommendations with "Defaults".
- The agreed behavior is captured in [spec.md](spec.md). No new glossary term or architectural trade-off requires a glossary change or ADR.
- Ticket 01 is resolved by fast-forwarding `feat/01-host-seat-allowance-editor` (`726d9c7`) onto `host-seat-allowance-integration`. See [01](issues/01-host-seat-allowance-editor.md).
- Ticket 02 is resolved by fast-forwarding `feat/02-guest-allowance-changes` onto `host-seat-allowance-integration` at `877f4bc`. See [02](issues/02-guest-allowance-changes.md).

## Fog

- The user confirmed the spec by invoking implement-spec. No product questions remain.
- Pre-existing `@closed` host-dashboard co-host late-edit failure is outside this feature's acceptance; reproduced at ticket-01 tip `2098bb7`.

## Implementation

- Integration branch: `host-seat-allowance-integration` at `a983693`. Not merged to `main`.
- Existing workspace changes preserved separately in baseline commit `fb42efa`.
- [01: Host seat allowance editor](issues/01-host-seat-allowance-editor.md) is resolved.
- [02: Guest allowance changes](issues/02-guest-allowance-changes.md) is resolved.
- Review fixes are in `a983693`: guest copy asks them to adjust the list, sign-in rate limiting stays on, and seat-allowance bounds are shared. Seat-allowance e2e clears `rate_limit` before each test.
