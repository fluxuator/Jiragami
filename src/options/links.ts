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
  // The repository is hosted on the company GitLab. The store package must not name it, so no public URL is set yet.
  project: null,
  issues: null,
  support: null,
  website: 'https://shkodiak.com',
  privacy: null,
  kofi: 'https://ko-fi.com/fluxuator',
}
