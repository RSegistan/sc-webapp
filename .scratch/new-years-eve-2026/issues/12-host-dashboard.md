# Build the host dashboard and catering summary

Type: task
Status: resolved
Blocked by: 09, 10

Implement the dashboard in spec stories 29–41. Authenticate all reads and writes. Verify invitation management, approvals, attendance grouping, and catering through the signed-in host flow. Use the [implementation contract](../implementation.md) and project UI SDK instructions.

## Answer

The signed-in dashboard creates and replaces private links, reviews pending guest lists, and lets hosts edit or cancel responses after the guest cutoff. It lists the confirmed guests in each attendance group and counts guests attending both parts in both totals. The copy control fetches the current confirmed dinner headcount and named dietary notes before using the clipboard.

Browser tests covered link revocation, approval of the reviewed names, stale host edits, a late co-host edit, attendance groups, and current catering copies. The [dashboard screenshot](../verification/host-dashboard.png) uses sample guests and labels in place of private links.
