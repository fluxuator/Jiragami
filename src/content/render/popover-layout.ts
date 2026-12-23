const MARGIN = 8
const GAP = 4
/** Between a card and its popover, above or below. */
const CARD_GAP = 6
const LIST_MAX_HEIGHT = 420
const MIN_HEIGHT = 160

type Box = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'width'>

export interface PlaceInput {
  /** What the popover sits next to: the card of the badge, or the badge itself. */
  edge: Box
  /** The card of the badge, or the badge itself. Its left edge and its width are the popover's. */
  frame: Box
  onCard: boolean
  size: { width: number; height: number }
  viewport: { width: number; height: number }
  /** The popover shows a list, which may scroll. */
  list: boolean
}

export interface Placement {
  left: number
  top: number
  maxHeight: number
}

/**
 * Where a popover goes: below its edge, or above it when there is no room below and there is room above. It stays in
 * the viewport and never goes higher than the top margin.
 */
export function placePopover({ edge, frame, onCard, size, viewport, list }: PlaceInput): Placement {
  const gap = onCard ? CARD_GAP : GAP
  const below = edge.bottom + gap
  const above = edge.top - gap - size.height
  const top = below + size.height > viewport.height - MARGIN && above >= MARGIN ? above : below
  const left = Math.max(MARGIN, Math.min(frame.left, viewport.width - size.width - MARGIN))
  const clampedTop = Math.max(MARGIN, top)
  const available = Math.max(MIN_HEIGHT, viewport.height - clampedTop - MARGIN)

  return {
    left,
    top: clampedTop,
    maxHeight: list ? Math.min(LIST_MAX_HEIGHT, available) : available,
  }
}
