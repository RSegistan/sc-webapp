# 001 — Animate RSVP form and response card transitions

- **Status**: DONE
- **Commit**: `59075dd`
- **Severity**: MEDIUM
- **Category**: Missed opportunities
- **Estimated scope**: 2 files (`app/globals.css`, `app/i/guest-rsvp.tsx`), ~30 lines

## Problem

On the guest invitation page, submitting an RSVP, clicking "Edit RSVP", or clicking "Discard changes" swaps between the `<form>` and the response status card instantaneously. Because this is the single rare, high-emotion state change on the page (confirming or updating attendance), the instant swap feels abrupt.

The design system already defines `--duration-surface-enter: 220ms` and `--ease-surface-enter: cubic-bezier(0.2, 0, 0, 1)` in `app/globals.css:126-128`, but nothing on the invitation page uses them yet.

```tsx
/* app/i/guest-rsvp.tsx:348-349 — current */
{summary === "closed" || summary === "response" ? (
  <div className="flex flex-col gap-gutter-md rounded border border-outline-variant bg-surface-container p-gutter-md" aria-live="polite">
```

```tsx
/* app/i/guest-rsvp.tsx:417-418 — current */
) : (
  <form onSubmit={submit} noValidate aria-busy={busy} className="flex flex-col gap-gutter-lg">
```

## Target

Define a reusable `.surface-enter` utility in `app/globals.css` using `@starting-style` so both the response status card and the RSVP `<form>` enter smoothly on mount without adding a motion library or JavaScript state:

```css
/* app/globals.css — target (inside @layer utilities or @layer components) */
@layer components {
  .surface-enter {
    opacity: 1;
    transform: translateY(0) scale(1);
    transition:
      opacity var(--duration-surface-enter) var(--ease-surface-enter),
      transform var(--duration-surface-enter) var(--ease-surface-enter);
  }

  @starting-style {
    .surface-enter {
      opacity: 0;
      transform: translateY(6px) scale(0.97);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .surface-enter {
      transform: none;
      transition: opacity var(--duration-state-change) var(--ease-state-change);
    }

    @starting-style {
      .surface-enter {
        opacity: 0;
        transform: none;
      }
    }
  }
}
```

Apply `surface-enter` to the response card container at `app/i/guest-rsvp.tsx:349` and the `<form>` element at `app/i/guest-rsvp.tsx:418`.

## Repo conventions to follow

- Motion tokens live in `app/globals.css:125-128`:
  - `--duration-state-change: 120ms;`
  - `--duration-surface-enter: 220ms;`
  - `--ease-state-change: ease-out;`
  - `--ease-surface-enter: cubic-bezier(0.2, 0, 0, 1);`
- `docs/design-system.md:68-69` specifies: *"Surface changes take 220ms with `cubic-bezier(0.2, 0, 0, 1)`. Animate color, opacity, and transform only."*
- Reduced-motion rules already live in `app/globals.css:147-151` (`@media (prefers-reduced-motion: reduce)`).

## Steps

1. In `app/globals.css`, after the `@layer base { ... }` block (line 152), add the `@layer components` block defining `.surface-enter`, its `@starting-style` initial state (`opacity: 0; transform: translateY(6px) scale(0.97)`), and its `@media (prefers-reduced-motion: reduce)` override (opacity-only fade over `var(--duration-state-change)`).
2. In `app/i/guest-rsvp.tsx:349`, add `surface-enter` to the response card `<div>` class list:
   ```tsx
   <div className="surface-enter flex flex-col gap-gutter-md rounded border border-outline-variant bg-surface-container p-gutter-md" aria-live="polite">
   ```
3. In `app/i/guest-rsvp.tsx:418`, add `surface-enter` to the `<form>` class list:
   ```tsx
   <form onSubmit={submit} noValidate aria-busy={busy} className="surface-enter flex flex-col gap-gutter-lg">
   ```

## Boundaries

- Do NOT touch `app/ui/sparkles.tsx`, `app/ui/classes.ts`, or any host dashboard files (`app/host/**`).
- Do NOT change markup, ARIA attributes (`aria-live="polite"`, `aria-busy={busy}`), or focus management (`heading.current?.focus()`).
- Do NOT add new dependencies.
- If `app/globals.css` or `app/i/guest-rsvp.tsx` has drifted from commit `59075dd`, STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `npm run lint` — exits 0 with no warnings/errors.
  - `npm run build` — completes cleanly.
  - `npm run test:e2e` — all existing RSVP tests pass.
- **Feel check**:
  - Open an invitation page, submit an RSVP, then click "Edit RSVP" and "Discard changes".
  - Confirm the response card and form fade and rise cleanly (`220ms`) without layout shift or horizontal scroll at `390px` width.
  - In Chrome DevTools → Animations panel, set playback to `10%` and confirm the element eases out smoothly from `scale(0.97) translateY(6px)` (never `scale(0)`).
  - In DevTools → Rendering panel, emulate `prefers-reduced-motion: reduce` and confirm movement is dropped while the `120ms` opacity fade remains.
- **Done when**: `.surface-enter` is defined in `app/globals.css`, applied to both branches of the RSVP `summary` ternary in `app/i/guest-rsvp.tsx`, and all mechanical + feel checks pass.
