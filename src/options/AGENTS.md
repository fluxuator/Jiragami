# Settings page

- Preact with the shared parts of `@fluxuator/plugwright` (`/settings`, `/ui`, CSS layers). `app.tsx` builds the
  page. `use-settings.ts` reloads on storage and permission changes. One file per card: `sites-card.tsx`,
  `preferences-card.tsx`, `toolbar-icon-section.tsx`, `title-tags-card.tsx`. No `innerHTML`.
- Do not use `mountSettings`: it keeps the theme in local storage, and Jiragami syncs it in the `appearance` setting.
- Title prefixes: `prefix-rules.tsx`, `prefix-picker.tsx`, `draft-field.tsx`, `use-title-tags.ts` (debounced save).
  `title-preview.tsx` and the rule badges use the board renderer (`content/render/title.tsx` and `title-tags.module.scss`),
  so the preview is the real badge.
- `dev-profile.tsx` adds the development-only reset action and is replaced by `dev-profile.stub.ts` in production.
- Public links are in `links.ts`: a null link hides its button. The diagnostic report (`diagnostics.ts`) is an
  allowlist of counts and options only, never rule text.
