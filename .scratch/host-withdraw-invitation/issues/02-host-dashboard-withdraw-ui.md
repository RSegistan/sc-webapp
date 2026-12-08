# Host dashboard withdraw UI

Status: resolved
Type: task
Blocked by: 01

## Scope

Expose withdraw, withdrawn/history viewing, and restore on the host dashboard using the API from ticket 01 and [the spec](../spec.md). Main list shows live invitations only. Withdrawn invitations are reachable via an explicit withdrawn/history filter or equivalent. While viewing withdrawn items, offer restore; do not offer replace-link, seat-allowance, RSVP edit, or review on withdrawn invitations. Use domain language (withdraw / restore), not delete. Read the ui-sdk skill and required local docs before using UI SDK.

## Acceptance

Hosts can withdraw from a live invitation card, switch to withdrawn/history, and restore. Live list and catering-driving UI omit withdrawn invitations. No automatic notifications. UI-only ticket: rely on ticket 01 API tests for rule coverage; add only thin UI coverage if needed for discoverability, without expanding beyond the agreed HTTP test seam for acceptance of domain rules.

## Workflow

Use the tdd skill. Confirm the assigned worktree is based on integration branch `host-withdraw-invitation-integration` after ticket 01 is merged; reset onto it if not. Merge that branch’s latest tip into your branch before reporting done. Commit implementation (and any thin UI tests). Record validation and commit SHAs in your report; parent resolves the ticket after merge.

## Answer

Merged `feat/02-host-dashboard-withdraw-ui` into `host-withdraw-invitation-integration` by fast-forward. Integration HEAD is `0dd5ff1` (`Expose withdraw, withdrawn history, and restore on the host dashboard.`). The change adds withdraw/restore controls and a withdrawn/history view on the host dashboard, plus thin UI coverage in `tests/host-dashboard.spec.ts`. The merge did not re-run those tests.

## Comments

Blocked until 01 is resolved.
