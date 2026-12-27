import { isListed, matchesSite, parseSite, WILDCARD } from 'shared/domains'
import { isGranted } from 'shared/permissions'

export interface SiteRowState {
  entry: string
  /** True when Chrome grants access to the entry. */
  granted: boolean
}

/**
 * The sites as they work now. A wildcard that Chrome does not grant as a whole is not a blocked site: the hosts under it
 * that Chrome grants take its place, as after the first click on the toolbar button.
 */
export async function siteRows(domains: readonly string[]): Promise<SiteRowState[]> {
  const rows = await Promise.all(domains.map(async (entry) => ({ entry, granted: await isGranted(entry) })))
  const hidden = rows.filter(({ entry, granted }) => !granted && entry.startsWith(WILDCARD)).map(({ entry }) => entry)

  if (hidden.length === 0) {
    return rows
  }

  const { origins = [] } = await chrome.permissions.getAll()
  const hosts = origins
    .map((origin) => parseSite(origin))
    .flatMap((site) => ('error' in site ? [] : [site.entry]))
    .filter((host) => isListed(hidden, host) && !domains.some((entry) => entry === host))
  const shown = rows.filter(({ entry }) => !hidden.includes(entry))

  return [...shown, ...[...new Set(hosts)].map((entry) => ({ entry, granted: true }))]
}

/** The entries that keep their access when this one goes: a wildcard that Chrome does not grant covers nothing. */
export const keptEntries = (domains: readonly string[], rows: readonly SiteRowState[], removed: string): string[] =>
  domains.filter(
    (entry) => entry !== removed && !(matchesSite(entry, removed) && !rows.some((row) => row.entry === entry))
  )
