[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/banner-direct-single.svg)](https://stand-with-ukraine.pp.ua)

# Jiragami

[![CI](https://img.shields.io/github/actions/workflow/status/fluxuator/Jiragami/ci.yml?branch=main&label=CI)](https://github.com/fluxuator/Jiragami/actions/workflows/ci.yml)
[![Coverage](https://codecov.io/gh/fluxuator/Jiragami/branch/main/graph/badge.svg)](https://codecov.io/gh/fluxuator/Jiragami)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/fluxuator/Jiragami/badge)](https://securityscorecards.dev/viewer/?uri=github.com/fluxuator/Jiragami)
[![Latest release](https://img.shields.io/github/v/release/fluxuator/Jiragami)](https://github.com/fluxuator/Jiragami/releases/latest)

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![Node.js 26](https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-11-673AB8?logo=preact&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-support-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/fluxuator)

[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/badges/StandWithUkraine.svg)](https://stand-with-ukraine.pp.ua)

**Jiragami. Fold the chaos.**

Jira boards spread one piece of work over many cards. Jiragami folds it back: subtasks sit under their parent, a parent
card shows the progress of its subtasks, and title prefixes turn into readable badges. It works in your browser with
your own Jira session. No server, no tracking, no telemetry.

## What it does

- **Grouping.** "Within column" is the default on boards. It puts a subtask below its parent only when the two are in the
  same column and swimlane. A subtask in a different column stays in its position and shows a link to its parent.
  "Under parent" is the default on flat lists. It puts all subtasks of a parent below it, from all columns.
- **Subtask summary.** A parent card shows one row below its details. The row contains the number of subtasks,
  a progress bar and a list button. The bar has one segment for each status. Point to the bar to see the count for each
  status. Click the bar or list button to see all subtasks of the parent, with their status and assignee. The list includes the
  completed subtasks. Click a subtask to open it. To close the list, click the row again, press Escape or click outside
  the list. Jiragami does not change the Jira subtask cards on the board.
- **Open a ticket.** Click a subtask to open the Jira issue view above the board. Ctrl or Cmd click, or a middle click,
  opens the ticket in a new tab.
- **Status changes.** Turn on "Enable subtask status changes" in settings (off by default). Open the subtask list,
  click a status badge, choose a Jira workflow action and confirm. The list shows the destination status when Jira
  supplies it. Actions that need more information show which fields to fill in Jira. Press Escape to cancel.
  When several subtasks are outside the parent's column, "Move all" lets you review the subtasks and destination
  before confirming. Both controls use Jira transitions and never write the status field directly.
- **Title tags.** A prefix such as `[WEB,API:BE]` shows as badges above the summary. The text of the card does not
  change.
- **Rule files.** In the settings, "Export rules" saves your title tag rules as a JSON file. Send it to your team.
  "Import rules" loads it and replaces the current rules. The file is short, and you can also write it by hand:
  `{ "prefixes": { "BE": { "color": "blue", "icon": "server" }, "QA": {} } }`. A list, `{ "prefixes": ["BE", "QA"] }`,
  works too.
- **Prefix formats.** Jiragami reads prefixes only at the start of a title. `[BE]` is the default. You can add `BE:`,
  `BE -` and `BE |` in the settings. Without brackets, only a prefix in your list counts.
- **Toolbar button.** The first click on a Jira site asks Chrome for access and turns Jiragami on. After that, a click opens
  the popup, with the switch for the current site. Other Jira sites keep their own state.
- **Board controls.** The Jiragami button in the toolbar of the board gathers all visible subtasks under their parents and
  selects the columns that hide them. A switch, which is experimental, gathers new cards automatically. Only cards that
  Jira has loaded can be gathered. This changes the order in Jira for the whole team.
- **Toolbar icon.**
  - Gray: there is no Jira board on this page.
  - In color: Jiragami is active. The default color is blue. The settings have twelve colors.
  - Gray with an `OFF` badge: you set Jiragami to off for this site.

  A short origami animation plays when you set it to on or off. You can set the animation to off in the settings.

- **Settings.** Here you find the Jira sites where Jiragami runs, each with its own switch. You also find the icon
  color, the title tags with a live preview, the subtask status changes and a light or dark page. Chrome asks for access
  to each site that you add. "Copy diagnostics" copies a short report without site addresses or ticket data.

Nothing runs on a site before you allow it. Open your Jira and click the Jiragami button in the Chrome toolbar, or add
the site in the settings. Jira Cloud sites (`*.atlassian.net`) work with one click; add other Jira sites in the settings.

## Jira versions

Jiragami is checked on Jira Cloud, build 100300 (December 2026). Other builds and Jira Server or Data Center are not
checked. Jira changes its pages without notice, so something can stop working.

If that happens, [open a bug report](https://github.com/fluxuator/Jiragami/issues/new?template=bug_report.yml) and add
your Jira version. "Copy diagnostics" in the settings, with a Jira tab open, includes the build number.

## Get started

Jiragami is not in the Chrome Web Store yet. Build it from source:

1. Run `pnpm install`, then `pnpm build`.
2. Open `chrome://extensions`, turn on Developer mode, select "Load unpacked" and choose `dist/`.
3. Open your Jira board and click the Jiragami toolbar button. Chrome asks for access to that site.

## Privacy and security

Jiragami reads Jira in your browser and sends no Jira data to other servers. It changes Jira only when you gather
subtasks or confirm a status change. Read the [privacy policy](PRIVACY.md). To report a security problem, read [SECURITY.md](SECURITY.md).

## Development

Build commands, project layout and how to follow Jira changes are in [docs/development.md](docs/development.md).

## License

Jiragami is open source under the [MIT License](LICENSE). Copy, change and share it as you like.

<p align="center">If you find Jiragami useful, consider buying me a cup of coffee.</p>

<p align="center">
  <a href="https://ko-fi.com/fluxuator">
    <img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Support me on Ko-fi">
  </a>
</p>
