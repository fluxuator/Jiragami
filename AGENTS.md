# AGENTS.md

Shared instructions for AI coding agents on Jiragami. Claude Code reads this file through `CLAUDE.md`.

Jiragami. Fold the chaos. Jiragami is a Chrome extension (Manifest V3, TypeScript, plain DOM, Vite, Vitest) that makes Jira lists readable. The
toolbar button turns it on and off. It folds sub-tickets under their parent ticket and nests them visually.

## Commands

`pnpm build`, `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm check-types`, `pnpm package`.
Run lint, format check, types, tests and build before you say "done", and report the real results.
Load `dist/` as an unpacked extension to try it.

## Conventions

- `src/background/` (toolbar button, content script registration), `src/content/` (runs in Jira, plain DOM, no
  framework), `src/options/` (settings page), `src/shared/` (settings, domains), `src/testing/`.
- The content script is built on its own (`vite.content.config.ts`) as one classic file. Do not import chunks into it.
- Everything that knows the Jira markup is in `src/content/jira-adapter.ts`. Change selectors only there.
- Use path aliases (`shared/`, `content/`, ...), not relative imports. Specs are `*.spec.ts` next to the code.
- Write the test first. Do not test plain config rules.
- Single quotes, no semicolons, 120-character lines. File names are kebab-case.
- No em dashes or en dashes anywhere. Use a hyphen.
- The Git host is GitHub. Use `gh`. Commit body lines are at most 100 characters.
- Commit, push and merge only when the user asks.
