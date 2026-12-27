import { useEffect, useRef, useState } from 'preact/hooks'
import {
  ACTIVE_FRAME,
  FRAME_DELAY_MS,
  framePath,
  hasFrames,
  IconTheme,
  INACTIVE_FRAME,
  PREVIEW_FRAME_SIZE,
  previewPath,
} from 'shared/icon-themes'

/**
 * Plays the origami frames of the chosen color in the logo, from gray to color. Only this page shows it: the toolbar
 * plays it when Jiragami turns on. With reduced motion, the logo shows the last frame at once. A new color plays the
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
      { length: ACTIVE_FRAME },
      (_unused, index) => `/${framePath(index, PREVIEW_FRAME_SIZE, theme)}`
    )
    let index = INACTIVE_FRAME
    let timer = 0
    const step = (): void => {
      if (index >= ACTIVE_FRAME) {
        setFrame(null)

        return
      }
      setFrame(frames[index] ?? null)
      index += 1
      timer = window.setTimeout(step, FRAME_DELAY_MS)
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
