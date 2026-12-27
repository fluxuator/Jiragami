# Privacy policy

Jiragami is a Chrome extension. It runs in your browser. The author gets no data from it.

## What Jiragami reads

- On the Jira sites that you add, Jiragami reads the board and issue pages.
- It asks the Jira API of the same site for ticket data: summary, status, type, assignee, parent and fix version. It also
  reads the column setup of the board. It uses your Jira session in this browser.
- When you click the toolbar button, it reads the address of the current tab to find the site.

Ticket data stays in the tab. Jiragami does not store it.

## What Jiragami stores

- Your settings, in Chrome sync storage: the Jira sites, the sites where you turned it off, column choices, the boards with
  Auto-gather, title prefix rules, appearance and the toolbar icon color and animation. When Chrome sync is on, Google copies these settings to your other devices.
- The state of the open tabs, in Chrome session storage. Chrome removes it when you close the browser.

To remove all of it, remove the extension.

## What Jiragami changes in Jira

- Gathering subtasks changes their order for the whole team. It happens after you confirm it, or by itself when you turn on
  Auto-gather.
- It never changes the status of a ticket.

## What Jiragami does not do

- It sends no data to the author or to other servers. It talks only to the Jira site that you have open.
- It has no analytics, no tracking and no advertising.
- It does not sell or share data.

Links to other sites open only when you click them.

## Contact

Ask a question in [GitHub issues](https://github.com/fluxuator/Jiragami/issues). To report a security problem, read
[SECURITY.md](https://github.com/fluxuator/Jiragami/blob/main/SECURITY.md).
