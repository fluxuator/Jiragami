import { ScopeIcon } from 'shared/title-tags'

const SVG = 'http://www.w3.org/2000/svg'

/** Line icons on a 16 px grid, drawn with the current text color. */
export const ICONS = {
  chevron: ['m14.53 6.03-6 6a.75.75 0 0 1-1.004.052l-.056-.052-6-6 1.06-1.06L8 10.44l5.47-5.47z'],
  move: ['M2.5 8h8', 'M7.5 5l3 3-3 3', 'M13.5 3v10'],
  server: [
    'M3.5 2.5h9a1 1 0 0 1 1 1v2.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z',
    'M3.5 9h9a1 1 0 0 1 1 1v2.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z',
    'M5 4.75h.01',
    'M5 11.25h.01',
  ],
  monitor: ['M3 2.5h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z', 'M5.5 14h5', 'M8 11v3'],
  cloud: ['M4.5 12.5h7a3 3 0 0 0 .4-5.97A4 4 0 0 0 4.2 6.6a3 3 0 0 0 .3 5.9z'],
  database: [
    'M3 4c0 .97 2.24 1.75 5 1.75S13 4.97 13 4 10.76 2.25 8 2.25 3 3.03 3 4z',
    'M3 4v8c0 .97 2.24 1.75 5 1.75s5-.78 5-1.75V4',
    'M3 8c0 .97 2.24 1.75 5 1.75S13 8.97 13 8',
  ],
  flask: ['M6 2h4', 'M6.5 2v4.2L3.1 12.6a1 1 0 0 0 .9 1.4h8a1 1 0 0 0 .9-1.4L9.5 6.2V2', 'M4.6 10h6.8'],
  tag: ['M2.5 2.5h5l6 6-5 5-6-6z', 'M5.25 5.25h.01'],
  hierarchy: ['M4.5 2.5v6.5a2 2 0 0 0 2 2H11', 'M9 9l2 2-2 2'],
  person: ['M8 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', 'M3 13.5a5 5 0 0 1 10 0'],
  list: ['M5.5 4h8', 'M5.5 8h8', 'M5.5 12h8', 'M2.5 4h.01', 'M2.5 8h.01', 'M2.5 12h.01'],
  cards: [
    'M3 2.5h10a.5.5 0 0 1 .5.5v3.5a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z',
    'M3 9h10a.5.5 0 0 1 .5.5V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V9.5A.5.5 0 0 1 3 9z',
  ],
} as const

export type IconName = keyof typeof ICONS

/** A decorative icon: screen readers skip it, so the text next to it must say the same. */
export function icon(name: IconName, size = 16, className = 'jiragami-icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg')

  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('class', className)
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG, 'path')

    path.setAttribute('d', d)
    path.setAttribute('fill', name === 'chevron' ? 'currentColor' : 'none')
    path.setAttribute('stroke', name === 'chevron' ? 'none' : 'currentColor')
    path.setAttribute('stroke-width', '1.5')
    path.setAttribute('stroke-linecap', 'round')
    path.setAttribute('stroke-linejoin', 'round')
    svg.append(path)
  }

  return svg
}

export function scopeIcon(name: ScopeIcon): SVGSVGElement | null {
  return name === 'none' ? null : icon(name, 12)
}
