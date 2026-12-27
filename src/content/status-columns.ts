import { boardColumns, statusColumnPlaces } from 'content/board-config'
import { RETRY_MS } from 'content/issues'

type StatusPlaces = ReturnType<typeof statusColumnPlaces>

interface StatusColumnsDeps {
  /** The answer of Jira is there: the board can be drawn with it. */
  redraw: () => void
  load?: typeof boardColumns
  now?: () => number
}

/** The column of each status on the open board. Undefined while Jira has not told it. */
export function createStatusColumns({
  redraw,
  load = boardColumns,
  now = Date.now,
}: StatusColumnsDeps): (board: string | null, columns: { index: number; name: string }[]) => StatusPlaces | undefined {
  let current: string | null = null
  let config: Map<string, Set<string>> | null = null
  let askAt = 0

  function ask(board: string): void {
    askAt = Infinity
    void load(board).then((loaded) => {
      if (current !== board) {
        return
      }
      if (loaded) {
        config = loaded
        redraw()
      } else {
        askAt = now() + RETRY_MS
      }
    })
  }

  return (board, columns) => {
    if (board !== current) {
      current = board
      config = null
      askAt = 0
    }
    if (board && !config && now() >= askAt) {
      ask(board)
    }

    return config
      ? statusColumnPlaces(config, new Map(columns.map(({ index, name }) => [name.toLowerCase(), index])))
      : undefined
  }
}
