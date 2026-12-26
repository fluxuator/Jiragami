# src/shared

- Title prefixes live in `shared/title-prefixes.ts` and its split modules (`title-prefix-types.ts`,
  `title-prefix-regex.ts`, `title-prefix-validation.ts`, `title-prefix-detect.ts`). Production defaults are disabled
  with no organization rules. Never put organization-specific rules in production source. The compiled settings
  cache is a `WeakMap` keyed by the settings object. The exact Jira summary text must never be changed; only its
  display is formatted and `restoreTitle` must undo it. Cards, rows, issue summaries and previews use the same
  `TitleBadgesView` renderer in `content/render/title.tsx`. Density (`title-density.ts`) uses measured widths,
  hidden action button reserve, `ResizeObserver` and CSS container fallback.
- Prefix icons are plain SVG files under `src/shared/prefix-icons/` (Phosphor Icons bold, license in
  `public/licenses/phosphor.txt`), imported with `?raw` through the typed registry in `shared/prefix-icons.ts`.
  Do not accept arbitrary icon uploads or import an icon library at runtime.
