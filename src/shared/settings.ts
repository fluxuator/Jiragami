import { devProfileTitleTags } from 'shared/dev-profile'
import { matchesSite, storedEntry } from 'shared/domains'
import { DEFAULT_ICON_THEME, IconTheme, isIconTheme } from 'shared/icon-themes'
import { parseTitleTagSettings, TitleTagSettings } from 'shared/title-prefixes'

/** The theme of the settings page. System follows the theme of the operating system. */
export type Appearance = 'system' | 'light' | 'dark'

const isAppearance = (value: unknown): value is Appearance =>
  value === 'system' || value === 'light' || value === 'dark'

export interface Settings {
  /** Jira hosts where the user turned Jiragami off in the toolbar popup. All other configured hosts are on. */
  disabledSites: string[]
  domains: string[]
  iconTheme: IconTheme
  animateIcon: boolean
  /** Lets the user change subtask statuses from parent cards. Off: Jiragami never writes to Jira. */
  statusChanges: boolean
  /** Per board ("host/board id"): the names of the columns that hide gathered subtasks. No entry: the last column. */
  hiddenColumns: Record<string, string[]>
  /** The boards ("host/board id") where Jiragami gathers subtasks by itself. This changes the order in Jira. */
  autoGatherBoards: string[]
  titleTags: TitleTagSettings
  appearance: Appearance
}

export const DEFAULT_SETTINGS: Settings = {
  disabledSites: [],
  // Jira Cloud is available for a site-specific permission request from the toolbar.
  domains: ['*.atlassian.net'],
  iconTheme: DEFAULT_ICON_THEME,
  animateIcon: true,
  statusChanges: false,
  hiddenColumns: {},
  autoGatherBoards: [],
  titleTags: parseTitleTagSettings(undefined),
  appearance: 'system',
}

const flag = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback)

const parseHosts = (raw: unknown, fallback: string[]): string[] =>
  Array.isArray(raw) ? [...new Set(raw.map(storedEntry).filter((value): value is string => value !== null))] : fallback

const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const parseHiddenColumns = (raw: unknown): Record<string, string[]> =>
  typeof raw === 'object' && raw !== null
    ? Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string[]] => isTextList(entry[1])))
    : {}

/** Fills gaps and drops garbage from whatever storage returns, so a stale or hand-edited value never crashes a page. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const domains = parseHosts(raw.domains, DEFAULT_SETTINGS.domains)

  return {
    disabledSites: parseHosts(raw.disabledSites, DEFAULT_SETTINGS.disabledSites),
    domains,
    iconTheme: isIconTheme(raw.iconTheme) ? raw.iconTheme : DEFAULT_SETTINGS.iconTheme,
    animateIcon: flag(raw.animateIcon, DEFAULT_SETTINGS.animateIcon),
    statusChanges: flag(raw.statusChanges, DEFAULT_SETTINGS.statusChanges),
    hiddenColumns: parseHiddenColumns(raw.hiddenColumns),
    autoGatherBoards: isTextList(raw.autoGatherBoards) ? raw.autoGatherBoards : DEFAULT_SETTINGS.autoGatherBoards,
    titleTags: parseTitleTagSettings(raw.titleTags),
    appearance: isAppearance(raw.appearance) ? raw.appearance : DEFAULT_SETTINGS.appearance,
  }
}

/** A host is on unless a disabled entry covers it: its own host, or a "*.parent" entry that the user switched off. */
export const isSiteEnabled = (settings: Settings, host: string): boolean =>
  !settings.disabledSites.some((site) => matchesSite(site, host))

/**
 * The list of disabled sites after the user turned one site on or off. Turning a host on also lifts a "*.parent"
 * entry that covers it: that switch covers every host under it. Turning a host off never touches other entries.
 */
export function withSite(disabledSites: string[], host: string, enabled: boolean): string[] {
  if (enabled) {
    return disabledSites.filter((site) => !matchesSite(site, host))
  }

  return [...disabledSites.filter((site) => site !== host), host]
}

export async function loadSettings(): Promise<Settings> {
  const raw = await chrome.storage.sync.get(null)

  if (!('titleTags' in raw)) {
    const seeded = devProfileTitleTags()

    if (seeded) {
      await chrome.storage.sync.set({ titleTags: seeded })

      return parseSettings({ ...raw, titleTags: seeded })
    }
  }

  return parseSettings(raw)
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await chrome.storage.sync.set(patch)
}
