import { diagnostics } from 'options/diagnostics'
import { FACTS_REQUEST, JiraFacts, readFacts } from 'shared/jira-facts'
import { isGranted } from 'shared/permissions'
import { loadSettings } from 'shared/settings'

/**
 * What Jiragami stores and sends. Check it against the code when that changes: settings in `chrome.storage.sync`, the
 * state of the tabs in `chrome.storage.session`, Jira REST calls to the open Jira site only. Writes: rank changes of a
 * gather, and confirmed status changes.
 */
export const PRIVACY = [
  'Jiragami keeps its settings in Chrome storage. When Chrome sync is on, Chrome copies them to your other devices.',
  'On the Jira sites that you add, Jiragami reads the board and asks the Jira API of that site for ticket data. It ' +
    'uses your Jira session in this browser. Ticket data stays in the tab.',
  'Jiragami changes Jira in two ways. Gathering subtasks changes their order for the whole team: after you confirm ' +
    'it, or by itself when you turn on Auto-gather. A status changes only when you turn on status changes and confirm ' +
    'a move.',
  'Jiragami sends no data to other servers. It has no analytics and no tracking. Links open only when you click them.',
].join('\n\n')

/** Asks each open tab. A tab without Jiragami does not answer. */
async function openJiraFacts(): Promise<JiraFacts[]> {
  const tabs = await chrome.tabs.query({})
  const answers = await Promise.all(
    tabs.map(({ id }) =>
      id === undefined ? Promise.resolve(null) : chrome.tabs.sendMessage(id, FACTS_REQUEST).then(readFacts, () => null)
    )
  )
  const facts = answers.filter((answer) => answer !== null)

  // Ten tabs of one board say the same thing once.
  return [...new Map(facts.map((answer) => [JSON.stringify(answer), answer])).values()]
}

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
    jira: await openJiraFacts(),
  })
}
