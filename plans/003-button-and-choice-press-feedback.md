# 003 — Add tactile press feedback and pointer-gated hover to buttons and choice cards

- **Status**: DONE
- **Commit**: `59075dd`
- **Severity**: LOW
- **Category**: Missed opportunities
- **Estimated scope**: 2 files (`app/globals.css`, `app/ui/classes.ts`), ~20 lines

## Problem

Buttons (`buttonBase` → `buttonPrimary`, `buttonSecondary`, `buttonQuiet`) and attendance/ticket `choiceCard` radios only transition colors (`120ms ease-out`). They have no `:active` press scale feedback, so clicks and taps feel slightly flat. Additionally, hover color utilities (`hover:bg-primary-container`, `hover:border-primary`, etc.) are not gated to fine-pointer hover devices, which can leave sticky hover states on touch devices.

```ts
/* app/ui/classes.ts:5-6 — current */
export const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-gutter-sm rounded border px-gutter-md py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:cursor-default disabled:opacity-50";
```

```ts
/* app/ui/classes.ts:49-50 — current */
export const choiceCard =
  "relative flex min-h-11 cursor-pointer flex-col items-start justify-center gap-gutter-xs rounded border border-outline-variant bg-surface-container-lowest p-gutter-md text-left font-title text-title-md text-on-surface transition-colors duration-state-change ease-state-change hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-surface has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-on-surface-variant";
```

## Target

Add tactile press feedback (`scale(0.97)` on buttons, `scale(0.98)` on `choiceCard`) with `160ms cubic-bezier(0.23, 1, 0.32, 1)` transform transitions, disabled-safe and reduced-motion-safe, and gate hover styles behind `@media (hover: hover) and (pointer: fine)` (Tailwind v4's `@custom-variant hover` or explicit CSS):

```css
/* app/globals.css — target (inside @layer components) */
.pressable {
  transition:
    color var(--duration-state-change) var(--ease-state-change),
    background-color var(--duration-state-change) var(--ease-state-change),
    border-color var(--duration-state-change) var(--ease-state-change),
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}

.pressable:active:not(:disabled) {
  transform: scale(0.97);
}

.pressable-card:active {
  transform: scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .pressable,
  .pressable-card {
    transition:
      color var(--duration-state-change) var(--ease-state-change),
      background-color var(--duration-state-change) var(--ease-state-change),
      border-color var(--duration-state-change) var(--ease-state-change);
  }

  .pressable:active:not(:disabled),
  .pressable-card:active {
    transform: none;
  }
}
```

In `app/ui/classes.ts`:
- Replace `transition-colors duration-state-change ease-state-change` with `pressable` on `buttonBase`.
- Replace `transition-colors duration-state-change ease-state-change` with `pressable pressable-card` on `choiceCard`.
- Note: Tailwind CSS v4 already scopes `hover:` variants to `@media (hover: hover)` by default; verify in the built CSS that `hover:` rules are wrapped in `@media (hover: hover)` and do not add redundant overrides.

## Repo conventions to follow

- Shared component class strings live in `app/ui/classes.ts` (`buttonBase`, `choiceCard`) and are imported by both guest and host screens.
- Color transition timing uses `--duration-state-change: 120ms` and `--ease-state-change: ease-out` from `app/globals.css:125-127`.
- `docs/design-system.md:69` specifies: *"Animate color, opacity, and transform only."*

## Steps

1. In `app/globals.css`, inside `@layer components`, add `.pressable`, `.pressable-card`, and their `@media (prefers-reduced-motion: reduce)` overrides from **Target** above.
2. In `app/ui/classes.ts:6`, replace `transition-colors duration-state-change ease-state-change` in `buttonBase` with `pressable`.
3. In `app/ui/classes.ts:50`, replace `transition-colors duration-state-change ease-state-change` in `choiceCard` with `pressable pressable-card`.

## Boundaries

- Do NOT change button dimensions (`min-h-11`), colors, borders, or focus outlines.
- Do NOT use `transition: all` — list only `color`, `background-color`, `border-color`, and `transform`.
- Do NOT touch `app/ui/sparkles.tsx` or `app/i/guest-rsvp.tsx`.
- Do NOT add new dependencies.
- If `app/ui/classes.ts` or `app/globals.css` has drifted from commit `59075dd`, STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - `npm run lint` — exits 0.
  - `npm run build` — completes cleanly.
  - `npm run test:e2e` — all tests pass.
- **Feel check**:
  - Click and hold `RSVP`, `Send RSVP`, `Add a guest`, and each attendance `choiceCard`. Confirm a subtle, immediate `scale(0.97)` / `scale(0.98)` press that releases smoothly in `160ms`.
  - Confirm disabled buttons (`disabled={busy}`) do not scale on click.
  - Test on a mobile viewport / touch device (390px) and confirm hover styles do not stick after tapping a button or choice card.
  - Toggle `prefers-reduced-motion: reduce` in DevTools and confirm scale transform is disabled while color transitions remain.
- **Done when**: `.pressable` and `.pressable-card` are defined in `app/globals.css`, wired into `buttonBase` and `choiceCard` in `app/ui/classes.ts`, and all mechanical + feel checks pass.
