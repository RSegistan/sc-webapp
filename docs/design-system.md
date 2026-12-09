# Design system

The visual reference for the guest invitation and the host screens. It adapts the Casa Sol design system to this app. Event copy, venue details, and guest rules stay in [PRODUCT.md](../PRODUCT.md) and [CONTEXT.md](../CONTEXT.md).

## Source of truth

The tokens live in `app/globals.css` under `@theme`. Each token becomes a Tailwind utility:

- Colors: `bg-surface-container-lowest`, `text-on-surface`, `border-outline`
- Type: `font-display`, `text-headline-md`, `font-mono text-mono-sm`
- Spacing: `p-gutter-md`, `gap-section`, `px-page-margin`
- Layout: `max-w-editorial` (1040px), `max-w-dashboard` (1120px)
- Motion: `duration-state-change`, `ease-state-change`

Reusable component classes live in `app/ui/classes.ts`. Use those strings for buttons, fields, badges, cards, and heading plates instead of writing new one-off styles.

## Overview

The interface is a dark, editorial invitation. Pure black (`#000000`) is the canvas. Deep charcoal cards (`#0E0B0C`) and hairline borders (`#342F30`) separate content. Crisp 4px corners and flat surfaces replace shadows. Serif display type carries titles and headings. Sans-serif type carries body text and controls. Monospace type carries times, dates, and invite links.

## Colors

| Token | Hex | Use |
| --- | --- | --- |
| `background`, `surface` | `#000000` | Page canvas |
| `surface-container-lowest` | `#0E0B0C` | Cards |
| `surface-container` | `#1F1A1B` | Status panels, status messages |
| `surface-container-high` | `#2A2425` | Selected choices |
| `primary` | `#8A0A23` | Primary button fill |
| `primary-container` | `#680016` | Heading plates |
| `on-primary` / `on-primary-container` | `#E3D5BB` | Text on crimson |
| `secondary` | `#F45E68` | Times and small accents |
| `on-surface` | `#E3D5BB` | Body text |
| `on-surface-variant` | `#E2E0DA` | Secondary text, labels |
| `outline` | `#7C7576` | Input and button borders |
| `outline-variant` | `#342F30` | Decorative dividers |
| `success-container`, `warning-container`, `error-container` | `#003734`, `#370E01`, `#410002` | Status badges and alerts |

Status tones: confirmed uses success, pending uses warning, declined and not approved use error, and unanswered uses neutral.

## Typography

| Role | Family | Size / line height | Weight |
| --- | --- | --- | --- |
| `display-lg` (`text-display-lg`, mobile `text-display-lg-mobile`) | Fraunces | 52 / 58 px (32 / 38 px) | 600 |
| `headline-lg` (mobile `text-headline-lg-mobile`) | Fraunces | 36 / 42 px (28 / 34 px) | 600 |
| `headline-md` | Fraunces | 24 / 30 px | 500 |
| `headline-sm` | Fraunces | 20 / 26 px | 500 |
| `title-md` | Inter | 16 / 24 px | 600 |
| `body-lg` / `body-md` | Inter | 16 / 26 px, 14 / 22 px | 400 |
| `label-lg` / `label-sm` | Inter | 14 / 20 px, 12 / 16 px | 600, 500 |
| `mono-md` / `mono-sm` | IBM Plex Mono | 13 / 18 px, 12 / 16 px | 500 |

Fonts load through `next/font/google` in `app/layout.tsx`. Next.js self-hosts them at build time, so the app makes no runtime request to Google Fonts. Use `tabular-nums` for headcounts, times, and dates.

## Layout and spacing

- Editorial pages (guest invitation, sign-in) use `max-w-editorial`. The host dashboard uses `max-w-dashboard`.
- Page margins are 16px on mobile and 24px on desktop (`px-page-margin` or `px-gutter-md`).
- Section rhythm uses `gap-section` (48px). Within a card, use `gap-gutter-md` or `gap-gutter-lg`.
- The guest schedule is two cards in a two-column grid from `md`. Everything stacks on mobile (390px).
- Check every screen at 390px wide: the page must not scroll sideways.

## Elevation, shape, and motion

- Depth comes from stepping between surface tones and 1px borders. Do not add drop shadows.
- Corners are 4px (`rounded`). Status badges use 2px (`rounded-sm`). Do not use pill shapes.
- State changes (hover, selection) take 120ms with `ease-out`. Surface changes take 220ms with `cubic-bezier(0.2, 0, 0, 1)`.
- Animate color, opacity, and transform only. The page honors `prefers-reduced-motion` for smooth scrolling.

## Components

- **Button**: `buttonPrimary` for the main action, `buttonSecondary` for other actions, `buttonQuiet` for low-emphasis actions such as "Discard changes". Every button is at least 44px tall.
- **Field**: `fieldLabel` wraps a label with its input, using `fieldInput`. Borders use `outline`, which meets the 3:1 non-text contrast requirement.
- **Choice**: a radio inside a `choiceCard` label. The selected choice takes `surface-container-high` and a `primary` border.
- **Badge**: `badge(tone)` for status text. Each status has one badge, so tests and screen readers see a single status.
- **Card**: `card` (`bg-surface-container-lowest`, 1px `outline-variant` border, 4px radius).
- **Heading plate**: `headingPlate` puts a page or section heading on `primary-container`. This keeps the heading text at `on-primary-container` contrast (about 9:1). Bare `#8A0A23` text on black is only about 2.2:1, so do not use it for text.
- **Alert**: `alertMessage` for errors. It uses `error-container` with `on-error-container` text.

## Icons

Icons are inline SVGs, marked `aria-hidden` when decorative. The app loads no icon font. Use an inline SVG only when it adds clarity, such as the dinner and after-party schedule cards.

## Voice and content

- Sentence case for buttons, labels, and headings. Title case only for the event name and guest names.
- Button labels are verb-led outcomes, such as `Send RSVP` or `Save host changes`. Avoid `Submit` and `OK`.
- Dates and times use the app's copy from [PRODUCT.md](../PRODUCT.md), with `tabular-nums`.
- The design reference's placeholder content (a photo, invented venue names, and a guest name in the hero) is not used. Event details come from the environment and `lib/event.ts`.

## Accessibility

- Body text is `on-surface` (about 14.5:1 on black). Secondary text is `on-surface-variant` (about 15.8:1).
- Borders for inputs and choices use `outline` (about 4.7:1 on black).
- Heading text uses `on-primary-container` on `primary-container` (about 9:1).
- Primary button text is `on-primary` on `primary` (about 6.8:1).
- Focus uses a 2px `on-surface-variant` outline, offset 4px, from the base layer in `app/globals.css`.
- Guests reach and submit the RSVP by keyboard and on a phone.

## Changing the design

1. Change a token in `app/globals.css` first, then use its utility in components.
2. Put a repeated look in `app/ui/classes.ts`. Keep one-off styles in the component.
3. Keep the roles, labels, and `data-*` hooks that `tests/` depend on (for example `article.invitation-card`, `.invitation-url`, and `.dashboard-summary`).
4. Run `npm run lint`, `npm run build`, and the e2e suite. Check the guest page at 390px wide.
