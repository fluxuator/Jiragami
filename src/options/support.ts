import { diagnostics } from 'options/diagnostics'
import { LINKS } from 'options/links'
import { ask, byId, toast } from 'options/ui'
import { isGranted } from 'shared/permissions'
import { loadSettings } from 'shared/settings'

/**
 * What Jiragami stores and sends. Check it against the code when that changes: settings in `chrome.storage.sync`, the
 * open panels in `chrome.storage.local`, Jira REST calls to the open Jira site only, writes only after a confirmed
 * status change.
 */
const PRIVACY = [
  'Jiragami keeps its settings in Chrome storage. When Chrome sync is on, Chrome copies them to your other devices.',
  'On the Jira sites that you add, Jiragami reads the board and asks the Jira API of that site for ticket data. It ' +
    'uses your Jira session in this browser. Ticket data stays in the tab.',
  'Jiragami changes Jira only when you turn on status changes and confirm a move.',
  'Jiragami sends no data to other servers. It has no analytics and no tracking. Links open only when you click them.',
].join('\n\n')

/** Shows a link only when it is configured. A missing link hides its button. */
function link(id: string, href: string | null): boolean {
  const element = byId<HTMLAnchorElement>(id)

  element.hidden = href === null
  if (href !== null) {
    element.href = href
  }

  return href !== null
}

async function copyDiagnostics(): Promise<void> {
  const settings = await loadSettings()
  const access = await Promise.all(settings.domains.map((entry) => isGranted(entry)))
  const text = diagnostics({
    settings,
    version: chrome.runtime.getManifest().version,
    userAgent: navigator.userAgent,
    sitesWithoutAccess: access.filter((granted) => !granted).length,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    darkMode: document.documentElement.classList.contains('dark'),
  })

  try {
    await navigator.clipboard.writeText(text)
    toast('Diagnostics copied.')
  } catch {
    // No clipboard access: show the text, so the user can copy it by hand.
    await ask({ title: 'Diagnostics', message: text })
  }
}

export function initSupport(): void {
  const manifest = chrome.runtime.getManifest()

  byId('version').textContent = `v${manifest.version}`
  if (LINKS.project === null) {
    // Shown to developers only: the page hides the project link until a public URL is configured.
    console.warn('Jiragami: no public project URL in options/links.ts. The GitHub link stays hidden.')
  }
  link('project-link', LINKS.project)
  link('report-issue', LINKS.issues)
  link('contact-support', LINKS.support)
  byId('kofi-row').hidden = !link('kofi', LINKS.kofi)

  const website = link('website', LINKS.website)

  byId('links-dot').hidden = !website
  byId('copy-diagnostics').addEventListener('click', () => void copyDiagnostics())
  byId('privacy').addEventListener('click', () => {
    if (LINKS.privacy) {
      window.open(LINKS.privacy, '_blank', 'noopener')
    } else {
      void ask({ title: 'Privacy', message: PRIVACY })
    }
  })
}
