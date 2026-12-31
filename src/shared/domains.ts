/**
 * A site entry is what the user listed and what storage keeps: an exact host ("team.atlassian.net") or every host
 * under a parent ("*.atlassian.net"). It never keeps a scheme or a path. Chrome's match pattern is derived from it.
 */
export const WILDCARD = '*.'

const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/
const SCHEME = /^([a-z][a-z0-9+.-]*):\/\//

export interface SiteEntry {
  /** The canonical entry: "team.atlassian.net" or "*.atlassian.net". */
  entry: string
  /** The Chrome match pattern for the entry: "https://team.atlassian.net/*". */
  pattern: string
  /** True for "*.parent": one switch and one permission cover every host under the parent. */
  broad: boolean
}

export type SiteParse = SiteEntry | { error: string }

const NOT_A_SITE = 'That is not a site address. Enter a host, for example your-team.atlassian.net.'

/** The reason an authority (host part of the input) is not a site, or null when it is one. */
function authorityProblem(authority: string): string | null {
  const broad = authority.startsWith(WILDCARD)
  const host = broad ? authority.slice(WILDCARD.length) : authority

  if (authority === '*') {
    return 'Do not use a wildcard for every site. Use *.your-domain.net, for example *.atlassian.net.'
  }
  if (authority.includes('*') && (!broad || host.includes('*'))) {
    return 'Put the wildcard first, for example *.atlassian.net.'
  }
  if (broad && !host.includes('.')) {
    return 'Put a domain after the wildcard, for example *.atlassian.net.'
  }
  if (host.includes(':')) {
    return 'Enter the host without a port.'
  }
  if (!HOST.test(host)) {
    return NOT_A_SITE
  }

  return null
}

/**
 * Reads what the user typed: "team.atlassian.net", "https://team.atlassian.net/jira", "*.atlassian.net" or
 * "https://*.atlassian.net/*". A missing scheme means https. Only https is accepted, a port is not, and a wildcard is
 * allowed only as "*." in front of a domain with at least two labels. Anything else is an error that says why.
 */
export function parseSite(input: string): SiteParse {
  const text = input.trim().toLowerCase()

  if (text === '') {
    return { error: 'Enter a Jira site, for example your-team.atlassian.net.' }
  }
  if (/\s/.test(text)) {
    return { error: 'Remove the spaces from the site address.' }
  }

  const scheme = SCHEME.exec(text)

  if (scheme && scheme[1] !== 'https') {
    return { error: 'Use https. Jira Cloud sites are https only.' }
  }

  // The part before the first "/", "?" or "#". The path, query and hash are not part of a site.
  const authority = text.replace(SCHEME, '').split(/[/?#]/)[0] ?? ''

  const problem = authorityProblem(authority)

  if (problem) {
    return { error: problem }
  }

  const broad = authority.startsWith(WILDCARD)
  const host = broad ? authority.slice(WILDCARD.length) : authority

  const entry = broad ? `${WILDCARD}${host}` : host

  return { entry, pattern: toMatchPattern(entry), broad }
}

/** The Chrome match pattern for a site entry. The same for a host and for "*.parent". */
export function toMatchPattern(entry: string): string {
  return `https://${entry}/*`
}

/**
 * True when the site entry covers the host. "*.atlassian.net" covers "team.atlassian.net" and deeper hosts, but not
 * "atlassian.net" itself.
 */
export function matchesSite(entry: string, host: string): boolean {
  if (entry === host) {
    return true
  }

  return entry.startsWith(WILDCARD) && !host.startsWith(WILDCARD) && host.endsWith(`.${entry.slice(WILDCARD.length)}`)
}

/** True when one of the site entries covers the host. */
export const isListed = (entries: readonly string[], host: string): boolean =>
  entries.some((entry) => matchesSite(entry, host))

/** Reads a new site from the add field. An entry that a listed entry already covers is an error. */
export function readSite(input: string, entries: readonly string[]): SiteParse {
  const parsed = parseSite(input)

  if ('error' in parsed) {
    return parsed
  }

  if (entries.includes(parsed.entry)) {
    return { error: 'This site is already in the list.' }
  }

  const cover = entries.find((entry) => matchesSite(entry, parsed.entry))

  return cover ? { error: `${cover} already includes this site.` } : parsed
}

/** A stored entry, read again: old values stay valid, anything that no longer parses is dropped. */
export function storedEntry(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null
  }

  const parsed = parseSite(raw)

  return 'error' in parsed ? null : parsed.entry
}
