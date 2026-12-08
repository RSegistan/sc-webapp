# New Year's Eve invitation and RSVP

Status: resolved

## Problem Statement

I'm hosting a catered dinner and after-party on December 31, 2026. I need guests to find the event details, respond within the seats I offered them, and tell me about food allergies or dietary restrictions. My co-hosts and I need a current guest list, control over approvals and changes, and a dinner count we can send to the caterer.

## Solution

Create a mobile-first invitation for this event. Each person or group receives a private link to the event details and one RSVP. A signed-in dashboard lets the host and co-hosts manage links, approve RSVPs, see who's coming to dinner or the after-party, and copy the current catering summary.

## User Stories

1. As a guest, I want to open my private invitation link without creating an account, so that I can respond as soon as I receive it.
2. As a guest, I want a link forwarded within my group to open the same invitation, so that our group shares one RSVP and seat allowance.
3. As a guest, I want to see the venue and directions on my invitation, so that I can find the event.
4. As a guest, I want to see the event date and the dinner and after-party hours, so that I know when to arrive.
5. As an after-party guest, I want to see that the party ends on January 1 and that I can leave earlier, so that I can plan my night.
6. As a guest, I want to see the dress code and drinks instructions, so that I know what to wear and bring.
7. As a guest, I want to find the event details and reach the RSVP on my phone, so that I can respond directly from the link I received.
8. As a guest using a keyboard, I want to reach the RSVP, correct invalid inputs, and submit, so that I can respond without a mouse.
9. As a guest, I want to see my invitation's seat allowance, so that I know how many people it covers.
10. As a guest with a two-seat invitation, I want to RSVP for one person if my companion can't attend, so that the host gets an accurate count.
11. As a guest, I want to know when my response exceeds my seat allowance, so that I can remove the extra names and submit a valid RSVP.
12. As a guest responding for a group, I want to choose dinner only, after-party only, or both for the group, so that the host knows which parts we plan to attend.
13. As a guest responding for a group, I want to enter each attendee's full name, so that the host knows who will arrive.
14. As a dinner guest, I want to record each attendee's food allergies or dietary restrictions, so that the host can pass the right details to the caterer.
15. As an after-party-only guest, I want to respond without answering dinner dietary questions, so that I only provide the information the host needs.
16. As a guest whose group can't attend, I want to decline the whole invitation, so that the host knows we've replied.
17. As a guest who sent an attending RSVP, I want to see that it's pending approval, so that I know the host still needs to review it.
18. As a guest reopening my invitation, I want to see my RSVP status, attendance choice, and attendee names, so that I can verify my group's response.
19. As a dinner guest, I want saved dietary notes to stay in the host dashboard, so that someone who opens a forwarded link can't read them.
20. As a dinner guest editing my RSVP, I want to keep or replace a saved dietary answer, so that I can correct it without seeing previously saved notes.
21. As a guest, I want to edit or cancel my RSVP before the deadline, so that the host knows when my plans change.
22. As a guest whose RSVP wasn't approved, I want to revise and resubmit before the deadline, so that the host can review the updated response.
23. As a confirmed guest, I want to switch between dinner and the after-party with the same guest list, so that I can change my plans and keep my approval.
24. As a confirmed dinner guest, I want dietary corrections to preserve my approval, so that the host gets the right information without reviewing my group again.
25. As a guest who changes the names or headcount on a confirmed RSVP, I want to see it return to pending, so that I know the revised guest list still needs approval.
26. As a guest reopening the link after the RSVP cutoff, I want to see my saved response, so that I can still check the plan.
27. As a host, I want a username and password of my own, so that I can manage RSVPs privately.
28. As a co-host, I want a separate account set up before invitations go out, so that I can review responses without sharing credentials.
29. As a host, I want to create an invitation with a seat allowance and copy its link, so that I can send it to a person or group.
30. As a host, I want to replace an invitation link that was shared too widely, so that the old link loses access and the group's RSVP stays intact.
31. As a host, I want a list of unanswered, pending, confirmed, declined, and not-approved invitations, so that I know who has replied and who needs attention.
32. As a co-host, I want to see the attendance choice, names, and dietary answers on a response, so that I have what I need to review it.
33. As a host, I want approval to apply to the guest list I reviewed, so that a concurrent edit cannot confirm different people.
34. As a host, I want to mark an RSVP as not approved, so that guests can see my decision when they reopen the link.
35. As a host, I want to edit or cancel an RSVP after the guest cutoff, so that I can handle late changes.
36. As a host, I want revised names or headcounts to need explicit approval even after a host edit, so that the confirmed list reflects who was reviewed.
37. As a co-host, I want confirmed guests grouped by dinner only, after-party only, and both, so that I know who will attend each part.
38. As a host, I want each guest attending both parts counted once in each headcount, so that dinner and after-party totals are accurate.
39. As a host, I want a declined or cancelled RSVP to leave the headcounts immediately, so that my numbers reflect who's still coming.
40. As a host, I want to copy the confirmed dinner headcount and named dietary notes, so that I can share the information with the caterer.
41. As a host, I want to copy an updated catering summary after plans change, so that the caterer can get the latest dinner list.
42. As the person deploying the app, I want isolated preview and test data and reviewed migrations, so that I can verify changes before they affect real invitations.

