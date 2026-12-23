# Settings page

- One module per card (`sites.ts`, `toolbar-icon.ts`, `subtasks.ts`, `preferences.ts`, `title-tags-form.ts`,
  `support.ts`), plain DOM, no `innerHTML`. The title prefix form uses `title-tags-preview.ts` for the live card
  preview, `prefix-pickers.ts` for icon and color popovers, and the board renderer (`content/render/title.tsx` and
  `title-tags.css`) so the preview is the real badge. `dev-profile.ts` adds the development-only reset action and is
  replaced by `dev-profile.stub.ts` in production. Public links are in `options/links.ts`: a null link hides its
  button. The diagnostic report (`diagnostics.ts`) is an allowlist of counts and options only, never rule text.
