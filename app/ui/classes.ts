// Shared class strings for the design-system components in docs/design-system.md.
// Guest and host screens import these so buttons, fields, and badges look the same everywhere.
// Colors and sizes resolve to the @theme tokens in app/globals.css.

export const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-gutter-sm rounded border px-gutter-md py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:cursor-default disabled:opacity-50";

export const buttonPrimary = `${buttonBase} border-primary bg-primary text-on-primary hover:bg-primary-container`;

export const buttonSecondary = `${buttonBase} border-outline bg-surface text-on-surface hover:border-on-surface-variant hover:bg-surface-container`;

// Text-style action for low-emphasis choices such as "Discard changes".
export const buttonQuiet = `${buttonBase} border-transparent bg-transparent text-on-surface-variant underline underline-offset-4 hover:text-on-surface`;

// Input borders use `outline` (3:1 on the surface) so the field boundary is visible (WCAG 1.4.11).
export const fieldInput =
  "block w-full min-h-11 rounded border border-outline bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant transition-colors duration-state-change ease-state-change focus:border-primary focus:ring-1 focus:ring-primary";

export const fieldLabel = "flex flex-col gap-gutter-xs font-label text-label-lg text-on-surface";

export const card = "rounded border border-outline-variant bg-surface-container-lowest";

// Guest invitation cards are slightly see-through so the sparkle background shows behind them.
export const translucentCard = "rounded border border-outline-variant bg-surface-container-lowest/90";

// Headings sit on a crimson plate so the text reads at WCAG AA contrast (the bare #8A0A23 does not).
export const headingPlate = "inline-block w-fit rounded-sm bg-primary-container px-3 py-1 text-on-primary-container";

export const badgeBase = "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-label text-label-sm";

export const badgeTone = {
  neutral: "bg-surface-container-high text-on-surface",
  secondary: "bg-secondary-container text-on-secondary-container",
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  error: "bg-error-container text-on-error-container",
} as const;

export type BadgeTone = keyof typeof badgeTone;

export const badge = (tone: BadgeTone) => `${badgeBase} ${badgeTone[tone]}`;

export const alertMessage =
  "rounded border border-error bg-error-container px-gutter-md py-gutter-sm font-body text-body-md text-on-error-container";

export const textLink = "text-on-surface-variant underline underline-offset-4 hover:text-on-surface";

// Tinted surface for the selected state of a choice, matching the design's selected tier.
export const choiceCard =
  "relative flex min-h-11 cursor-pointer flex-col items-start justify-center gap-gutter-xs rounded border border-outline-variant bg-surface-container-lowest p-gutter-md text-left font-title text-title-md text-on-surface transition-colors duration-state-change ease-state-change hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-surface has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-on-surface-variant";
