# Animation Improvement Plans

Self-contained implementation plans for the guest invitation page (`app/i/guest-rsvp.tsx` and shared UI styles). Each plan targets commit `59075dd` and follows the design system in `docs/design-system.md`.

| # | Plan | Severity | Status | Dependencies |
| --- | --- | --- | --- | --- |
| 001 | [Animate RSVP form and response card transitions](./001-rsvp-surface-enter-transitions.md) | MEDIUM | DONE | None |
| 002 | [Animate conditional RSVP sections, new guest rows, and validation alerts](./002-rsvp-conditional-and-row-entrances.md) | MEDIUM | DONE | Soft: shares `@layer components` in `app/globals.css` with 001 |
| 003 | [Add tactile press feedback and pointer-gated hover to buttons and choice cards](./003-button-and-choice-press-feedback.md) | LOW | DONE | Soft: shares `@layer components` in `app/globals.css` with 001 |

## Recommended execution order

1. **001** — Highest leverage: bridges the primary RSVP submit/edit state swap using existing `--duration-surface-enter` and `--ease-surface-enter` tokens, and establishes the `@layer components` block in `app/globals.css`.
2. **002** — Eliminates the remaining jarring conditional pops inside the RSVP form and cancellation strip.
3. **003** — Adds subtle tactile press feedback across `buttonBase` and `choiceCard` (also benefits the host dashboard since `app/ui/classes.ts` is shared).
