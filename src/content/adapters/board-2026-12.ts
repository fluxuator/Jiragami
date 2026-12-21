import { BoardAdapter, findSummary, KEY_PATTERN, listItemHost, placeFromLayout } from 'content/adapters/types'

const LINK = 'a[data-board-card-link]'

/** The Kanban board as rendered in December 2026. Exact `data-testid` values: precise, but the first to break. */
export const board202612: BoardAdapter = {
  id: 'board-2026-12',
  verified: { build: 100300, date: '2026-12-21' },
  cards: (root) => [...root.querySelectorAll<HTMLElement>('[data-testid="board.content.cell.card"]')],
  keyOf: (card) => {
    const href = card.querySelector(LINK)?.getAttribute('href') ?? ''

    return new RegExp(`/browse/(${KEY_PATTERN.source})`).exec(href)?.[1] ?? null
  },
  parentHint: (card) => {
    const label = card.querySelector('[role="group"][aria-label="Parent"] [aria-label^="Parent: "]')

    return new RegExp(`^Parent: (${KEY_PATTERN.source})`).exec(label?.getAttribute('aria-label') ?? '')?.[1] ?? null
  },
  placeOf: placeFromLayout,
  hostOf: listItemHost,
  summaryOf: (card, key, known) =>
    findSummary(card, key, known, card.querySelector(LINK)?.getAttribute('aria-label') ?? ''),
}
