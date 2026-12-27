import { clearIndents, indentAdjacentCards, stackedKey } from 'content/indent'
import { Board, BoardCard } from 'content/jira-adapter'

type Row = [key: string, parent: string | null, column?: number]

/** Cards in Jira order, with each column in its own list. */
function board(rows: Row[]): Board {
  document.body.replaceChildren()

  const lists = new Map<number, HTMLElement>()
  const cards = rows.map(([key, parentKey, column = 0]): BoardCard => {
    const list = lists.get(column) ?? document.createElement('div')
    const element = document.createElement('div')

    list.dataset.boardColumnIndex = String(column)
    lists.set(column, list)
    list.append(element)
    document.body.append(list)

    return { key, parentKey, element, host: element, column: String(column), lane: 0 }
  })

  return { adapter: null, cards }
}

const stacked = (rows: Row[]): string[] => {
  const read = board(rows)

  indentAdjacentCards(read)

  return rows.map(([key]) => key).filter((key) => stackedKey(key, read))
}

describe('indentAdjacentCards', () => {
  beforeEach(clearIndents)

  it('marks the whole block under the parent, not only its first subtask', () => {
    expect(
      stacked([
        ['A-1', null],
        ['A-2', 'A-1'],
        ['A-3', 'A-1'],
        ['A-4', 'A-1'],
      ])
    ).toEqual(['A-2', 'A-3', 'A-4'])
  })

  it('ends the block at another card', () => {
    expect(
      stacked([
        ['A-1', null],
        ['A-2', 'A-1'],
        ['A-9', null],
        ['A-3', 'A-1'],
      ])
    ).toEqual(['A-2'])
  })

  it('does not join siblings without their parent, or cards of two columns', () => {
    expect(
      stacked([
        ['A-2', 'A-1'],
        ['A-3', 'A-1'],
      ])
    ).toEqual([])
    expect(
      stacked([
        ['A-1', null],
        ['A-2', 'A-1', 1],
      ])
    ).toEqual([])
  })
})
