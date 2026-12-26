[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/banner-direct-single.svg)](https://stand-with-ukraine.pp.ua)

# Jiragami

[![CI](https://github.com/fluxuator/Jiragami/actions/workflows/ci.yml/badge.svg)](https://github.com/fluxuator/Jiragami/actions/workflows/ci.yml)
[![Release](https://github.com/fluxuator/Jiragami/actions/workflows/release.yml/badge.svg)](https://github.com/fluxuator/Jiragami/actions/workflows/release.yml)
[![Semgrep](https://github.com/fluxuator/Jiragami/actions/workflows/semgrep.yml/badge.svg)](https://github.com/fluxuator/Jiragami/actions/workflows/semgrep.yml)
[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/badges/StandWithUkraine.svg)](https://stand-with-ukraine.pp.ua)

**Jiragami. Fold the chaos.**
<!-- Add these badges when they can show data.
Public repository: [![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/fluxuator/Jiragami/badge)](https://securityscorecards.dev/viewer/?uri=github.com/fluxuator/Jiragami)
Codecov setup: [![codecov](https://codecov.io/github/fluxuator/Jiragami/graph/badge.svg)](https://codecov.io/github/fluxuator/Jiragami)
OpenSSF Best Practices registration and Chrome Web Store release: add the project and item IDs.
-->

Jiragami is a Chrome extension. On a Jira board, it puts subtasks below their parent ticket.

- **Grouping.** "Within column" is the default on boards. It puts a subtask below its parent only when the two are in the
  same column and swimlane. A subtask in a different column stays in its position and shows a link to its parent.
  "Under parent" is the default on flat lists. It puts all subtasks of a parent below it, from all columns.
- **Subtask summary.** A parent card shows one row below its details. The row contains the number of subtasks,
  a bar and a chevron. The bar has one segment for each status. Point to the row to see the count for each
  status. Click the row to see all subtasks of the parent, with their status and assignee. The list includes the
  completed subtasks. Click a subtask to open it. To close the list, click the row again, press Escape or click outside
  the list. Jiragami does not change the Jira subtask cards on the board.
- **Open a ticket.** Click a subtask to open the Jira issue view above the board. Ctrl or Cmd click, or a middle click,
  opens the ticket in a new tab.
- **Status changes.** They are off by default. Set "Enable subtask status changes" to on. Then the badges and the
  "Move here" action open a dialog. Select the subtasks and a destination, then confirm. Jiragami uses the Jira
  workflow transitions and never writes the status field. A subtask without a valid transition shows the reason.
- **Title tags.** A prefix such as `[WEB,API:BE]` shows as badges above the summary. The text of the card does not
  change.
- **Toolbar button.** Click it to set Jiragami to on or off for the current Jira site. Other Jira sites keep their own
  state. On other sites, a click opens the settings.
- **Toolbar icon.**
  - Gray: there is no Jira board on this page.
  - In color: Jiragami is active. The default color is blue. The settings have twelve colors.
  - Gray with an `OFF` badge: you set Jiragami to off for this site.

  A short origami animation plays when you set it to on or off. You can set the animation to off in the settings.

- **Settings.** Here you find the Jira sites where Jiragami runs, each with its own switch. You also find the icon
  color, the title tags with a live preview, the subtask status changes and a light or dark page. Chrome asks for access
  to each site that you add. "Copy diagnostics" copies a short report without site addresses or ticket data.

By default, Jiragami lists all Jira Cloud sites (`*.atlassian.net`). After the installation, the options page opens.
Click "Allow access" one time. Then Chrome gives access to all Jira Cloud sites. Before that, nothing runs on a Jira
site. To use a site that this entry does not include, add its host, for example `your-team.atlassian.net`.

## Develop

```bash
pnpm install
pnpm build:dev    # numbers each build (0.0.0.1, 0.0.0.2, ...) so Chrome shows that a reload worked
pnpm build        # then load dist/ in chrome://extensions (Developer mode, Load unpacked)
pnpm test
```

Jira changes its page markup and its API from time to time. For this, Jiragami has:

- versioned board adapters (`src/content/adapters/`) with saved page samples as test fixtures
- a broad fallback adapter
- some Jira API strategies (`src/content/issues.ts`)

To see what a page used, examine `data-jiragami-adapter` and `data-jiragami-api` on the `<html>` element. `AGENTS.md`
tells you how to add an adapter.
