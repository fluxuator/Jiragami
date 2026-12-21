import { isListed, toMatchPattern } from 'shared/domains'

/** True when Chrome grants the entry. A wildcard grant covers the hosts under it, so an exact host can be granted too. */
export const isGranted = (entry: string): Promise<boolean> =>
  chrome.permissions.contains({ origins: [toMatchPattern(entry)] })

/**
 * Asks Chrome for one entry. Only from a user gesture: the call must be the first await after the click. Chrome shows
 * its own prompt, which names the wider scope of a wildcard.
 */
export const requestAccess = (entry: string): Promise<boolean> =>
  chrome.permissions.request({ origins: [toMatchPattern(entry)] })

/**
 * Revokes the Chrome access of a removed entry, unless one of the entries that stay still covers it. Removing an exact
 * host never takes away a wildcard that covers it, and removing a wildcard leaves the exact hosts that Chrome still
 * grants on their own. The hosts that lost their access show "No access" and can be allowed again.
 */
export async function revokeAccess(removed: string, remaining: readonly string[]): Promise<boolean> {
  if (isListed(remaining, removed)) {
    return false
  }

  return chrome.permissions.remove({ origins: [toMatchPattern(removed)] })
}
