# Jiragami

**Jiragami. Fold the chaos.**

Chrome extension. Groups Jira subtasks under their parent ticket on a Jira board.

- **Grouping.** "Within column" (the default on boards) groups a subtask under its parent only when both are in the
  same column and swimlane. A subtask in another column stays in place and shows a link to its parent. "Under parent"
  (the default on flat lists) groups all subtasks of a parent, from all columns.
- **Subtask summary.** A parent card shows one row below its details: "Subtasks", the done/total counter, a bar with
  one segment for each status, and a chevron. Point to the row to see the count for each status. Click the row to see
  all subtasks of the parent, also the completed ones, with their status and assignee. Click a subtask to open it. Click
  the row again, press Escape, or click outside the list to close it. The Jira subtask cards on the board stay as Jira
  draws them.
- **Open a ticket.** A click on a subtask opens the Jira issue view over the board, as a click on a Jira card does.
  Ctrl or Cmd click and a middle click open the ticket in a new tab.
- **Status changes.** Off by default. When you turn on "Enable subtask status changes", the badges and the "Move here"
  action open a dialog. Select the subtasks and a destination, then confirm. Jiragami uses the Jira workflow
  transitions and never writes the status field. A subtask without a valid transition shows the reason.
- **Title tags.** A prefix such as `[WEB,API:BE]` shows as badges above the summary. The text of the card stays the
  same.
- **Toolbar button.** A click turns Jiragami on or off for the current Jira site. Other Jira sites keep their own
  state. On other sites, a click opens the settings.
- **Toolbar icon.** Gray: no Jira board on this page. In color (blue by default, twelve colors in the settings):
  Jiragami is active. Gray with an `OFF` badge: you turned Jiragami off for this site. A short origami animation
  plays when you turn it on or off. You can turn off the animation in the settings.
- **Toolbar context menu.** Right-click the button to select the grouping for the current board, or to open the
  options.
- **Settings.** The Jira sites where Jiragami runs (each with its own switch), the icon color, the grouping, the
  title tags with a live preview, the subtask status changes and a light or dark page. Chrome asks
  for access to each site that you add. "Copy diagnostics" copies a short report without site addresses or ticket
  data.

Jiragami lists every Jira Cloud site (`*.atlassian.net`) by default. After the install, the options page opens: click
"Allow access" once there, and Chrome grants access to all Jira Cloud sites. Nothing runs on a Jira site before that.
To use a site outside that entry, add its host, for example `your-team.atlassian.net`.

## Develop

```bash
pnpm install
pnpm build:dev    # numbers each build (0.0.0.1, 0.0.0.2, ...) so Chrome shows that a reload worked
pnpm build        # then load dist/ in chrome://extensions (Developer mode, Load unpacked)
pnpm test
```

Jira changes its page markup and its API from time to time. Jiragami keeps versioned board adapters
(`src/content/adapters/`) with saved page samples as test fixtures, a broad fallback adapter, and several Jira API
strategies (`src/content/issues.ts`). To see what a page used, check `data-jiragami-adapter` and `data-jiragami-api`
on the `<html>` element. See `AGENTS.md` for how to add an adapter.
