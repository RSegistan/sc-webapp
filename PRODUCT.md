# Product

<!-- impeccable:product-schema 1 -->

> Written by the impeccable init step during the 2026-12-07 redesign prototype round. Every fact below is drawn from `.scratch/new-years-eve-2026/spec.md`, `CONTEXT.md`, and the resolved issues; the host did not sit an init interview for this file, so treat the sections as inferred from those approved records until the host confirms them.

## Platform

web

## Stack

Next.js App Router on Vercel, Neon Postgres, Drizzle, Better Auth (username plugin). Decided in `.scratch/new-years-eve-2026/issues/01-deployment-stack.md`. Prototypes in `.scratch/` are standalone HTML.

## Users

- **Guests** of one private New Year's Eve dinner and after-party in Panama City. They open a private invitation link on a phone, usually from a message thread, read the evening's details, and send one RSVP for their person or group.
- **Host and co-hosts**, signed in with their own accounts, who review RSVPs, approve guest lists, manage invitation links, and pass a dinner count with dietary notes to the caterer.

## Product Purpose

One event, one evening: Thursday, December 31, 2026. Catered dinner 7:30–11:00 p.m., after-party 11:00 p.m.–3:00 a.m. on January 1, 2027, Panama local time. Success is every invited group answering before the December 15 cutoff within its seat allowance, the host approving an accurate guest list, and the caterer receiving a current dinner headcount with named dietary notes.

## Positioning

A personal, formal invitation from a host to their guests, not an event platform. Each invitation is a private link with its own seat allowance and a host-approved guest list.

## Operating Context

- Guests reach the invitation from a forwarded private link; anyone holding the link shares the same invitation and RSVP.
- RSVP edits close for guests on December 15, 2026 at 11:59 p.m. (`America/Panama`); hosts can edit after the cutoff.
- The host copies a catering summary and sends it to the caterer whenever plans change.

## Capabilities and Constraints

- Terminology (see `CONTEXT.md`): Invitation, Seat allowance, RSVP, Confirmed RSVP, Pending RSVP, Catering summary. Host-side statuses: unanswered, pending, confirmed, declined, not approved.
- RSVP transitions are fixed by the spec table: first or revised attending response → pending; host approval → confirmed; names or headcount change on a confirmed RSVP → pending again; attendance-choice or dietary change with the same list keeps approval; decline or cancel → declined with zero attendees.
- Privacy: venue, directions, and invitation data are returned only for a valid current link. Saved dietary notes never return to the guest view; guests can keep or replace a saved answer without seeing it.
- Dinner guests answer a dietary question per attendee; after-party-only guests do not.
- Out of scope: multiple events, payments, ticketing.

## Brand Commitments

- Palette approved by the host: `#000` background, `#8A0A23` primary controls, `#680016` heading plates with `#E3D5BB` heading text, `#E3D5BB` regular text, `#E2E0DA` accent text. Full tokens are in [docs/design-system.md](docs/design-system.md).
- Typefaces: Fraunces for titles and headings, Inter for body text and controls, IBM Plex Mono for times, dates, and invitation links. These replace the earlier Lovers Quarrel and Luxurious Roman pairing with the Casa Sol design system. The host should reconfirm this change.
- Event copy approved by the host: "Formal evening attire"; "Bring whatever you'd like to drink. We will provide glassware, coolers, etc."; "Dinner will be catered."; guests may leave the party whenever they like.
- Resolved: headings no longer use `#8A0A23` text on `#000` (2.15:1). They sit on a `#680016` plate with `#E3D5BB` text (about 9:1).

## Evidence on Hand

- Visual reference: the Casa Sol design system, adapted in [docs/design-system.md](docs/design-system.md). The earlier prototype at `.scratch/new-years-eve-2026/prototype/invitation.html` is superseded for visuals.
- The confirmed venue and map link live in `.scratch/new-years-eve-2026/issues/03-invitation-details.md`; review artifacts use synthetic venue and guest data instead.
- No guest list, photography, or brand mark exists. Do not invent guests, endorsements, or menu details.

## Product Principles

1. The invitation reads as a formal invitation first and a form second, but the schedule and RSVP are never more than a glance away.
2. Privacy is part of the design: show only what a link holder is entitled to see.
3. Host screens answer "who still needs attention?" and "how many are coming to dinner?" before anything else.
4. Approval follows the guest list the host actually reviewed.

## Accessibility & Inclusion

Guests must be able to reach, correct, and submit the RSVP by keyboard and on a phone (spec stories 7–8). Text meets WCAG AA contrast. Headings use the crimson plate described in [docs/design-system.md](docs/design-system.md), and input borders use a 3:1 contrast color.
