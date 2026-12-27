import { showSegments } from 'content/render/title-overflow'
import { TitleTagDisplay, TitleTagSettings } from 'shared/title-prefixes'

import tagStyles from 'content/render/title-tags.module.scss'

export type TitleDensity = 'full' | 'compact' | 'overflow'

export interface IntrinsicWidths {
  /** Each segment of the pill, for "+N" when the pill does not fit. */
  segments?: number[]
  /** One row of separate badges with their icons. */
  full: number
  /** One row of the combined segmented badge without icons. */
  compact: number
}

export interface DensityOptions {
  /** The Jira card that holds the title. Its edit and action buttons reserve space, also when hidden. */
  card?: HTMLElement
}

const EPSILON = 0.5
/** A badge area below this width belongs to a narrow card: it gets the pill, also when separate badges would fit. */
const NARROW = 200
const HIDDEN_ACTION_WIDTH = 24
const ACTION_GAP = 4
const CACHE_LIMIT = 1000
const actionReserveByTitle = new WeakMap<HTMLElement, { block: HTMLElement; width: number }>()
const controllers = new WeakMap<HTMLElement, () => void>()
const widthCache = new Map<string, IntrinsicWidths>()

export function densityFor(display: TitleTagDisplay, available: number, widths: IntrinsicWidths): TitleDensity {
  if (display === 'individual') {
    return 'full'
  }

  const compact: TitleDensity = available + EPSILON >= widths.compact ? 'compact' : 'overflow'

  if (display === 'compact') {
    return compact
  }

  return available >= NARROW && available + EPSILON >= widths.full ? 'full' : compact
}

const widthOf = (element: Element): number => {
  const rect = element.getBoundingClientRect()

  return rect.width || element.scrollWidth || 0
}

function contextKey(root: HTMLElement): string {
  if (root.closest('table')) {
    return 'table'
  }
  if (root.closest('[data-jiragami-summary]')) {
    return 'row'
  }
  if (root.closest('[data-jiragami-overview-meta]')) {
    return 'overview'
  }

  return 'title'
}

function styleKey(root: HTMLElement): string {
  const badges = [...root.querySelectorAll<HTMLElement>('[data-jiragami-text]')]
  const sample = badges[0]
  const style = sample ? getComputedStyle(sample) : null

  return [
    contextKey(root),
    root.dataset.size ?? '',
    badges.some((badge) => badge.querySelector('svg')) ? 'icon' : 'plain',
    style?.fontFamily ?? '',
    style?.fontSize ?? '',
    style?.fontWeight ?? '',
    style?.letterSpacing ?? '',
  ].join('|')
}

function cacheKey(root: HTMLElement): string {
  const labels = [...root.querySelectorAll<HTMLElement>('[data-jiragami-text]')].map(
    (badge) => `${`${badge.dataset.jiragamiText ?? ''}`.length}:${badge.dataset.jiragamiText ?? ''}`
  )

  return `${styleKey(root)}|${labels.join('|')}`
}

function cloneForMeasure(root: HTMLElement): { clone: HTMLElement; track: HTMLElement } | null {
  const parent = root.parentElement ?? document.body
  const clone = root.cloneNode(true) as HTMLElement
  const track = clone.querySelector<HTMLElement>(`.${tagStyles['tag-track']}`)

  if (!track) {
    return null
  }

  // A cut or hidden segment of an earlier draw must not change the measured widths.
  for (const badge of clone.querySelectorAll<HTMLElement>('[data-jiragami-text]')) {
    badge.hidden = false
    badge.style.maxWidth = ''
  }
  clone.dataset.jiragamiOwn = ''
  clone.removeAttribute('data-density')
  clone.style.cssText =
    'position:absolute!important;left:-10000px!important;top:0!important;visibility:hidden!important;' +
    'pointer-events:none!important;width:max-content!important;max-width:none!important;margin:0!important;' +
    'container-type:normal!important;z-index:-1!important;'
  track.style.cssText =
    'display:inline-flex!important;flex-wrap:nowrap!important;width:max-content!important;max-width:none!important;' +
    'margin:0!important;'
  parent.append(clone)

  return { clone, track }
}

