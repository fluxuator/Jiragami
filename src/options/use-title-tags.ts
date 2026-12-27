import { useEffect, useRef, useState } from 'preact/hooks'
import { loadSettings, saveSettings } from 'shared/settings'
import { TitleTagSettings } from 'shared/title-prefixes'

const SAVE_DELAY_MS = 400

export type UpdateTags = (change: (tags: TitleTagSettings) => TitleTagSettings) => void

/**
 * The title prefix settings while the user edits them. Saves after a short pause, so typing does not write on every
 * key. A change from another place replaces the draft. The echo of the own save does not.
 */
export function useTitleTags(stored: TitleTagSettings): {
  tags: TitleTagSettings
  update: UpdateTags
  replace: (next: TitleTagSettings) => Promise<void>
} {
  const [tags, setTags] = useState(stored)
  const latestRef = useRef(stored)
  const savedRef = useRef(JSON.stringify(stored))
  const timerRef = useRef(0)

  useEffect(() => {
    const text = JSON.stringify(stored)

    if (text !== savedRef.current && text !== JSON.stringify(latestRef.current)) {
      latestRef.current = stored
      savedRef.current = text
      setTags(stored)
    }
  }, [stored])

  const saveSoon = (): void => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      const titleTags = latestRef.current

      timerRef.current = 0
      savedRef.current = JSON.stringify(titleTags)
      void loadSettings().then((fresh) => saveSettings({ titleTags: { ...fresh.titleTags, ...titleTags } }))
    }, SAVE_DELAY_MS)
  }

  const update: UpdateTags = (change) => {
    latestRef.current = change(latestRef.current)
    setTags(latestRef.current)
    saveSoon()
  }

  // Saves at once. The page changes only when Chrome accepts the value. If not, an unsaved edit is saved.
  const replace = async (next: TitleTagSettings): Promise<void> => {
    const waiting = timerRef.current !== 0

    window.clearTimeout(timerRef.current)
    timerRef.current = 0
    try {
      await saveSettings({ titleTags: next })
    } catch (error) {
      if (waiting) {
        saveSoon()
      }
      throw error
    }
    latestRef.current = next
    savedRef.current = JSON.stringify(next)
    setTags(next)
  }

  return { tags, update, replace }
}
