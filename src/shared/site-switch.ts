import { isListed, matchesSite } from 'shared/domains'
import { Settings } from 'shared/settings'

/** The Jira site of a tab. */
export interface SiteTab {
  host: string
  tabId: number
}

/** Sent by the toolbar popup to the worker. The worker outlives the popup, so it makes the change. */
export interface SetSiteMessage extends SiteTab {
  type: 'jiragami:set-site'
  enabled: boolean
}

/** The key in session storage of the site that waits for the answer to Chrome's access question. */
export const AWAITING_SITE = 'awaitingSite'

export const PING = { type: 'jiragami:ping' } as const

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

export const isPing = (value: unknown): boolean => isObject(value) && value.type === PING.type

export const isSiteTab = (value: unknown): value is SiteTab =>
  isObject(value) && typeof value.host === 'string' && typeof value.tabId === 'number'

export const isSetSiteMessage = (value: unknown): value is SetSiteMessage =>
  isObject(value) && value.type === 'jiragami:set-site' && typeof value.enabled === 'boolean' && isSiteTab(value)

/** Jira Cloud always, and the sites that the user added in the settings. */
export const isJiraSite = (settings: Settings, host: string): boolean =>
  isListed(settings.domains, host) || matchesSite('*.atlassian.net', host)
