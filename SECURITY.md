# Security policy

## Supported versions

Only the latest released version of Jiragami receives security fixes.

## Reporting a vulnerability

Do not publish a security problem. Do not open a public issue for it.

Report it privately with [GitHub private vulnerability reporting](https://github.com/fluxuator/Jiragami/security/advisories/new)
(Security tab, "Report a vulnerability"). If you cannot use it, send an email to the author, Andrii Shkodiak. The Legal
Notice at https://www.shkodiak.com/imprint gives the address. Use the subject "Jiragami security".

Include the extension version, the Chrome version, the steps to reproduce and the possible effect. Do not include
ticket details, site addresses or cookies. The author answers in 7 days or less. A patch release contains the fix.

## Scope

Jiragami reads Jira in the browser with the session of the user. It sends no data to other servers. These reports
have high priority:

- Data goes out of the browser.
- Remote code runs.
- Jira changes without a confirmation.
- Jiragami gets access to a site that the user did not allow.
