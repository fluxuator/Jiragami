import { JiraFacts } from 'shared/jira-facts'
import { Settings } from 'shared/settings'

export interface DiagnosticsInput {
  settings: Settings
  version: string
  userAgent: string
  sitesWithoutAccess: number
  reducedMotion: boolean
  darkMode: boolean
  /** One entry per open Jira tab that runs Jiragami. */
  jira: JiraFacts[]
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
        statusChanges: settings.statusChanges,
        appearance: settings.appearance,
      },
      titlePrefixes: {
        enabled: settings.titleTags.enabled,
        showIcons: settings.titleTags.showIcons,
        display: settings.titleTags.display,
        detection: settings.titleTags.detection,
        unknown: settings.titleTags.unknown,
        removePrefixes: settings.titleTags.removePrefixes,
        rules: settings.titleTags.rules.length,
      },
      page: { reducedMotion: input.reducedMotion, darkMode: input.darkMode },
      jira: input.jira,
    },
    null,
    2
  )
}
