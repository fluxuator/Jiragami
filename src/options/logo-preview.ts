import { useEffect, useRef, useState } from 'preact/hooks'
import {
  ACTIVE_FRAME,
  framePath,
  hasFrames,
  IconTheme,
  PREVIEW_FRAME_DELAY_MS,
  PREVIEW_FRAME_SIZE,
  previewPath,
} from 'shared/icon-themes'

/**
 * Plays the origami frames of the chosen color in the logo: to gray and back, slow enough to see each fold. Only this
 * page shows it this way: the toolbar plays it fast. With reduced motion, the logo stays in color. A new color plays the
 * preview. Opening the page does not.
 */
export function useLogoPreview(theme: IconTheme | null, animate: boolean): { logo: string; play: () => void } {
  const [frame, setFrame] = useState<string | null>(null)
  const [run, setRun] = useState(0)
  const shownRef = useRef<IconTheme | null>(null)

  useEffect(() => {
    if (shownRef.current !== null && shownRef.current !== theme && animate) {
      setRun((value) => value + 1)
    }
    shownRef.current = theme
  }, [theme, animate])

  useEffect(() => {
    if (run === 0 || theme === null || !hasFrames(theme)) {
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    const frames = Array.from(
      { length: ACTIVE_FRAME + 1 },
      (_unused, index) => `/${framePath(index, PREVIEW_FRAME_SIZE, theme)}`
    )
    // Folds from the color to gray, and unfolds back.
    const sequence = [...frames.toReversed(), ...frames.slice(1)]
    let index = 0
    let timer = 0
    const step = (): void => {
      if (index === sequence.length) {
        setFrame(null)

        return
      }
      setFrame(sequence[index] ?? null)
      index += 1
      timer = window.setTimeout(step, PREVIEW_FRAME_DELAY_MS)
    }

    // Loads all frames first, so that the first preview does not stall on a frame that is not loaded yet.
    for (const src of frames) {
      new Image().src = src
    }
    step()

    return () => {
      window.clearTimeout(timer)
      setFrame(null)
    }
    // Only a new run starts the preview.
  }, [run, theme])

  return { logo: frame ?? `/${previewPath(theme ?? 'blue')}`, play: () => setRun((value) => value + 1) }
}
