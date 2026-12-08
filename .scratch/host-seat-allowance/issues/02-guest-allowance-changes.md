# Preserve guest input when the seat allowance changes

Status: ready-for-agent
Type: task
Blocked by: 01

## Scope

Implement the already-open guest invitation behavior in [the spec](../spec.md). Validate against the latest allowance, expose the current limit on an over-limit response, update the guest's displayed limit, and preserve entered names for correction. Rejected writes leave the stored RSVP unchanged. Keep deadline enforcement and existing RSVP validation.

## Acceptance

Cover spec example 5 with a guest UI test and appropriate API validation. Exercise a reduction while the form is open, confirm entered people are not removed, correct the list and submit successfully. Ensure the host editor from ticket 01 still works and race handling preserves the stored headcount invariant.

## Workflow

Use the tdd skill. Confirm the assigned worktree includes integration branch `host-seat-allowance-integration` before work. Merge its latest tip into your branch before reporting done. Commit implementation and tests. Record validation and commit in your report; parent resolves the ticket after merge.

## Comments

Depends on the host mutation and concurrency contract established by ticket 01.
