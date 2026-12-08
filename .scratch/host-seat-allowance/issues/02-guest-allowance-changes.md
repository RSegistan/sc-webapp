# Preserve guest input when the seat allowance changes

Status: resolved
Type: task
Blocked by: 01

## Scope

Implement the already-open guest invitation behavior in [the spec](../spec.md). Validate against the latest allowance, expose the current limit on an over-limit response, update the guest's displayed limit, and preserve entered names for correction. Rejected writes leave the stored RSVP unchanged. Keep deadline enforcement and existing RSVP validation.

## Acceptance

Cover spec example 5 with a guest UI test and appropriate API validation. Exercise a reduction while the form is open, confirm entered people are not removed, correct the list and submit successfully. Ensure the host editor from ticket 01 still works and race handling preserves the stored headcount invariant.

## Workflow

Use the tdd skill. Confirm the assigned worktree includes integration branch `host-seat-allowance-integration` before work. Merge its latest tip into your branch before reporting done. Commit implementation and tests. Record validation and commit in your report; parent resolves the ticket after merge.

## Answer

Merged `feat/02-guest-allowance-changes` into `host-seat-allowance-integration` by fast-forward. Integration HEAD is `877f4bc`. Over-limit guest RSVPs return `{ error, seatAllowance }` without writing; the guest UI updates the shown limit, keeps entered names, and asks the guest to shorten the list. Default e2e suite: 30 passed, 4 skipped. Known pre-existing failure: `@closed` host-dashboard co-host late-edit test, reproduced at base `2098bb7`.

## Comments

Depends on the host mutation and concurrency contract established by ticket 01.
