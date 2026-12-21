/** Where a card is on the board. */
export interface Place {
  column: string | null
  lane: number | null
}

const KEEP_MS = 10 * 60_000

export interface PendingMoves {
  add: (keys: string[], place: Place) => void
  /** The place of a card: the new one while Jira still draws the card in its old column. */
  placeOf: (key: string, drawn: Place) => Place
}

/**
 * After a move, Jira can draw the card in its old column until the board refreshes. For that time Jiragami uses the
 * new place, so the subtask is grouped under its parent at once and no stale card stays. The override ends when
 * Jira draws the card in the new place, or after some minutes.
 */
export function createPendingMoves(now: () => number = Date.now): PendingMoves {
  const moves = new Map<string, Place & { until: number }>()

  return {
    add: (keys, place) => {
      for (const key of keys) {
        moves.set(key, { ...place, until: now() + KEEP_MS })
      }
    },
    placeOf: (key, drawn) => {
      const move = moves.get(key)

      if (!move || move.until < now() || (move.column === drawn.column && move.lane === drawn.lane)) {
        moves.delete(key)

        return drawn
      }

      return { column: move.column, lane: move.lane }
    },
  }
}
