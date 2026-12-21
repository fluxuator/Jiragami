# Jiragami

**Jiragami. Fold the chaos.**

Chrome extension. Folds Jira sub-tickets under their parent ticket and nests them visually.

- The toolbar button turns Jiragami on and off (badge `off` when disabled).
- The options page sets the domains where it runs (default `your-team.atlassian.net`) and whether sub-tickets are
  folded by default.
- The options page also picks the toolbar icon theme: Blue, Mist or Graphite. The icons come from the ribbon set in
  `assets/icons/` and `public/icons/`. Chrome asks for access to each domain that you add.

## Develop

```bash
pnpm install
pnpm build:dev    # numbers each build (0.0.0.1, 0.0.0.2, ...) so Chrome shows that a reload worked
pnpm build        # then load dist/ in chrome://extensions (Developer mode, Load unpacked)
pnpm test
```

The Jira selectors are in `src/content/jira-adapter.ts`.
