# AGENTS.md

Shared instructions for AI coding agents on Jiragami. Claude Code reads this file through `CLAUDE.md`.

Jiragami. Fold the chaos. Jiragami is a Chrome extension (Manifest V3, TypeScript, plain DOM and Preact,
Plugwright, Vitest) that makes Jira boards readable. It groups subtasks under their parent card. The popup of the
toolbar button turns it on or off for one Jira site (`disabledSites`).

## Commands

Run lint, format check, types, tests and build before you say "done", and report the real results. `pnpm check`
runs the full CI-style gate in order. Quality limits live in `eslint.config.mjs`; do not add inline disables. Load
`dist/` as an unpacked extension to try it.

## Conventions

- Never put organization-specific title prefix rules in production source. The exact Jira summary text must never be
  changed; only its display is formatted and `restoreTitle` must undo it. Do not accept arbitrary icon uploads or
  import an icon library at runtime. Details are in `src/shared/AGENTS.md`.
- Local title prefix rules belong only in gitignored `config/settings.local.json`. `scripts/dev-profile.ts`
  validates the profile. Development builds seed it only when storage has no `titleTags` key; user edits win.
  Production builds use `shared/dev-profile.stub.ts` and `options/dev-profile.stub.ts` through Vite aliases. Check
  that no profile content reaches `dist/` or the extension archive.
- Status changes (setting `statusChanges`, off by default): `transitions.ts` reads and runs Jira workflow transitions
  (never write the status field), `move-plan.ts` decides what each subtask can do (pure), `status-actions.ts` connects
  the badges and popovers. Write tests with mocked Jira answers only. Do not change real Jira tickets.
- Group by the place on the board (`data-board-column-index`, `data-board-row`), never by a status name or id. Count
  progress by status category (`new`, `indeterminate`, `done`), never by an English status name.
- The content script is built on its own (`src/entrypoints/jira.ts`) as one classic file, `jira.js`. Do not import
  chunks into it.
- Never edit an old board adapter in `src/content/adapters/`; add a new one.
- Styles are SCSS Modules (`*.module.scss`). Take class names from the module, never write them as strings. Specs
  see the names unscoped (`vitest.config.ts`).
- Use path aliases (`shared/`, `content/`, ...), not relative imports. Specs are `*.spec.ts` next to the code.
- Write the test first. Do not test plain config rules.
- In `describe`, pass the function or class itself (`describe(useTheme, ...)`), not its name as text. Lint fixes this.
  After a change of titles, check that no test name is empty or `undefined`.
- No em dashes or en dashes anywhere. Use a hyphen.
- The Git host is GitHub. Use `gh`.
- Commit, push and merge only when the user asks.
