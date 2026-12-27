import { siteRows, SiteRowState } from 'options/site-rows'
import { useCallback, useEffect, useState } from 'preact/hooks'
import { loadSettings, Settings } from 'shared/settings'

export interface PageState {
  settings: Settings
  /** The sites to show, with their Chrome access. */
  sites: SiteRowState[]
}

/** The stored settings. Reloads when they change, also from another tab or the toolbar, and when access changes. */
export function useSettings(): { state: PageState | null; refresh: () => Promise<void> } {
  const [state, setState] = useState<PageState | null>(null)
  const refresh = useCallback(async () => {
    const settings = await loadSettings()

    setState({ settings, sites: await siteRows(settings.domains) })
  }, [])

  useEffect(() => {
    const { storage, permissions } = chrome
    const onStorage = (_changes: unknown, area: string): void => {
      if (area === 'sync') {
        void refresh()
      }
    }
    const onAccess = (): void => void refresh()

    storage.onChanged.addListener(onStorage)
    permissions.onAdded.addListener(onAccess)
    permissions.onRemoved.addListener(onAccess)
    void refresh()

    return () => {
      storage.onChanged.removeListener(onStorage)
      permissions.onAdded.removeListener(onAccess)
      permissions.onRemoved.removeListener(onAccess)
    }
  }, [refresh])

  return { state, refresh }
}
