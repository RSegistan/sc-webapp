# Issue tracker

Store issues and specs as Markdown in `.scratch/<feature-slug>/`.

- Write the spec to `spec.md` in the feature directory.
- Write one implementation ticket per file in `issues/<NN>-<slug>.md`, starting at `01`.
- Record the triage state in a `Status:` line near the top of the issue. Use the values in [Triage labels](triage-labels.md).
- Append comments under `## Comments` at the end of the issue.

To publish to the issue tracker, create the spec or ticket file at the appropriate path. To fetch a ticket, read the referenced file or locate its number in the feature's `issues/` directory.

## Wayfinding

- Keep Notes, Decisions-so-far, and Fog in `.scratch/<effort>/map.md`.
- Create one numbered file per child ticket in `.scratch/<effort>/issues/`. Record its type in a `Type:` line using `research`, `prototype`, `grilling`, or `task`.
- Record dependencies in a `Blocked by: NN, NN` line. A child is unblocked once all listed tickets have `Status: resolved`.
- Pick the lowest-numbered open, unblocked, unclaimed ticket. Set `Status: claimed` before starting work.
- To resolve a ticket, append the result under `## Answer`, set `Status: resolved`, and add a short summary and link to Decisions-so-far in `map.md`.
