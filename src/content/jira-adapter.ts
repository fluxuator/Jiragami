import { detectAdapter } from 'content/adapters'
import { BoardAdapter } from 'content/adapters/types'
import { IssueInfo } from 'content/issues'

/** One card on the board, with what the page and the cache say about it. */
export interface BoardCard {
  element: HTMLElement
  /** The element that is hidden when the card is grouped. */
  host: HTMLElement
  key: string
  parentKey: string | null
  /** The column index from the board layout, or null when the page does not say it. */
  column: string | null
  /** The swimlane, as a number in page order, or null when the page has no swimlane markup. */
  lane: number | null
}

export interface Board {
  /** The adapter that matched, or null when the page has no cards that we know. */
  adapter: BoardAdapter | null
  /** True when every card has a known column: only then "within column" grouping is possible. */
  hasColumns: boolean
  cards: BoardCard[]
}

/**
 * The only place that reads the page. The adapters in `adapters/` find out which markup the page has. A card may
 * show its parent itself (the Parent field). The Jira API answer is better, so it wins once it is cached.
 */
export function readBoard(root: ParentNode, info: (key: string) => IssueInfo | undefined): Board {
  const found = detectAdapter(root)

  if (!found) {
    return { adapter: null, hasColumns: false, cards: [] }
  }

  const { adapter } = found
  const lanes = new Map<Element, number>()
  const cards: BoardCard[] = []

  for (const element of found.cards) {
    const key = adapter.keyOf(element)

    // A copy of a card in our nested cards is not a card.
    if (!key || element.closest('[data-jiragami-own]')) {
      continue
    }

    const known = info(key)
    const { column, lane } = adapter.placeOf(element)

    if (lane && !lanes.has(lane)) {
      lanes.set(lane, lanes.size)
    }
    cards.push({
      element,
      host: adapter.hostOf(element),
      key,
      parentKey: known ? known.parent : adapter.parentHint(element),
      column,
      lane: lane ? (lanes.get(lane) ?? null) : null,
    })
  }

  return { adapter, hasColumns: cards.length > 0 && cards.every((card) => card.column !== null), cards }
}
