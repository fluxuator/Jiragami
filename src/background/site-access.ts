import { isListed, matchesSite, toMatchPattern } from 'shared/domains'
import { isGranted, requestAccess } from 'shared/permissions'
import { isSiteEnabled, Settings, withSite } from 'shared/settings'

/** Start the permission request before yielding the toolbar click's user gesture. */
export function beginAccess(
  host: string,
  knownOrigins: readonly string[] | null = null
): Promise<{ hadAccess: boolean; granted: boolean }> {
  if (
    knownOrigins?.some((origin) => {
      const entry = /^https:\/\/([^/]+)\/\*$/.exec(origin)?.[1]

      return entry ? matchesSite(entry, host) : false
    })
  ) {
    return Promise.resolve({ hadAccess: true, granted: true })
  }

  const previous = isGranted(host)
  const priorOrigins = chrome.permissions.getAll()
  const request = requestAccess(host)

  return Promise.all([previous, priorOrigins, request]).then(async ([hadAccess, prior, granted]) => {
    const origin = toMatchPattern(host)

    if (granted && hadAccess && !prior.origins?.includes(origin)) {
      await chrome.permissions.remove({ origins: [origin] }).catch(() => false)
    }

    return { hadAccess, granted }
  })
}

/** Include narrow grants covered by a configured wildcard without requesting the entire wildcard. */
export function enabledPatterns(domains: string[], grantedConfigured: string[], grantedOrigins: string[]): string[] {
  const patterns = new Set(grantedConfigured)
  const covered = grantedConfigured
    .map((pattern) => /^https:\/\/([^/]+)\/\*$/.exec(pattern)?.[1])
    .filter(Boolean) as string[]

  for (const origin of grantedOrigins) {
    const host = /^https:\/\/([^/]+)\/\*$/.exec(origin)?.[1]

    if (!host || host.includes('*') || !isListed(domains, host) || isListed(covered, host)) {
      continue
    }
    patterns.add(toMatchPattern(host))
  }

  return [...patterns]
}

/** A new grant enables the site; a click on an already granted site toggles it. */
export function nextSiteSettings(settings: Settings, host: string, hadAccess: boolean): Settings | null {
  const listed = isListed(settings.domains, host)

  if (!listed && !matchesSite('*.atlassian.net', host)) {
    return null
  }

  const domains = listed ? settings.domains : [...settings.domains, host]
  const enabled = !listed || !hadAccess || !isSiteEnabled(settings, host)

  return { ...settings, domains, disabledSites: withSite(settings.disabledSites, host, enabled) }
}
