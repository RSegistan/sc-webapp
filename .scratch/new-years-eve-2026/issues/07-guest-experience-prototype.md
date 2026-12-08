# Invitation and RSVP prototype

Type: prototype
Status: resolved
Blocked by: 02, 03, 04, 05

## Question

Can guests reading on a phone quickly find the venue, dress code, drinks instructions, and the two parts of the schedule, then understand their seat count and RSVP?

Review a rough mobile-first prototype using the invitation palette in the [Wayfinder map](../map.md). Walk through a first RSVP and the agreed response-change flow. Check that the overnight schedule and optional party departure time read naturally.

## Prototype

Open the [interactive HTML prototype](../prototype/invitation.html) or look at the [phone preview](../prototype/invitation-preview.png). The sample invitation covers two guests. The preview controls let you start with a blank RSVP, open a confirmed RSVP, or show the invitation after the deadline.

Try editing the same group's attendance, then edit a guest name. The attendance change retains approval. The guest-name change returns the RSVP to pending. Sample venue and guest details are used in the preview.

The [UI Taste evidence](../prototype/ui-taste/visual-evidence.json) records the phone and desktop layout checks, the RSVP walkthrough, and the remaining heading contrast issue.

## Answer

The host approved the interactive prototype in chat as the implementation reference for the invitation layout and RSVP flow. Use the real venue and instructions from [Invitation details](03-invitation-details.md) in the deployed invitation.

The UI Taste pass verified the phone and desktop layouts and the RSVP flow through validation, approval, edits, cancellation, and the guest cutoff. The approved burgundy headings measure 2.15:1 contrast on the black background. [Verification details](../prototype/ui-taste/visual-evidence.json)