/** The widths of the two layouts in one row. They are measured once per badge content and font context. */
export function measureIntrinsicWidths(root: HTMLElement): IntrinsicWidths | null {
  const key = cacheKey(root)
  const cached = widthCache.get(key)

  if (cached) {
    return cached
  }

  const parts = cloneForMeasure(root)

  if (!parts) {
    return null
  }

  try {
    parts.clone.dataset.density = 'full'

    const full = widthOf(parts.track) || widthOf(parts.clone)

    parts.clone.dataset.density = 'compact'

    const compact = widthOf(parts.track) || widthOf(parts.clone)

    if (full <= 0 || compact <= 0) {
      return null
    }

    const segments = [...parts.track.querySelectorAll('[data-jiragami-text]')].map(widthOf)
    const widths = { full, compact, segments }

    if (widthCache.size >= CACHE_LIMIT) {
      const first = widthCache.keys().next().value

      if (first !== undefined) {
        widthCache.delete(first)
      }
    }
    widthCache.set(key, widths)

    return widths
  } finally {
    parts.clone.remove()
  }
}

export function clearTitleDensityCache(): void {
  widthCache.clear()
}

function buttonsOutside(block: HTMLElement, title: HTMLElement): HTMLButtonElement[] {
  return [...block.querySelectorAll<HTMLButtonElement>('button')].filter(
    (button) => !title.contains(button) && !button.closest('[data-jiragami-own]')
  )
}

function reservedActionArea(
  card: HTMLElement | undefined,
  title: HTMLElement
): { block: HTMLElement; width: number } | null {
  if (!card) {
    return null
  }

  let node = title.parentElement
  let candidate: HTMLElement | null = null

  for (let depth = 0; node && node !== card && depth < 3; depth += 1, node = node.parentElement) {
    if (buttonsOutside(node, title).length > 0) {
      candidate = node
    }
  }
  if (!candidate) {
    return null
  }

  const width = buttonsOutside(candidate, title).reduce(
    (sum, button) => sum + Math.max(widthOf(button), HIDDEN_ACTION_WIDTH) + ACTION_GAP,
    0
  )

  return { block: candidate, width }
}

function actionReserve(
  card: HTMLElement | undefined,
  title: HTMLElement
): { block: HTMLElement; width: number } | null {
  const known = actionReserveByTitle.get(title)

  if (known) {
    return known
  }

  const found = reservedActionArea(card, title)

  if (found) {
    actionReserveByTitle.set(title, found)
  }

  return found
}

function availableWidth(rootWidth: number, reserve: { block: HTMLElement; width: number } | null): number {
  if (reserve) {
    const block = widthOf(reserve.block)

    if (block > 0) {
      return Math.max(0, Math.min(rootWidth, block - reserve.width))
    }
  }

  return Math.max(0, rootWidth)
}

export function detachTitleDensity(root: HTMLElement): void {
  const cleanup = controllers.get(root)

  if (cleanup) {
    cleanup()
  }
}

/**
 * Sets the density of a title badge area from its real available width and the intrinsic widths of its badges.
 * CSS container queries cannot compare a container against its intrinsic content width, so the comparison runs
 * here. The widths are measured once per content and context; resizing only reads the cached widths.
 */
export function attachTitleDensity(
  root: HTMLElement,
  settings: TitleTagSettings,
  options: DensityOptions = {}
): () => void {
  detachTitleDensity(root)

  if (settings.display === 'individual') {
    root.dataset.density = 'full'

    const cleanup = (): void => {
      controllers.delete(root)
    }

    controllers.set(root, cleanup)

    return cleanup
  }

  const widths = measureIntrinsicWidths(root)
  const reserve = actionReserve(options.card, root)
  let stopped = false
  let lastWidth = -1

  const update = (rootWidth: number): void => {
    const available = availableWidth(rootWidth, reserve)

    if (available <= 0) {
      return
    }
    if (!widths) {
      if (settings.display === 'compact' && root.dataset.density !== 'compact') {
        root.dataset.density = 'compact'
      }

      return
    }

    const density = densityFor(settings.display, available, widths)

    if (root.dataset.density !== density) {
      root.dataset.density = density
    }
    showSegments(root, density === 'overflow' ? (widths.segments ?? []) : [], available)
  }

  const initial = widthOf(root)

  lastWidth = initial
  if (initial > 0) {
    update(initial)
  } else if (settings.display === 'compact' && root.dataset.density === undefined) {
    root.dataset.density = 'compact'
  }

  let observer: ResizeObserver | null = null

  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1]
      const width = entry?.contentRect.width ?? widthOf(root)

      if (stopped || Math.abs(width - lastWidth) < EPSILON) {
        return
      }
      lastWidth = width
      update(width)
    })
    observer.observe(root)
  }

  const cleanup = (): void => {
    stopped = true
    observer?.disconnect()
    controllers.delete(root)
  }

  controllers.set(root, cleanup)

  return cleanup
}
