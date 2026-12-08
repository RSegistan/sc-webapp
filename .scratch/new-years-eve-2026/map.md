# New Year's Eve invitation and RSVP

Label: wayfinder:map

## Destination

An implementation-ready plan for a single-event web app for the December 31, 2026 New Year's Eve dinner and after-party. Guests can see the invitation, check seat availability, and RSVP with allergy information. The host can see guest details and who plans to attend each part of the evening.

The [implementation spec](spec.md) collects the agreed behavior and acceptance checks for the build.

## Notes

- Dinner is catered and runs 7:30–11:00 p.m. on December 31. The after-party starts at 11:00 p.m. and ends at 3:00 a.m. on January 1, 2027. Guests can leave the party whenever they like.
- The invitation includes the date, location, dress code, what to bring, and the schedule. Use the host's “bring your own buzz” wording as the starting point for drinks copy.
- The formal invitation uses `#000` for the background, `#8A0A23` for headings and primary controls, `#E3D5BB` for regular text, and `#E2E0DA` for accent text.
- Use Lovers Quarrel for invitation titles and Luxurious Roman for regular text. [Lovers Quarrel](https://fonts.google.com/specimen/Lovers+Quarrel?preview.script=Latn) · [Luxurious Roman](https://fonts.google.com/specimen/Luxurious+Roman?preview.script=Latn)
- The private host dashboard groups guests by dinner only, after-party only, and both. It shows the details guests provided, including allergies.
- Start deployment research with Next.js, Neon Postgres, and Drizzle. Prioritize a short setup and few services.
- Follow the local Wayfinding tracker conventions. Use the grilling and domain-modeling skills for host decisions, and the prototype skill to review the guest experience.
- Set up UI SDK and verify the Next.js build as part of this map.

## Decisions so far

- [Deployment stack](issues/01-deployment-stack.md). One Next.js app on Vercel with Neon Postgres, Drizzle, and host-only sign-in.
- [Guest access and seat availability](issues/02-guest-access-and-seat-availability.md). Private links can be forwarded, and guests see the seat allowance for their invitation.
- [Invitation details](issues/03-invitation-details.md). Venue and directions, Panama local time, formal evening attire, and bring-your-own drinks.
- [RSVP details for each guest](issues/04-rsvp-details.md). One attendance choice or decline per invitation, with full names and dinner dietary details for individual guests.
- [RSVP changes and capacity](issues/05-rsvp-changes-and-capacity.md). December 15 cutoff, invitation seat allowances, and host approval for the guest list.
- [Host dashboard and catering handoff](issues/06-host-dashboard.md). Setup-created accounts, RSVP review and edits, invitation link management, and a current catering summary.
- [Invitation and RSVP prototype](issues/07-guest-experience-prototype.md). Approved reference for the invitation layout and guest RSVP flow.
- [UI SDK setup](issues/08-ui-sdk-setup.md). Installed the packages and project skill in the Next.js starter and verified the production build.
- [Persist private invitations and RSVPs](issues/09-rsvp-persistence.md). Transactional invitations, guest responses, and host reviews, with verified link revocation and dietary privacy.
- [Set up host and co-host sign-in](issues/10-host-sign-in.md). Separate username accounts, verified host sessions, and closed public enrollment.
- [Build the invitation and guest RSVP flow](issues/11-guest-invitation.md). Implemented the approved layout and verified the guest form at phone and desktop widths.
- [Build the host dashboard and catering summary](issues/12-host-dashboard.md). Private invitation management, named attendance groups, and the current confirmed dinner summary.
- [Verify the guest and host flows against isolated Postgres](issues/13-release-and-verification.md). Verified the app, reviewed migrations, and documented the Vercel and Neon setup.

## Not yet specified

## Out of scope

- Multiple events and a general-purpose event platform. This app is for the 2026 dinner and after-party.
- Payments and ticket sales.
