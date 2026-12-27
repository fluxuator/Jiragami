import { useCallback, useEffect, useState } from 'preact/hooks'
import { isListed, parseSite } from 'shared/domains'
import { isGranted, requestAccess } from 'shared/permissions'
import { isSiteEnabled, loadSettings, Settings } from 'shared/settings'
import { AWAITING_SITE, isJiraSite, SetSiteMessage, SiteTab } from 'shared/site-switch'

export interface PopupState {
  settings: Settings
  /** The Jira site of the open tab, or null when the tab shows something else. */
  site: SiteTab | null
  granted: boolean
  enabled: boolean
}

async function read(): Promise<PopupState> {
  const [settings, [tab]] = await Promise.all([
    loadSettings(),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ])
  const parsed = tab?.url ? parseSite(tab.url) : null

  if (!parsed || 'error' in parsed || parsed.broad || tab?.id === undefined || !isJiraSite(settings, parsed.entry)) {
    return { settings, site: null, granted: false, enabled: false }
  }

  const host = parsed.entry
  const granted = await isGranted(host)

  return {
    settings,
    site: { host, tabId: tab.id },
    granted,
    enabled: granted && isListed(settings.domains, host) && isSiteEnabled(settings, host),
  }
}

/** The answer of the user to Chrome's question. It must be asked in the click itself, before any other wait. */
async function askAccess(site: SiteTab): Promise<boolean> {
  // Chrome may close this popup with its question. The worker then finishes the switch from this note.
  void chrome.storage.session.set({ [AWAITING_SITE]: site })

  const granted = await requestAccess(site.host).catch(() => false)

  await chrome.storage.session.remove(AWAITING_SITE)

  return granted
}

export function useSite(): {
  state: PopupState | null
  error: string | null
  change: (enabled: boolean) => Promise<void>
} {
  const [state, setState] = useState<PopupState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refresh = useCallback(async () => setState(await read()), [])

  useEffect(() => {
    const { storage, permissions } = chrome
    const update = (): void => void refresh()

    storage.onChanged.addListener(update)
    permissions.onAdded.addListener(update)
    permissions.onRemoved.addListener(update)
    update()

    return () => {
      storage.onChanged.removeListener(update)
      permissions.onAdded.removeListener(update)
      permissions.onRemoved.removeListener(update)
    }
  }, [refresh])

  async function change(enabled: boolean): Promise<void> {
    if (!state?.site) {
      return
    }
    setError(null)
    if (enabled && !state.granted && !(await askAccess(state.site))) {
      setError('Chrome did not allow access to this site, so Jiragami stays off.')
    } else {
      const message: SetSiteMessage = { type: 'jiragami:set-site', ...state.site, enabled }
      const saved: unknown = await chrome.runtime.sendMessage(message).catch(() => false)

      if (saved !== true) {
        setError('Jiragami could not save the change. Try again.')
      }
    }
    // The switch goes back to the real state, also after a failure.
    await refresh()
  }

  return { state, error, change }
}
