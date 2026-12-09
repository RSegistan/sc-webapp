# Withdraw and restore API

Status: resolved
Type: task
Blocked by: none

## Scope

Implement withdraw and restore for invitations end-to-end at the HTTP seam in [the spec](../spec.md): schema (orthogonal soft withdrawal), domain behavior, host list filtering (default live-only + explicit withdrawn), host withdraw/restore actions, guest token GET/POST treating withdrawn as not found, and blocking replace-link / seat-allowance / RSVP save / review while withdrawn. Preserve RSVP rows and status on withdraw. Same token works after restore. No hard delete. No separate Admin role.

## Acceptance

Cover the API-facing user stories and testing decisions in the spec via Playwright request tests (prior art: `tests/seat-allowance.spec.ts`, `tests/rsvp-api.spec.ts`). Include auth failures, withdraw across RSVP states, list omission vs withdrawn include, guest 404 on GET/POST, mutation rejection while withdrawn, restore returning prior confirmed participation to live list/catering inputs, and idempotent/clear handling of double withdraw or restore-when-live.

## Workflow

Use the tdd skill. Confirm the assigned worktree is based on integration branch `host-withdraw-invitation-integration` before work; reset onto it if not. Merge that branch’s latest tip into your branch before reporting done. Commit implementation and tests. Record validation and commit SHAs in your report; parent resolves the ticket after merge. Do not implement host-dashboard UI controls; that is ticket 02.

## Answer

Merged `feat/01-withdraw-restore-api` into `host-withdraw-invitation-integration` by fast-forward. Integration HEAD is `15f992b` (`Add host withdraw and restore for invitations at the HTTP API.`). The change adds soft withdrawal schema/migration, host withdraw/restore actions, live-list filtering, guest 404 while withdrawn, mutation guards, and `tests/withdraw-restore-api.spec.ts`. The merge did not re-run those tests.

## Comments

Created from the ready-for-agent spec.
