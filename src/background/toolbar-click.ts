import { parseSite } from 'shared/domains'
import { isGranted, requestAccess } from 'shared/permissions'
import { Settings } from 'shared/settings'
import { AWAITING_SITE, isJiraSite, SiteTab } from 'shared/site-switch'

/** Not in the manifest: Chrome sends no click event for a tab that has a popup, and the first click must add the site. */
export const POPUP = 'toolbar-popup.html'

interface ToolbarClickDeps {
  /** The settings as far as the worker knows them now. A click cannot wait for the storage. */
  settings: () => Settings
  enable: (site: SiteTab) => Promise<boolean>
}

export interface ToolbarClick {
  click: (tab: chrome.tabs.Tab) => Promise<void>
  /** Gives a tab the popup when its site has access. Chrome forgets the popup of a tab when a page loads. */
  sync: (tabId: number, url: string | undefined) => Promise<void>
  syncAll: () => Promise<void>
}

function hostOf(url: string | undefined): string | null {
  const parsed = url ? parseSite(url) : null

  return parsed && !('error' in parsed) && !parsed.broad ? parsed.entry : null
}

async function openPopup(tabId: number): Promise<void> {
  try {
    await chrome.action.setPopup({ tabId, popup: POPUP })
    // Chrome 127 and later. An older one gets the settings page.
    await chrome.action.openPopup()
  } catch {
    await chrome.runtime.openOptionsPage()
  }
}

/** The first click on a Jira site asks for access and turns Jiragami on. After that, the tab has the popup. */
export function createToolbarClick({ settings, enable }: ToolbarClickDeps): ToolbarClick {
  async function add(site: SiteTab): Promise<void> {
    // Chrome accepts the question only in the click itself, so nothing may be awaited before it.
    const access = isGranted(site.host)
    const request = requestAccess(site.host).catch(() => null)

    // The worker can stop while the question is open. The note lets the next one finish.
    void chrome.storage.session.set({ [AWAITING_SITE]: site })

    const [hadAccess, granted] = await Promise.all([access, request])

    await chrome.storage.session.remove(AWAITING_SITE)
    if (hadAccess || granted === null) {
      await openPopup(site.tabId)
    } else if (granted && (await enable(site))) {
      await chrome.action.setPopup({ tabId: site.tabId, popup: POPUP })
    }
  }

  async function sync(tabId: number, url: string | undefined): Promise<void> {
    const host = hostOf(url)
    const popup = host && (await isGranted(host)) ? POPUP : ''

    // The tab can be gone by now.
    await chrome.action.setPopup({ tabId, popup }).catch(() => undefined)
  }

  return {
    async click({ id: tabId, url }) {
      if (tabId === undefined) {
        return
      }

      const host = hostOf(url)

      await (host && isJiraSite(settings(), host) ? add({ host, tabId }) : openPopup(tabId))
    },
    sync,
    async syncAll() {
      const tabs = await chrome.tabs.query({})

      await Promise.all(tabs.map(({ id, url }) => (id === undefined ? Promise.resolve() : sync(id, url))))
    },
  }
}
