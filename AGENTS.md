# AGENTS.md

Shared instructions for AI coding agents on Jiragami. Claude Code reads this file through `CLAUDE.md`.

Jiragami. Fold the chaos. Jiragami is a Chrome extension (Manifest V3, TypeScript, plain DOM, Vite, Vitest) that
makes Jira boards readable. It groups subtasks under their parent card. A click on the toolbar button turns it on or off
for one Jira site (`disabledSites`). The board actions are in the context menu of the button (`background/menu.ts`).

## Commands

`pnpm build`, `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check-types`, `pnpm package`.
Run lint, format check, types, tests and build before you say "done", and report the real results.
Load `dist/` as an unpacked extension to try it.

## Conventions

- `src/background/` (toolbar icon and its animation, content script registration), `src/content/` (runs in Jira,
  plain DOM, no framework), `src/options/` (settings page), `src/shared/` (settings,
  domains, title tags, messages), `src/testing/`.
- In `src/content/`: `grouping.ts` decides what goes under which parent (pure, no DOM). `fold.ts` changes the page and
  `unfold()` undoes all of it. `render/` builds the parts.
- Status changes (setting `statusChanges`, off by default): `transitions.ts` reads and runs Jira workflow transitions
  (never write the status field), `move-plan.ts` decides what each subtask can do (pure), `status-actions.ts` connects
  the badges and popovers. Write tests with mocked Jira answers only. Do not change real Jira tickets.
- Group by the place on the board (`data-board-column-index`, `data-board-row`), never by a status name or id. Count
  progress by status category (`new`, `indeterminate`, `done`), never by an English status name.
- No polling. The content script runs again on DOM changes (MutationObserver and `requestAnimationFrame`) and when
  Jira data arrives. It asks Jira again when the Jira issue view closes and when the tab gets the focus back
  (`freshness.ts`). A second run with the same data must change nothing.
- Toolbar icon: twelve colors (`ACTIVE_ICON_THEMES` in `shared/icon-themes.ts`). The gray frame is shared:
  `public/icons/frames/<size>/00.png`. The other frames are `public/icons/<color>/<size>/01..15.png` (15 is the
  color). Sizes 16 to 48 are for the toolbar, 128 for the store icon and the sharp preview on the settings page.
  `<color>/icon.svg` is the static picture on the settings page. Copy the supplied files as they are. Mist is a legacy
  color without frames: a saved Mist stays, it is not offered. States: inactive, active and disabled
  (`tab-state.ts`). `icon-animator.ts` plays the frames forward on activation and in reverse on deactivation, from
  the frame that it shows now. The `OFF` badge comes after the last frame. Do not add reverse frames. The design
  sources are in `assets/frames/<color>/`.
- Settings page (`src/options/`): one module per card (`sites.ts`, `toolbar-icon.ts`, `subtasks.ts`,
  `preferences.ts`, `title-tags-form.ts`, `support.ts`), plain DOM, no `innerHTML`. The title tag preview uses the
  board renderer (`content/render/title.ts` and `title-tags.css`). Public links are in `options/links.ts`: a null
  link hides its button. The diagnostic report (`diagnostics.ts`) is an allowlist of counts and options only.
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
- Single quotes, no semicolons, 120-character lines. File names are kebab-case.
- No em dashes or en dashes anywhere. Use a hyphen.
- The Git host is GitLab. Use `glab`, never `gh`. Commit body lines are at most 100 characters.
- Commit, push and merge only when the user asks.
