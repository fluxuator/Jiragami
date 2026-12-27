import { useEffect, useRef, useState } from 'preact/hooks'
import { loadSettings, saveSettings } from 'shared/settings'
import { parseTitleTagSettings, TitleTagSettings } from 'shared/title-prefixes'

const SAVE_DELAY_MS = 400

/** Equal settings give equal text, also when an optional value was added last and the storage answers in its order. */
const textOf = (tags: TitleTagSettings): string => JSON.stringify(parseTitleTagSettings(tags))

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
  const savedRef = useRef(textOf(stored))
  const timerRef = useRef(0)

  useEffect(() => {
    const text = textOf(stored)

    if (text !== savedRef.current && text !== textOf(latestRef.current)) {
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
      savedRef.current = textOf(titleTags)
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
    savedRef.current = textOf(next)
    setTags(next)
  }

  return { tags, update, replace }
}
