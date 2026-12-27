import { Board, BoardCard } from 'content/jira-adapter'

const indexes = new WeakMap<BoardCard[], Map<string, BoardCard>>()

/** The card of a ticket on this board. The index is built once per list of cards, not searched per ticket. */
export function cardOf(board: Board, key: string): BoardCard | undefined {
  let index = indexes.get(board.cards)

  if (!index) {
    index = new Map()
    for (const card of board.cards) {
      if (!index.has(card.key)) {
        index.set(card.key, card)
      }
    }
    indexes.set(board.cards, index)
  }

  return index.get(key)
}
