/** The room that "+N" takes at the end of the pill. */
const MORE_WIDTH = 28
/** A long segment is cut to no less than this: room for its icon and a few letters. */
const MIN_SEGMENT = 44

/** How many segments stand in front of "+N". All of them when they fit. */
function fitting(widths: readonly number[], available: number): number {
  let used = 0

  if (widths.reduce((sum, width) => sum + width, 0) <= available) {
    return widths.length
  }

  const stop = widths.findIndex((width) => (used += width) + MORE_WIDTH > available)

  return stop === -1 ? widths.length : stop
}

/** The widest that a segment may be, so that all of them fit in the room. Short ones keep their width. */
function capFor(widths: readonly number[], room: number): number {
  let left = room

  for (const [index, width] of [...widths].sort((a, b) => a - b).entries()) {
    const share = left / (widths.length - index)

    if (width > share) {
      return Math.floor(share)
    }
    left -= width
  }

  return Infinity
}

/**
 * Cuts long labels, then hides the segments that still do not fit and counts them in "+N". Their values stay in the label and the tooltip of "+N".
 * Without widths, every segment shows.
 */
export function showSegments(root: HTMLElement, widths: readonly number[], available: number): void {
  const badges = [...root.querySelectorAll<HTMLElement>('[data-jiragami-text]')]
  const more = root.querySelector<HTMLElement>('[data-jiragami-more]')
  const measured = widths.length === badges.length
  const count = measured
    ? fitting(
        widths.map((width) => Math.min(width, MIN_SEGMENT)),
        available
      )
    : badges.length
  const cap = measured ? capFor(widths.slice(0, count), available - (count < badges.length ? MORE_WIDTH : 0)) : Infinity
  const rest = badges.slice(count).map((badge) => badge.dataset.jiragamiText ?? '')

  badges.forEach((badge, index) => {
    const cut = index < count && (widths[index] ?? 0) > cap

    badge.hidden = index >= count
    badge.style.maxWidth = cut ? `${cap}px` : ''
    // A cut label keeps its full text for the mouse.
    if (cut) {
      badge.title = badge.dataset.jiragamiText ?? ''
    } else {
      badge.removeAttribute('title')
    }
  })
  if (!more) {
    return
  }
  more.hidden = rest.length === 0
  more.dataset.jiragamiMore = `+${rest.length}`
  more.setAttribute('aria-label', `${rest.length} more: ${rest.join(', ')}`)
  root.querySelector('[data-jiragami-more-list]')?.setAttribute('data-jiragami-more-list', rest.join(', '))
}
