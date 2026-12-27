import { JSX } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { PREFIX_ICON_SVGS, PrefixIconId } from 'shared/prefix-icons'

interface IconProps {
  name: IconName
  size?: number
  className?: string
}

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
  gather: ['M8 1.5V6', 'M5.75 3.75 8 6l2.25-2.25', 'M2.5 8h11', 'M8 14.5V10', 'M5.75 12.25 8 10l2.25 2.25'],
  check: ['M3 8.5 6.5 12 13 4.5'],
  eye: ['M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z', 'M8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  'eye-slash': ['M2.5 2.5l11 11'],
  cards: [
    'M3 2.5h10a.5.5 0 0 1 .5.5v3.5a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z',
    'M3 9h10a.5.5 0 0 1 .5.5V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V9.5A.5.5 0 0 1 3 9z',
  ],
} as const

export type IconName = keyof typeof ICONS

/** A decorative icon: screen readers skip it, so the text next to it must say the same. */
export function Icon({ name, size = 16, className = 'jiragami-icon' }: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false" className={className}>
      {ICONS[name].map((d) => (
        <path
          key={d}
          d={d}
          fill={name === 'chevron' ? 'currentColor' : 'none'}
          stroke={name === 'chevron' ? 'none' : 'currentColor'}
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      ))}
    </svg>
  )
}

const parsed = new Map<Exclude<PrefixIconId, 'none'>, SVGSVGElement | null>()

/** Parses an icon file once. The SVG file is the source of truth, so an edit shows up in its editor and in the UI. */
function iconRoot(name: Exclude<PrefixIconId, 'none'>): SVGSVGElement | null {
  if (parsed.has(name)) {
    return parsed.get(name) ?? null
  }

  const template = document.createElement('template')

  template.innerHTML = PREFIX_ICON_SVGS[name].trim()

  const root = template.content.firstElementChild

  const svg =
    root?.namespaceURI === 'http://www.w3.org/2000/svg' && root.localName === 'svg' ? (root as SVGSVGElement) : null

  parsed.set(name, svg)

  return svg
}

function cloneIconChildren(root: SVGSVGElement | null): Node[] {
  return root ? [...root.childNodes].map((node) => node.cloneNode(true)) : []
}

const RUNTIME_ATTRIBUTES = new Set(['width', 'height', 'class', 'aria-hidden', 'focusable'])

function styleIcon(svg: SVGSVGElement, size: number, className: string): void {
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('class', className)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
}

/** Copies the root attributes of the SVG file, such as `viewBox` and `fill`, onto the rendered element. */
function copyRootAttributes(svg: SVGSVGElement, source: SVGSVGElement): void {
  for (const attribute of [...svg.attributes]) {
    if (!RUNTIME_ATTRIBUTES.has(attribute.name)) {
      svg.removeAttribute(attribute.name)
    }
  }
  for (const attribute of source.attributes) {
    if (attribute.name !== 'xmlns') {
      svg.setAttribute(attribute.name, attribute.value)
    }
  }
}

/** One icon from the static title prefix registry. `none` draws nothing. */
export function PrefixGlyph({
  name,
  size = 12,
  className = 'jiragami-icon',
}: {
  name: PrefixIconId
  size?: number
  className?: string
}): JSX.Element | null {
  const ref = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const svg = ref.current

    if (!svg || name === 'none') {
      return
    }

    const source = iconRoot(name)

    if (source) {
      copyRootAttributes(svg, source)
      svg.replaceChildren(...cloneIconChildren(source))
      styleIcon(svg, size, className)
    }
  }, [name, size, className])

  if (name === 'none') {
    return null
  }

  return <svg ref={ref} width={size} height={size} aria-hidden="true" focusable="false" className={className} />
}

/** The icon as a plain SVG element, for code that works with DOM nodes. */
export function prefixIcon(name: PrefixIconId, size = 16): SVGSVGElement | null {
  if (name === 'none') {
    return null
  }

  const svg = iconRoot(name)?.cloneNode(true) as SVGSVGElement | undefined

  if (!svg) {
    return null
  }
  styleIcon(svg, size, 'jiragami-icon')

  return svg
}
