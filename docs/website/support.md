# Jiragami support

Jiragami is a Chrome extension that folds Jira subtasks back under their parent card, shows the progress of the
subtasks and turns title prefixes into badges. It is free. It works in your browser with your own Jira session.

The [product page](https://www.shkodiak.com/jiragami) has the Chrome Web Store link. You can also
[build it from source](https://github.com/fluxuator/Jiragami#get-started).

## Getting started

1. Open your Jira board and click the Jiragami toolbar button. Chrome asks for access to that site.
2. Jira Cloud sites (`*.atlassian.net`) work with one click. Add other Jira sites in the settings.
3. After that, a click on the toolbar button opens the popup, with the switch for the current site.

## Common questions

**Nothing changes on the board.** Jiragami runs only on sites you allow. A gray toolbar icon means that there is no
Jira board on the page. An `OFF` badge means that Jiragami is off for this site.

**Why is a subtask not below its parent?** On boards, "Within column" is the default. It moves a subtask only when it
is in the same column and swimlane as its parent. Only cards that Jira has loaded can be gathered.

**Does Jiragami change anything in Jira?** Gathering subtasks changes their order for the whole team. Jiragami never
changes a ticket status.

**Which Jira versions work?** Jiragami is checked on Jira Cloud. Jira Server and Data Center are not checked. Jira
changes its pages without notice, so something can stop working.

**How do I remove everything?** Remove the extension.

## Diagnostics

Open Settings and click "Copy diagnostics", with a Jira tab open. The short report has no site addresses or ticket
data, and it includes the Jira build number.

## Contact

For bugs and feature ideas, open an issue at https://github.com/fluxuator/Jiragami/issues. For anything else, use the
contact details in the Legal Notice at https://www.shkodiak.com/imprint. Do not send ticket data from your company.

## Support the project

Jiragami is free. Support is voluntary: https://ko-fi.com/fluxuator.
