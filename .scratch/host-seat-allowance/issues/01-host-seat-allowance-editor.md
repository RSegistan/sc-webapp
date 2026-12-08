# Host seat allowance editor

Status: claimed
Type: task
Blocked by: none

## Scope

Implement the host experience, rules, and concurrency requirements in [the spec](../spec.md), including a typed host API action and invitation-card editor. Preserve existing RSVP editing and confirmation behavior. Coordinate allowance writes with RSVP writes so concurrent saves cannot violate the allowance. Reject stale host edits.

## Acceptance

Cover spec examples 1 through 4, 6, and 7 through meaningful API and UI tests. Verify authorization, integer bounds, RSVP headcount guard, confirmation and link preservation, revisions, and Save/Cancel. Use the existing test setup and UI conventions; read the UI SDK skill and its required local documentation before using it. Do not implement guest error recovery here; that is ticket 02.

## Workflow

Use the tdd skill. Confirm the assigned worktree includes integration branch `host-seat-allowance-integration` before work. Merge its latest tip into your branch before reporting done. Commit implementation and tests. Record validation and commit in your report; parent resolves the ticket after merge.

## Comments

Created from the approved interview spec. Existing app changes are preserved in baseline `fb42efa`.
