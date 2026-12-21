import { BoardAdapter, findSummary, KEY_PATTERN, listItemHost, placeFromLayout } from 'content/adapters/types'

const BROWSE = new RegExp(`/browse/(${KEY_PATTERN.source})(?:[/?#]|$)`)
const CARDLIKE = /card|tile|work-item|issue/i

function keysIn(element: Element): string[] {
  const keys = new Set<string>()

  for (const link of element.querySelectorAll('a[href*="/browse/"]')) {
    const key = BROWSE.exec(link.getAttribute('href') ?? '')?.[1]

    if (key) {
      keys.add(key)
    }
  }

  return [...keys]
}

/**
 * The fallback for a markup that we have no exact adapter for. It does not rely on exact test ids. A card is the
 * outermost element whose `data-testid` looks like a card (card, tile, work-item, issue) and that links to exactly
 * one ticket. It runs only on board pages. Less precise than an exact adapter, so it comes last: it keeps the
 * extension alive until a precise adapter is added.
 */
export const genericLinks: BoardAdapter = {
  id: 'generic-links',
  verified: { build: 100300, date: '2026-12-21' },
  onPath: (pathname) => /\/boards?\//.test(pathname),
  cards: (root) => {
    const candidates = [...root.querySelectorAll<HTMLElement>('[data-testid]')].filter(
      (element) => CARDLIKE.test(element.dataset.testid ?? '') && keysIn(element).length === 1
    )

    return candidates.filter((element) => !candidates.some((other) => other !== element && other.contains(element)))
  },
  keyOf: (card) => keysIn(card)[0] ?? null,
  parentHint: (card) => {
    const label = card.querySelector('[aria-label^="Parent: "]')

    return new RegExp(`^Parent: (${KEY_PATTERN.source})`).exec(label?.getAttribute('aria-label') ?? '')?.[1] ?? null
  },
  placeOf: placeFromLayout,
  hostOf: listItemHost,
  // Without a known card link, only the summary from Jira can find the summary element.
  summaryOf: (card, key, known) => (known ? findSummary(card, key, known, '') : null),
}
