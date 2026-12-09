# 002 — Animate conditional RSVP sections, new guest rows, and validation alerts

- **Status**: DONE
- **Commit**: `59075dd`
- **Severity**: MEDIUM
- **Category**: Missed opportunities
- **Estimated scope**: 2 files (`app/globals.css`, `app/i/guest-rsvp.tsx`), ~35 lines

## Problem

Five conditional UI blocks inside the guest RSVP form and response card snap into the DOM with no visual bridge:

1. **Cancel confirmation strip** (`app/i/guest-rsvp.tsx:393-398`):
   ```tsx
   {confirmCancel && (
     <div
       className="flex flex-wrap items-center gap-gutter-sm border-t border-outline-variant pt-gutter-sm"
       role="group"
       aria-label="Confirm cancellation"
     >
   ```
2. **After-party ticket purchase question** (`app/i/guest-rsvp.tsx:448-449`):
   ```tsx
   {(attendance === "party" || attendance === "both") && (
     <fieldset className="flex min-w-0 flex-col gap-gutter-sm border-0 p-0">
   ```
3. **Guest row container** when clicking "Add a guest" (`app/i/guest-rsvp.tsx:466-467`):
   ```tsx
   {rows.map((row, index) => (
     <div className="grid gap-gutter-md border-t border-outline-variant pt-gutter-lg first:border-t-0 first:pt-0" key={row.key}>
   ```
4. **Dietary select & restriction textarea** (`app/i/guest-rsvp.tsx:496-498` and `app/i/guest-rsvp.tsx:530-531`):
   ```tsx
   {attendance && attendance !== "party" && (
     <>
       <label className={fieldLabel}>
   ```
   ```tsx
   {row.dietary === "restriction" && (
     <label className={fieldLabel}>
   ```
5. **Validation alert banner** (`app/i/guest-rsvp.tsx:616-619`):
   ```tsx
   {error && (
     <p className={alertMessage} role="alert">
       {error}
     </p>
   )}
   ```

## Target

Add a `.section-enter` utility in `app/globals.css` using `@starting-style` with `200ms` duration and `cubic-bezier(0.23, 1, 0.32, 1)` easing, animating only `opacity` and `transform`:

```css
/* app/globals.css — target (inside @layer components) */
.section-enter {
  opacity: 1;
  transform: translateY(0) scale(1);
  transition:
    opacity 200ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

@starting-style {
  .section-enter {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .section-enter {
    transform: none;
    transition: opacity var(--duration-state-change) var(--ease-state-change);
  }

  @starting-style {
    .section-enter {
      opacity: 0;
      transform: none;
    }
  }
}
```

Apply `section-enter` to each of the 5 conditional/entering elements in `app/i/guest-rsvp.tsx`. Note: for guest rows (`app/i/guest-rsvp.tsx:467`), only newly appended rows (`index > 0`) or all rows on mount will animate subtly; applying `section-enter` directly to the row `<div>` is safe because initial render already transitions smoothly without blocking input.

## Repo conventions to follow

- Motion tokens and utilities live in `app/globals.css` (`@layer components`, introduced in Plan 001).
- `docs/design-system.md:69` specifies: *"Animate color, opacity, and transform only."*
- Shared component classes (`fieldLabel`, `alertMessage`) live in `app/ui/classes.ts`; one-off layout/entrance classes are appended in the component JSX via template literals (exemplar: `app/i/guest-rsvp.tsx:555` `className={`${buttonQuiet} justify-self-start`}`).

## Steps

1. In `app/globals.css`, inside the `@layer components` block (create the block after `@layer base` if Plan 001 has not been executed yet), add `.section-enter`, its `@starting-style` block, and its `@media (prefers-reduced-motion: reduce)` block from **Target** above.
2. In `app/i/guest-rsvp.tsx:395`, add `section-enter` to the cancel confirmation `<div>`.
3. In `app/i/guest-rsvp.tsx:449`, add `section-enter` to the after-party ticket `<fieldset>`.
4. In `app/i/guest-rsvp.tsx:467`, add `section-enter` to the guest row `<div>`.
5. In `app/i/guest-rsvp.tsx:498` and `app/i/guest-rsvp.tsx:531`, change `className={fieldLabel}` to `className={`${fieldLabel} section-enter`}` on the dietary `<label>` and the dietary details `<label>`.
6. In `app/i/guest-rsvp.tsx:617`, change `className={alertMessage}` to `className={`${alertMessage} section-enter`}` on the error `<p role="alert">`.

## Boundaries

- Do NOT animate height or max-height; use `opacity` and `transform` only.
- Do NOT touch `app/ui/classes.ts`, `app/ui/sparkles.tsx`, or `app/host/**`.
- Do NOT change form validation logic, ARIA roles (`role="alert"`, `role="group"`), or input attributes.
- Do NOT add new dependencies.
- If `app/i/guest-rsvp.tsx` has drifted from commit `59075dd`, STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `npm run lint` — exits 0.
  - `npm run build` — completes cleanly.
  - `npm run test:e2e` — all tests pass.
- **Feel check**:
  - Toggle between "Dinner only", "After-party only", and "Dinner and after-party". Confirm the ticket question and dietary select enter smoothly without jarring pops.
  - Select "I have an allergy or dietary restriction" and confirm the textarea reveals cleanly.
  - Click "Add a guest" and submit an empty form to trigger the error banner; confirm both enter smoothly.
  - In DevTools → Animations panel at `10%` speed, confirm `translateY(-4px) scale(0.98)` settles cleanly in `200ms`.
  - Toggle `prefers-reduced-motion: reduce` and confirm movement is dropped while the `120ms` opacity fade remains.
- **Done when**: `.section-enter` is defined in `app/globals.css`, applied to all 5 locations in `app/i/guest-rsvp.tsx`, and all mechanical + feel checks pass.
