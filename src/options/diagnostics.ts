import { Settings } from 'shared/settings'

export interface DiagnosticsInput {
  settings: Settings
  version: string
  userAgent: string
  sitesWithoutAccess: number
  reducedMotion: boolean
  darkMode: boolean
}

/**
 * The diagnostic report that the user can copy into a message. It is an allowlist: each field is named here. No site
 * address, board, ticket, scope name, account or cookie goes in. Only counts and plain options.
 */
export function diagnostics(input: DiagnosticsInput): string {
  const { settings } = input

  return JSON.stringify(
    {
      extension: 'Jiragami',
      version: input.version,
      chrome: /Chrome\/(\d+)/.exec(input.userAgent)?.[1] ?? 'unknown',
      sites: {
        count: settings.domains.length,
        disabled: settings.disabledSites.length,
        withoutAccess: input.sitesWithoutAccess,
      },
      settings: {
        iconTheme: settings.iconTheme,
        animateIcon: settings.animateIcon,
        grouping: settings.grouping,
        boardOverrides: Object.keys(settings.boardGrouping).length,
        statusChanges: settings.statusChanges,
        appearance: settings.appearance,
      },
      titleTags: {
        enabled: settings.titleTags.enabled,
        showIcons: settings.titleTags.showIcons,
        projectSeparator: settings.titleTags.projectSeparator,
        scopeSeparator: settings.titleTags.scopeSeparator,
        scopes: settings.titleTags.scopes.length,
      },
      page: { reducedMotion: input.reducedMotion, darkMode: input.darkMode },
    },
    null,
    2
  )
}
