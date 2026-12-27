import { isListed, toMatchPattern } from 'shared/domains'
import { Settings, withSite } from 'shared/settings'
import { isJiraSite } from 'shared/site-switch'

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

/** The settings with this site on or off, or null for a host that is not a Jira site. */
export function nextSiteSettings(settings: Settings, host: string, enabled: boolean): Settings | null {
  if (!isJiraSite(settings, host)) {
    return null
  }

  const domains = isListed(settings.domains, host) ? settings.domains : [...settings.domains, host]

  return { ...settings, domains, disabledSites: withSite(settings.disabledSites, host, enabled) }
}
