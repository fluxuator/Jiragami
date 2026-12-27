/** The room that "+N" takes at the end of the pill. */
const MORE_WIDTH = 28

/** How many segments stand in front of "+N". All of them when they fit. */
function fitting(widths: readonly number[], available: number): number {
  let used = 0

  if (widths.reduce((sum, width) => sum + width, 0) <= available) {
    return widths.length
  }

  const stop = widths.findIndex((width) => (used += width) + MORE_WIDTH > available)

  return stop === -1 ? widths.length : stop
}

/**
 * Hides the segments that do not fit and counts them in "+N". Their values stay in the label and the tooltip of "+N".
 * Without widths, every segment shows.
 */
export function showSegments(root: HTMLElement, widths: readonly number[], available: number): void {
  const badges = [...root.querySelectorAll<HTMLElement>('[data-jiragami-text]')]
  const more = root.querySelector<HTMLElement>('[data-jiragami-more]')
  const count = widths.length === badges.length ? fitting(widths, available) : badges.length
  const rest = badges.slice(count).map((badge) => badge.dataset.jiragamiText ?? '')

  badges.forEach((badge, index) => (badge.hidden = index >= count))
  if (!more) {
    return
  }
  more.hidden = rest.length === 0
  more.dataset.jiragamiMore = `+${rest.length}`
  more.setAttribute('aria-label', `${rest.length} more: ${rest.join(', ')}`)
  root.querySelector('[data-jiragami-more-list]')?.setAttribute('data-jiragami-more-list', rest.join(', '))
}
