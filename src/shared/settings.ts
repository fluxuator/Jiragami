import { matchesSite, storedEntry } from 'shared/domains'
import { DEFAULT_ICON_THEME, IconTheme, isIconTheme } from 'shared/icon-themes'
import { parseTitleTagSettings, TitleTagSettings } from 'shared/title-tags'

/** Within column: subtasks in the column and swimlane of their parent. Under parent: all subtasks of the parent. */
export type GroupingMode = 'column' | 'parent'

/** "auto" is "column" on a board with columns and "parent" on a flat list. */
export type GroupingSetting = 'auto' | GroupingMode

/** The theme of the settings page. System follows the theme of the operating system. */
export type Appearance = 'system' | 'light' | 'dark'

const isAppearance = (value: unknown): value is Appearance =>
  value === 'system' || value === 'light' || value === 'dark'

export interface Settings {
  /** Jira hosts where the user turned Jiragami off with the toolbar button. All other configured hosts are on. */
  disabledSites: string[]
  domains: string[]
  iconTheme: IconTheme
  animateIcon: boolean
  /** Lets the user change subtask statuses from parent cards. Off: Jiragami never writes to Jira. */
  statusChanges: boolean
  grouping: GroupingSetting
  /** Grouping chosen for one board or view, by `viewKey`. It wins over `grouping`. */
  boardGrouping: Record<string, GroupingMode>
  titleTags: TitleTagSettings
  appearance: Appearance
}

export const DEFAULT_SETTINGS: Settings = {
  disabledSites: [],
  // Every Jira Cloud site. Chrome asks for access to it once, from the settings page. Until then it stays "No access".
  domains: ['*.atlassian.net'],
  iconTheme: DEFAULT_ICON_THEME,
  animateIcon: true,
  statusChanges: false,
  grouping: 'auto',
  boardGrouping: {},
  titleTags: parseTitleTagSettings(undefined),
  appearance: 'system',
}

const isGroupingMode = (value: unknown): value is GroupingMode => value === 'column' || value === 'parent'

function parseBoardGrouping(raw: unknown): Record<string, GroupingMode> {
  if (typeof raw !== 'object' || raw === null) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(raw).filter((entry): entry is [string, GroupingMode] => isGroupingMode(entry[1]))
  )
}

const flag = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback)

const parseHosts = (raw: unknown, fallback: string[]): string[] =>
  Array.isArray(raw) ? [...new Set(raw.map(storedEntry).filter((value): value is string => value !== null))] : fallback

/** Fills gaps and drops garbage from whatever storage returns, so a stale or hand-edited value never crashes a page. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const domains = parseHosts(raw.domains, DEFAULT_SETTINGS.domains)

  return {
    disabledSites: parseHosts(raw.disabledSites, DEFAULT_SETTINGS.disabledSites),
    domains,
    iconTheme: isIconTheme(raw.iconTheme) ? raw.iconTheme : DEFAULT_SETTINGS.iconTheme,
    animateIcon: flag(raw.animateIcon, DEFAULT_SETTINGS.animateIcon),
    statusChanges: flag(raw.statusChanges, DEFAULT_SETTINGS.statusChanges),
    grouping: raw.grouping === 'auto' || isGroupingMode(raw.grouping) ? raw.grouping : DEFAULT_SETTINGS.grouping,
    boardGrouping: parseBoardGrouping(raw.boardGrouping),
    titleTags: parseTitleTagSettings(raw.titleTags),
    appearance: isAppearance(raw.appearance) ? raw.appearance : DEFAULT_SETTINGS.appearance,
  }
}

/** The grouping of one view: the choice for the view, else the general choice, else the default of the view kind. */
export function groupingFor(settings: Settings, viewKey: string, hasColumns: boolean): GroupingMode {
  const chosen = settings.boardGrouping[viewKey] ?? settings.grouping

  return chosen === 'auto' ? (hasColumns ? 'column' : 'parent') : chosen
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
  return parseSettings(await chrome.storage.sync.get(null))
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await chrome.storage.sync.set(patch)
}
