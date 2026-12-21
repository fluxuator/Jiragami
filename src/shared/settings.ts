import { normalizeDomain } from 'shared/domains'
import { DEFAULT_ICON_THEME, IconTheme, isIconTheme } from 'shared/icon-themes'

export const DEFAULT_DOMAIN = 'your-team.atlassian.net'

export interface Settings {
  enabled: boolean
  collapseByDefault: boolean
  domains: string[]
  iconTheme: IconTheme
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  collapseByDefault: true,
  domains: [DEFAULT_DOMAIN],
  iconTheme: DEFAULT_ICON_THEME,
}

/** Fills gaps and drops garbage from whatever storage returns, so a stale or hand-edited value never crashes a page. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const domains = Array.isArray(raw.domains)
    ? [...new Set(raw.domains.map((value) => normalizeDomain(String(value))).filter((value) => value !== null))]
    : DEFAULT_SETTINGS.domains

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SETTINGS.enabled,
    collapseByDefault:
      typeof raw.collapseByDefault === 'boolean' ? raw.collapseByDefault : DEFAULT_SETTINGS.collapseByDefault,
    domains,
    iconTheme: isIconTheme(raw.iconTheme) ? raw.iconTheme : DEFAULT_SETTINGS.iconTheme,
  }
}

export async function loadSettings(): Promise<Settings> {
  return parseSettings(await chrome.storage.sync.get(null))
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await chrome.storage.sync.set(patch)
}
