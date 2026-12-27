# Development

You need Node.js and pnpm (the version is in `package.json`). Load `dist/` as an unpacked extension to try a build.

## Commands

```bash
pnpm install
pnpm build:dev    # numbers each build (0.0.0.1, 0.0.0.2, ...) so Chrome shows that a reload worked
pnpm build        # then load dist/ in chrome://extensions (Developer mode, Load unpacked)
pnpm test
```

`pnpm check` runs the full gate that CI runs: format, lint, types, tests and build.

## Follow Jira changes

Jira changes its page markup and its API from time to time. For this, Jiragami has:

- versioned board adapters (`src/content/adapters/`) with saved page samples as test fixtures
- a broad fallback adapter
- some Jira API strategies (`src/content/jira-search.ts`)

To see what a page used, examine `data-jiragami-adapter` and `data-jiragami-api` on the `<html>` element. [AGENTS.md](../src/content/AGENTS.md)
tells you how to add an adapter.

## Layout

| Path               | Content                                              |
| ------------------ | ---------------------------------------------------- |
| `src/content/`     | The board: grouping, folding, gathering, popovers    |
| `src/options/`     | The settings page                                    |
| `src/popup/`       | The popup of the toolbar button                      |
| `src/background/`  | The service worker                                   |
| `src/shared/`      | Settings, title prefixes and other common code       |
| `src/entrypoints/` | Build entries                                        |
| `scripts/`         | Packaging, Jira token sync and the local dev profile |

## Release

The Release workflow runs on every push to `main`. It runs semantic-release, which sets the version from the commit
messages, commits `CHANGELOG.md` and the version in `package.json` to `main`, and attaches `jiragami-<version>.zip` to
the GitHub release. It pushes with the deploy key in the secret `RELEASE_DEPLOY_KEY`. A second job signs that file and attaches
`jiragami-<version>.intoto.jsonl`. To check a download:

```bash
gh attestation verify jiragami-<version>.zip --repo fluxuator/Jiragami
```
