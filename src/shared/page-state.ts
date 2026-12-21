/** Sent by the content script to the background when it finds (or no longer finds) a board on the page. */
export interface PageStateMessage {
  type: 'jiragami:page-state'
  found: boolean
  /** The page asks for less motion (`prefers-reduced-motion`). A service worker cannot ask this itself. */
  reducedMotion: boolean
}

export function isPageStateMessage(value: unknown): value is PageStateMessage {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const message = value as Partial<PageStateMessage>

  return (
    message.type === 'jiragami:page-state' &&
    typeof message.found === 'boolean' &&
    typeof message.reducedMotion === 'boolean'
  )
}
