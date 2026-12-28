# src/content

- In `src/content/`: `grouping.ts` decides what goes under which parent (pure, no DOM). `fold.ts` changes the page and
  `unfold()` undoes all of it. `render/` builds the parts with Preact (`.tsx`, `jsxImportSource: preact`), and `mount()`
  turns a Preact tree into a node.
- `render/jira-tokens.dev.css` is generated from `@atlaskit/tokens` by `pnpm tokens:sync` (runs on install) for the
  editor only. It is not committed and nothing imports it.
- No polling. The content script runs again on DOM changes (MutationObserver and `requestAnimationFrame`) and when
  Jira data arrives. It asks Jira again when the Jira issue view closes and when the tab gets the focus back
  (`freshness.ts`). A second run with the same data must change nothing.
- Jira changes its markup and APIs without notice, so both are lists of versioned rules, never one hard-coded guess:
  - Board markup: `src/content/adapters/`. One adapter per markup (`board-2026-12`), each with `verified: { build, date }`
    (`ajs-build-number` of Jira Cloud and the day it was checked). `detectAdapter` uses the first adapter that finds
    cards. `generic-links` is the broad fallback, limited to board pages. The page shows the winner in
    `data-jiragami-adapter` on `<html>`. When no adapter matches on a board, the console warns once.
  - New markup: do not edit an old adapter. Save a cleaned page sample in `src/content/__fixtures__/`, add an adapter,
    put it first in `ADAPTERS`, and list it with its sample in `adapters.spec.ts`.
  - Jira API: `STRATEGIES` in `src/content/jira-search.ts` (`search-jql`, `bulkfetch`, `issue-by-key`). The next one is tried
    when one fails (the old `/rest/api/2/search` answers 410). The working one is in `data-jiragami-api`.
- Never select by `data-testid` or another test id: Jira can rename or remove it at any time. Use roles, the structure
  of the page, ticket links and the `data-` attributes that the product itself needs, as `adapters/` does.
- One copy per page: `single-copy.ts` marks `<html>` with `data-jiragami-owner`. A second installed copy, or a copy
  next to a released version that only writes `data-jiragami-adapter`, stands down and warns.
