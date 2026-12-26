import { useCallback, useEffect, useState } from 'preact/hooks'
import { isGranted } from 'shared/permissions'
import { loadSettings, Settings } from 'shared/settings'

export interface PageState {
  settings: Settings
  /** Chrome access per entry, in the order of `settings.domains`. */
  access: boolean[]
}

/** The stored settings. Reloads when they change, also from another tab or the toolbar, and when access changes. */
export function useSettings(): { state: PageState | null; refresh: () => Promise<void> } {
  const [state, setState] = useState<PageState | null>(null)
  const refresh = useCallback(async () => {
    const settings = await loadSettings()
    const access = await Promise.all(settings.domains.map((entry) => isGranted(entry)))

    setState({ settings, access })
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
