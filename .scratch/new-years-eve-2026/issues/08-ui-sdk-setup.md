# UI SDK setup

Type: task
Status: resolved
Blocked by: 01

## Question

Set up `@ui-sdk/react` and `@ui-sdk/core` in the Next.js app with React 19 or newer. Record the setup in the [implementation spec](../spec.md), install the project skill, and verify that the app builds.

## Answer

Created the Next.js App Router starter with npm, React 19.3.1, and Tailwind CSS. Installed `@ui-sdk/react` and `@ui-sdk/core` at `0.1.0-beta.24`. The default styles load once from the root stylesheet in the order specified in the [implementation spec](../spec.md#ui-sdk-setup).

Installed `ui-sdk` for Codex in the project and added its documentation pointers to [AGENTS.md](../../../AGENTS.md). `npm run build` and `npm run lint` passed. The production CSS includes the UI SDK styles.
