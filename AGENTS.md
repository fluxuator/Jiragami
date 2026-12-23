# AGENTS.md

Shared instructions for AI coding agents on Jiragami. Claude Code reads this file through `CLAUDE.md`.

Jiragami. Fold the chaos. Jiragami is a Chrome extension (Manifest V3, TypeScript, plain DOM and Preact, Vite,
Vitest) that makes Jira boards readable. It groups subtasks under their parent card. A click on the toolbar button
turns it on or off for one Jira site (`disabledSites`).

## Commands

Run lint, format check, types, tests and build before you say "done", and report the real results. `pnpm check`
runs the full CI-style gate in order. Quality limits (350 lines per file, 120 per function, complexity 15,
depth 4, 4 parameters and no import cycles) live in `eslint.config.mjs`; do not add inline disables. Load `dist/`
as an unpacked extension to try it.

## Conventions

- `src/background/` (toolbar icon and its animation, content script registration), `src/content/` (runs in Jira,
  plain DOM for the page and Preact for the parts it draws), `src/options/` (settings page), `src/shared/` (settings,
  domains, title prefixes, messages). See `ARCHITECTURE.md` for the module map and `REFACTORING.md` for the audit.
- In `src/content/`: `grouping.ts` decides what goes under which parent (pure, no DOM). `fold.ts` changes the page and
  `unfold()` undoes all of it. `render/` builds the parts with Preact (`.tsx`, `jsxImportSource: preact`), and `mount()`
  turns a Preact tree into a node.
- `render/jira-tokens.dev.css` is generated from `@atlaskit/tokens` by `pnpm tokens:sync` (runs on install) for the
  editor only. It is not committed and nothing imports it.
- Title prefixes live in `shared/title-prefixes.ts` and its split modules (`title-prefix-types.ts`,
  `title-prefix-regex.ts`, `title-prefix-validation.ts`, `title-prefix-detect.ts`). Production defaults are disabled
  with no organization rules. Never put organization-specific rules in production source. The compiled settings
  cache is a `WeakMap` keyed by the settings object. The exact Jira summary text must never be changed; only its
  display is formatted and `restoreTitle` must undo it. Cards, rows, issue summaries and previews use the same
  `TitleBadgesView` renderer in `content/render/title.tsx`. Density (`title-density.ts`) uses measured widths,
  hidden action button reserve, `ResizeObserver` and CSS container fallback.
- Prefix icons are plain SVG files under `src/shared/prefix-icons/` (Phosphor Icons bold, license in
  `public/licenses/phosphor.txt`), imported with `?raw` through the typed registry in `shared/prefix-icons.ts`.
  Do not accept arbitrary icon uploads or import an icon library at runtime.
- Local title prefix rules belong only in gitignored `config/dev-profile.local.json`. `scripts/dev-profile.ts`
  validates the profile. Development builds seed it only when storage has no `titleTags` key; user edits win.
  Production builds use `shared/dev-profile.stub.ts` and `options/dev-profile.stub.ts` through Vite aliases. Check
  that no profile content reaches `dist/` or the extension archive.
- Status changes (setting `statusChanges`, off by default): `transitions.ts` reads and runs Jira workflow transitions
  (never write the status field), `move-plan.ts` decides what each subtask can do (pure), `status-actions.ts` connects
  the badges and popovers. Write tests with mocked Jira answers only. Do not change real Jira tickets.
- Group by the place on the board (`data-board-column-index`, `data-board-row`), never by a status name or id. Count
  progress by status category (`new`, `indeterminate`, `done`), never by an English status name.
- No polling. The content script runs again on DOM changes (MutationObserver and `requestAnimationFrame`) and when
  Jira data arrives. It asks Jira again when the Jira issue view closes and when the tab gets the focus back
  (`freshness.ts`). A second run with the same data must change nothing.
- The content script is built on its own (`vite.content.config.ts`) as one classic file. Do not import chunks into it.
- Jira changes its markup and APIs without notice, so both are lists of versioned rules, never one hard-coded guess:
  - Board markup: `src/content/adapters/`. One adapter per markup (`board-2026-12`), each with `verified: { build, date }`
    (`ajs-build-number` of Jira Cloud and the day it was checked). `detectAdapter` uses the first adapter that finds
    cards. `generic-links` is the broad fallback, limited to board pages. The page shows the winner in
    `data-jiragami-adapter` on `<html>`. When no adapter matches on a board, the console warns once.
  - New markup: do not edit an old adapter. Save a cleaned page sample in `src/content/__fixtures__/`, add an adapter,
    put it first in `ADAPTERS`, and list it with its sample in `adapters.spec.ts`.
  - Jira API: `STRATEGIES` in `src/content/issues.ts` (`search-jql`, `bulkfetch`, `issue-by-key`). The next one is tried
    when one fails (the old `/rest/api/2/search` answers 410). The working one is in `data-jiragami-api`.
- Use path aliases (`shared/`, `content/`, ...), not relative imports. Specs are `*.spec.ts` next to the code.
- Write the test first. Do not test plain config rules.
- No em dashes or en dashes anywhere. Use a hyphen.
- The Git host is GitLab. Use `glab`, never `gh`. Commit messages go through commitlint on commit: the subject,
  body and footer lines are at most 100 characters, so wrap the body instead of writing long lines.
- Commit, push and merge only when the user asks.
