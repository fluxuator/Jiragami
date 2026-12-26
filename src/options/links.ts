/**
 * The public pages of Jiragami. A null link hides its button or link on the settings page. Fill them in before a
 * store release: the settings page must never point to a demo or a private address.
 */
export interface Links {
  /** The public project page, for example the source repository. */
  project: string | null
  /** Where users report an issue. */
  issues: string | null
  /** A support address, as a `mailto:` link or a page. */
  support: string | null
  website: string | null
  /** The published privacy policy. Without it, the settings page shows the privacy statement in a dialog. */
  privacy: string | null
  kofi: string | null
}

export const LINKS: Links = {
  project: 'https://github.com/fluxuator/Jiragami',
  issues: 'https://github.com/fluxuator/Jiragami/issues/new',
  support: `mailto:fluxuator@gmail.com?subject=${encodeURIComponent('Jiragami - Support request')}`,
  website: 'https://shkodiak.com',
  // No published policy page yet: the settings page shows the privacy statement in a dialog.
  privacy: null,
  kofi: 'https://ko-fi.com/fluxuator',
}
