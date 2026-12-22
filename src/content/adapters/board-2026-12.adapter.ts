import { BoardAdapter, findSummary, KEY_PATTERN, listItemHost, placeFromLayout } from 'content/adapters/types'

/** A ticket link, by its URL. The URL is part of the product, so it is more stable than a test id or a class name. */
const BROWSE = new RegExp(`/browse/(${KEY_PATTERN.source})(?:[/?#]|$)`)
const TICKET_LINK = 'a[href*="/browse/"]'

function ticketLinks(element: Element): HTMLAnchorElement[] {
  return [...element.querySelectorAll<HTMLAnchorElement>(TICKET_LINK)].filter(
    (link) => !link.closest('[data-jiragami-own]') && BROWSE.test(link.href || '')
  )
}

/** The distinct ticket keys that the element links to. A card links to its own key several times. */
function keysOf(element: Element): Set<string> {
  return new Set(ticketLinks(element).flatMap((link) => BROWSE.exec(link.getAttribute('href') ?? '')?.[1] ?? []))
}

/**
 * A card is a list item (`role="listitem"`) in a column (`data-board-column-index`) whose links all point to one
 * ticket. The card box is the only child of that item. Column, swimlane and list roles do not depend on the language of
 * the user, and nothing here uses a test id or a class name.
 */
function cardOf(item: HTMLElement): HTMLElement | null {
  if (item.closest('[data-board-column-index]') === null || keysOf(item).size !== 1) {
    return null
  }

  return item.firstElementChild instanceof HTMLElement ? item.firstElementChild : null
}

/** The Kanban board by its list roles and layout attributes, with no test ids. First in ADAPTERS, never second. */
export const board202612Adapter: BoardAdapter = {
  id: 'board-2026-12',
  verified: { build: 100300, date: '2026-12-21' },
  cards: (root) =>
    [...root.querySelectorAll<HTMLElement>('[role="listitem"]')]
      .map(cardOf)
      .filter((card): card is HTMLElement => card !== null),
  keyOf: (card) => {
    const href = ticketLinks(card)[0]?.getAttribute('href') ?? ''

    return BROWSE.exec(href)?.[1] ?? null
  },
  // Same reading as `board-2026-12`: the Parent field shows "Parent: KEY" in its accessible name.
  parentHint: (card) => {
    const label = card.querySelector('[role="group"][aria-label="Parent"] [aria-label^="Parent: "]')

    return new RegExp(`^Parent: (${KEY_PATTERN.source})`).exec(label?.getAttribute('aria-label') ?? '')?.[1] ?? null
  },
  placeOf: placeFromLayout,
  hostOf: listItemHost,
  summaryOf: (card, key, known) =>
    findSummary(
      card,
      key,
      known,
      ticketLinks(card)
        .map((link) => link.getAttribute('aria-label') ?? '')
        .join(' ')
    ),
}
