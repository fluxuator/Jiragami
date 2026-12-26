import { diagnostics } from 'options/diagnostics'
import { isGranted } from 'shared/permissions'
import { loadSettings } from 'shared/settings'

/**
 * What Jiragami stores and sends. Check it against the code when that changes: settings in `chrome.storage.sync`, the
 * open panels in `chrome.storage.local`, Jira REST calls to the open Jira site only, writes only after a confirmed
 * status change.
 */
export const PRIVACY = [
  'Jiragami keeps its settings in Chrome storage. When Chrome sync is on, Chrome copies them to your other devices.',
  'On the Jira sites that you add, Jiragami reads the board and asks the Jira API of that site for ticket data. It ' +
    'uses your Jira session in this browser. Ticket data stays in the tab.',
  'Jiragami changes Jira only when you turn on status changes and confirm a move.',
  'Jiragami sends no data to other servers. It has no analytics and no tracking. Links open only when you click them.',
].join('\n\n')

export async function diagnosticsReport(): Promise<string> {
  const settings = await loadSettings()
  const access = await Promise.all(settings.domains.map((entry) => isGranted(entry)))

  return diagnostics({
    settings,
    version: chrome.runtime.getManifest().version,
    userAgent: navigator.userAgent,
    sitesWithoutAccess: access.filter((granted) => !granted).length,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    darkMode: document.documentElement.classList.contains('dark'),
  })
}