## Implementation Decisions

- Deploy one Next.js App Router app on Vercel's Node.js runtime. Use Neon Postgres, Drizzle ORM and Drizzle Kit, and the WebSocket-based Neon driver for transactions. Keep development, preview, and test data separate from production. Review and apply schema migrations as a release step.
- Use React 19 or newer with `@ui-sdk/react` and `@ui-sdk/core`. Follow the [UI SDK setup](#ui-sdk-setup) for installation, global styles, and agent guidance.
- Use Better Auth with the username plugin and Drizzle adapter. Create a separate account for the host and each co-host during setup. Keep accounts and sessions in Postgres. Require an authorized host session for every dashboard read, edit, approval, and catering summary.
- Keep an invitation's identity independent of its private link. Create invitations with a seat allowance. Validate the current link on the server before returning venue, directions, or invitation-specific data. Replacing a link preserves the invitation and its RSVP and revokes the previous link.
- Render Thursday, December 31, 2026 in Panama local time. Catered dinner runs from 7:30 to 11:00 p.m. The after-party runs from 11:00 p.m. to 3:00 a.m. on January 1, 2027, with departures at each guest's discretion. Show the confirmed venue and directions, “Formal evening attire,” and “Bring whatever you'd like to drink. We will provide glassware, coolers, etc.”
- Follow the approved invitation layout. Use Lovers Quarrel for titles and Luxurious Roman for regular text. Use `#000` for the background, `#8A0A23` for headings and primary controls, `#E3D5BB` for regular text, and `#E2E0DA` for accent text.
- Keep one RSVP per invitation. Store the shared attendance choice, one full name per attendee, and each dinner guest's dietary answer. Collect a note when that guest reports a restriction or allergy. Accept up to the seat allowance, with zero attendees for a decline. Enforce the allowance server-side.
- Accept guest submissions, edits, and cancellations before December 15, 2026 at 11:59 p.m. in `America/Panama`. After the cutoff the guest view is read-only. Return the current status, attendance choice, and names to the invitation holder. Keep saved dietary notes in the host dashboard and let guests retain or replace an answer when editing.
- Use the following RSVP transitions for both guest and host edits. Apply the guest cutoff only to guest actions.

  | Action | Result |
  | --- | --- |
  | First attending response, or revised attending response after decline or not approved | Pending RSVP |
  | Host approves the pending guest list | Confirmed RSVP |
  | Host marks the RSVP as not approved | The guest sees that decision and may revise before the cutoff |
  | Names or headcount change on a confirmed RSVP | Pending again and removed from confirmed headcounts until approved |
  | Attendance choice or dietary details change with the same guest list | Approval stays in effect and attendance totals reflect the new choice |
  | Whole invitation is declined or cancelled | Declined with zero attendees immediately |

- Apply RSVP edits and approval decisions transactionally. Make approval conditional on the reviewed guest list so a simultaneous edit cannot confirm a different list.
- Give hosts a single dashboard for all invitation and RSVP statuses. Keep host edit and cancel controls available after the guest cutoff. Group confirmed guests into dinner only, after-party only, and both. Sum dinner only plus both for dinner, and after-party only plus both for the party.
- Build the catering summary from the current confirmed dinner guests. Include the headcount and a name beside each dietary note. A host can copy it again whenever plans change.

## Testing Decisions

- Run the project's production build after setting up UI SDK. It must compile with the global styles in place.
- Run the app against an isolated database of sample data. Test through the guest invitation and the signed-in host dashboard. Exercise the invitation, RSVP, host authorization, approval, totals, and catering summary through those entry points.
- Assert visible results and server-enforced outcomes, such as access being revoked, a response staying pending, or the headcount changing. Use public app requests for rejection cases that the form itself prevents. Keep assertions focused on the app contract and observable state.
- Check that missing, invalid, and replaced links cannot return private event or guest data, that a replacement preserves the response, and that the guest view cannot expose the host-only dietary note.
- Check that a two-seat invitation accepts one or two attendees and rejects a third without changing the saved response. Cover required dietary answers for dinner and an after-party-only response without dietary answers.
- Exercise host approval, an attendance-only edit, a guest-name edit that returns to pending, stale approval rejection, and cancellation. Check the cutoff from both guest and host views, including after-cutoff host edits.
- Verify that a pending RSVP contributes zero confirmed guests. Two confirmed guests attending both parts add two to each headcount. Check that the catering summary reflects the latest confirmed dinner guests. Read the result as a host or co-host and verify that guest access cannot reach the dashboard.
- Exercise the guest form at phone and desktop widths, including keyboard navigation and recovery after invalid input. The [prototype walkthrough](prototype/ui-taste/visual-evidence.json) is the reference for these flows.

## Out of Scope

- Multiple events and a general-purpose event platform.
- Payments and ticket sales.

## Further Notes

- The [Wayfinder map](map.md) indexes the approved decisions. The [project glossary](../../CONTEXT.md) defines the event terms.
- The [approved interactive prototype](prototype/invitation.html) is the layout and interaction reference. The live event uses the confirmed address and map link in [Invitation details](issues/03-invitation-details.md).
- The approved burgundy heading text measures 2.15:1 contrast on the black background. See the [visual verification](prototype/ui-taste/visual-evidence.json).
- See [Deployment stack](issues/01-deployment-stack.md) and the [deployment research](research/deployment-stack.md) for environment isolation, migrations, and auth setup.
- The implementation is on `nye-2026-integration`. See [release and verification](issues/13-release-and-verification.md) for the local test results and review fixes.

### UI SDK setup

1. Install `@ui-sdk/react` and `@ui-sdk/core` with the project's package manager. If its release-age policy blocks installation, stop and ask the project owner before changing the policy.
2. Load the default styles once at the app entry. This project uses Tailwind CSS, so start the global stylesheet with these imports in order.

   ```css
   @import "@ui-sdk/core/layer.css";
   @import "tailwindcss";
   @import "@ui-sdk/core/web.css" layer(components);
   ```

   Without Tailwind, use `import "@ui-sdk/core/web.css"` once at the app entry.
3. In `AGENTS.md`, direct agents to follow the `ui-sdk` skill when installed and to read `node_modules/@ui-sdk/react/docs/llms.txt` before using UI SDK. For new components, also search `core.md` by heading and read `rendering.md` in the same directory.
4. Install the project skill with `npx skills@latest add vercel-labs/ui --skill ui-sdk`.
5. Run the project's production build and verify that it passes.
