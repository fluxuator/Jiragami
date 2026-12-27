import { el } from 'content/render/dom'
import { placePopover } from 'content/render/popover-layout'

import styles from 'content/render/styles.module.scss'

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

/** The open popovers, bottom first. Each one after the first was opened from a control inside the one below it. */
const stack: Popover[] = []
let popoverSequence = 0

const top = (): Popover | undefined => stack[stack.length - 1]

/** True when this popover, or one opened from it, runs a change. */
const saving = (popover: Popover): boolean => stack.slice(stack.indexOf(popover)).some((each) => each.busy)

/** The anchor id of the top popover, so that a second click on its badge closes it. */
export function openAnchorId(): string | undefined {
  return top()?.root.dataset.jiragamiFor
}

/** Closes the popover of this anchor id with all above it, or every popover. */
export function closePopover(anchorId?: string): void {
  const index = anchorId ? stack.findIndex((popover) => popover.root.dataset.jiragamiFor === anchorId) : 0

  stack[index]?.close()
}

const items = (root: HTMLElement): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>('[data-jiragami-nav]')].filter((item) => !(item as HTMLInputElement).disabled)

export function navigate(root: HTMLElement, event: KeyboardEvent): void {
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
    event.stopPropagation()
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
  // A popover stays open below one that opens from its own control.
  while (top() && !top()!.root.contains(anchor)) {
    top()!.close()
  }

  const root = el('div', styles.popover!)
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

  /** Every control with the anchor id of the target opens this popover, so each of them shows its state. */
  function triggers(): HTMLElement[] {
    const same = anchorId ? document.querySelectorAll<HTMLElement>(`[data-jiragami-anchor="${anchorId}"]`) : []

    return [...new Set([target, ...same])]
  }

  function mark(open: boolean): void {
    for (const trigger of triggers()) {
      trigger.setAttribute('aria-expanded', String(open))
      if (open) {
        trigger.setAttribute('aria-controls', root.id)
      } else {
        trigger.removeAttribute('aria-controls')
      }
    }
  }

  const popover: Popover = {
    root,
    busy: false,
    close: () => {
      if (!stack.includes(popover)) {
        return
      }
      while (top() !== popover) {
        top()!.close()
      }
      stack.pop()
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('resize', popover.reposition)
      window.removeEventListener('scroll', popover.reposition, true)

      const hadFocus = root.contains(document.activeElement)

      root.remove()
      mark(false)
      if (hadFocus) {
        target.focus()
      }
    },
    reposition: () => {
      if (!target.isConnected) {
        const next = anchorId ? document.querySelector<HTMLElement>(`[data-jiragami-anchor="${anchorId}"]`) : null

        if (!next) {
          if (!saving(popover)) {
            popover.close()
          }

          return
        }
        target = next
        mark(true)
      }

      const rect = target.getBoundingClientRect()
      // A popover of a card is as wide as the card, so the subtask rows line up with it.
      const card = target.closest<HTMLElement>('[role="listitem"]')
      const frame = card?.getBoundingClientRect() ?? rect

      if (card) {
        root.style.width = `${frame.width}px`
      }

      // Below, a card's popover sits clear of the card's edge, so it does not cover the card. Above, it sits right on
      // the subtask row: clear of the whole card, it would be far from the button that opened it.
      const row = target.closest('[data-jiragami-parent]') ?? target
      const placement = placePopover({
        edge: card
          ? { left: frame.left, width: frame.width, top: row.getBoundingClientRect().top, bottom: frame.bottom }
          : rect,
        frame,
        onCard: card !== null,
        size: { width: root.offsetWidth, height: root.offsetHeight },
        viewport: { width: window.innerWidth, height: window.innerHeight },
        list: root.querySelector(`.${styles.list}`) !== null,
      })

      root.style.left = `${placement.left}px`
      root.style.top = `${placement.top}px`
      root.style.maxHeight = `${placement.maxHeight}px`
    },
  }

  function outside(event: Event): void {
    const node = event.target as Node

    const inside = stack.slice(stack.indexOf(popover)).some((each) => each.root.contains(node))

    if (!saving(popover) && !inside && !triggers().some((trigger) => trigger.contains(node))) {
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
  stack.push(popover)
  mark(true)
  popover.reposition()
  document.addEventListener('pointerdown', outside, true)
  window.addEventListener('resize', popover.reposition)
  window.addEventListener('scroll', popover.reposition, true)
  ;(focusFirst ? (items(root)[0] ?? root) : root).focus()

  return popover
}

/** For the content script: Jira drew the page again. The popover follows its anchor, or closes without it. */
export function repositionPopover(): void {
  // Bottom first: a popover above follows a control of the one below.
  for (const popover of [...stack]) {
    popover.reposition()
  }
}

/** Refresh an open overview without closing its dialog or losing keyboard position. */
export function updatePopover(anchorId: string, content: () => HTMLElement): void {
  const index = stack.findIndex((popover) => popover.root.dataset.jiragamiFor === anchorId)
  const root = stack[index]?.root

  if (!root) {
    return
  }

  const previous = root.querySelector<HTMLElement>(`.${styles['overview-items']}`)
  const scroll = previous?.scrollTop ?? 0
  const focus = items(root).indexOf(document.activeElement as HTMLElement)
  const focusedHref = (document.activeElement as HTMLAnchorElement | null)?.getAttribute('href')

  root.replaceChildren(content())

  const next = root.querySelector<HTMLElement>(`.${styles['overview-items']}`)

  if (next) {
    next.scrollTop = scroll
  }
  if (focus >= 0) {
    const same = items(root).find((item) => focusedHref && item.getAttribute('href') === focusedHref)

    ;(same ?? items(root)[focus] ?? root).focus()
  }
  // A popover above follows its control in the new content. The ones below are not touched: the card may be mid-redraw.
  for (const popover of stack.slice(index + 1)) {
    popover.reposition()
  }
}
