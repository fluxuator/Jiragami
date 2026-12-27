import styles from 'content/render/styles.module.scss'
/** Starts the parts of a new summary at the widths of the old one, so a change of counts slides instead of jumping. */
export function animateBar(previous: HTMLElement, next: HTMLElement): void {
  const widths = new Map(
    [...previous.querySelectorAll<HTMLElement>(`.${styles.seg}`)].map((seg) => [
      seg.dataset.jiragamiStatus,
      seg.style.width,
    ])
  )
  const segments = [...next.querySelectorAll<HTMLElement>(`.${styles.seg}`)]
  const targets = segments.map((seg) => seg.style.width)

  if (widths.size === 0 || segments.every((seg, index) => widths.get(seg.dataset.jiragamiStatus) === targets[index])) {
    return
  }
  for (const seg of segments) {
    seg.style.width = widths.get(seg.dataset.jiragamiStatus) ?? '0%'
  }
  requestAnimationFrame(() => {
    segments.forEach((seg, index) => {
      seg.style.width = targets[index] ?? seg.style.width
    })
  })
}
