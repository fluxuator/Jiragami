import { el } from 'content/render/dom'

export interface PopoverInput {
  anchor: HTMLElement
  label: string
  content: HTMLElement
  focusFirst?: boolean
}

export interface Popover {
  root: HTMLElement
  /** True while a change runs: the popover then stays open, even when Jira draws its card again. */
  busy: boolean
  close: () => void
  reposition: () => void
}

const MARGIN = 8
const GAP = 4
/** Between a card and its popover, above or below. */
const CARD_GAP = 6
let current: Popover | null = null
let popoverSequence = 0

/** The anchor id of the open popover, so that a second click on its badge closes it. */
export function openAnchorId(): string | undefined {
  return current?.root.dataset.jiragamiFor
}

/** Closes the open popover, if there is one. */
export function closePopover(): void {
  current?.close()
}

const items = (root: HTMLElement): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>('[data-jiragami-nav]')].filter((item) => !(item as HTMLInputElement).disabled)

function navigate(root: HTMLElement, event: KeyboardEvent): void {
  const list = items(root)
  const index = list.indexOf(document.activeElement as HTMLElement)
  const targets: Record<string, number> = {
    ArrowDown: index + 1,
    ArrowUp: index - 1,
    Home: 0,
    End: list.length - 1,
  }
  const target = targets[event.key]

  if (target !== undefined && list.length > 0) {
    event.preventDefault()
    list[(target + list.length) % list.length]?.focus()
  }
}

/**
 * A small dialog next to a badge on a Jira card. It lives at the end of the page, not in the card, so a click in it
 * never reaches the card, and Jira can draw the card again without removing it. It stays in the viewport, closes on
 * Escape or a click outside, and keeps its keys away from Jira shortcuts.
 */
export function openPopover({ anchor, label, content, focusFirst = true }: PopoverInput): Popover {
  closePopover()

  const root = el('div', 'jiragami-popover')
  let target = anchor
  const anchorId = anchor.dataset.jiragamiAnchor

  root.id = `jiragami-popover-${++popoverSequence}`
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', label)
  root.tabIndex = -1
  if (anchorId) {
    root.dataset.jiragamiFor = anchorId
  }
  root.append(content)

  const popover: Popover = {
    root,
    busy: false,
    close: () => {
      if (current !== popover) {
        return
      }
      current = null
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('resize', popover.reposition)
      window.removeEventListener('scroll', popover.reposition, true)

      const hadFocus = root.contains(document.activeElement)

      root.remove()
      target.setAttribute('aria-expanded', 'false')
      target.removeAttribute('aria-controls')
      if (hadFocus) {
        target.focus()
      }
    },
    reposition: () => {
      if (!target.isConnected) {
        const next = anchorId ? document.querySelector<HTMLElement>(`[data-jiragami-anchor="${anchorId}"]`) : null

        if (!next) {
          if (!popover.busy) {
            popover.close()
          }

          return
        }
        target = next
        target.setAttribute('aria-expanded', 'true')
        target.setAttribute('aria-controls', root.id)
      }

      const rect = target.getBoundingClientRect()
      // A popover of a card is as wide as the card, so the subtask rows line up with it.
      const card = target.closest<HTMLElement>('[role="listitem"]')
      const frame = card?.getBoundingClientRect() ?? rect

      if (card) {
        root.style.width = `${frame.width}px`
      }

      const width = root.offsetWidth
      const height = root.offsetHeight
      // A card's popover sits clear of the card's edge, so it does not cover the card.
      const edge = card ? frame : rect
      const gap = card ? CARD_GAP : GAP
      const below = edge.bottom + gap
      const top =
        below + height > window.innerHeight - MARGIN && edge.top - gap - height >= MARGIN
          ? edge.top - gap - height
          : below

      root.style.left = `${Math.max(MARGIN, Math.min(frame.left, window.innerWidth - width - MARGIN))}px`
      root.style.top = `${Math.max(MARGIN, top)}px`

      const available = Math.max(160, window.innerHeight - Math.max(MARGIN, top) - MARGIN)

      root.style.maxHeight = `${root.querySelector('.jiragami-list') ? Math.min(420, available) : available}px`
    },
  }

  function outside(event: Event): void {
    const node = event.target as Node

    if (!popover.busy && !root.contains(node) && !target.contains(node)) {
      popover.close()
    }
  }

  root.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Escape' && !popover.busy) {
      event.preventDefault()
      popover.close()
      target.focus()
    } else {
      navigate(root, event)
    }
  })
  for (const type of ['click', 'pointerdown', 'mousedown', 'auxclick', 'keyup', 'keypress']) {
    root.addEventListener(type, (event) => event.stopPropagation())
  }
  document.body.append(root)
  current = popover
  anchor.setAttribute('aria-expanded', 'true')
  anchor.setAttribute('aria-controls', root.id)
  popover.reposition()
  document.addEventListener('pointerdown', outside, true)
  window.addEventListener('resize', popover.reposition)
  window.addEventListener('scroll', popover.reposition, true)
  ;(focusFirst ? (items(root)[0] ?? root) : root).focus()

  return popover
}

/** For the content script: Jira drew the page again. The popover follows its anchor, or closes without it. */
export function repositionPopover(): void {
  current?.reposition()
}

/** Refresh an open overview without closing its dialog or losing keyboard position. */
export function updatePopover(anchorId: string, content: HTMLElement): void {
  if (current?.root.dataset.jiragamiFor !== anchorId) {
    return
  }

  const root = current.root
  const previous = root.querySelector<HTMLElement>('.jiragami-overview-items')
  const scroll = previous?.scrollTop ?? 0
  const focus = items(root).indexOf(document.activeElement as HTMLElement)
  const focusedHref = (document.activeElement as HTMLAnchorElement | null)?.getAttribute('href')

  root.replaceChildren(content)

  const next = root.querySelector<HTMLElement>('.jiragami-overview-items')

  if (next) {
    next.scrollTop = scroll
  }
  if (focus >= 0) {
    const same = items(root).find((item) => focusedHref && item.getAttribute('href') === focusedHref)

    ;(same ?? items(root)[focus] ?? root).focus()
  }
}
