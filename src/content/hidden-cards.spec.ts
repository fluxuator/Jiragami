import { groupCards } from 'content/grouping'
import { hideCards, showCards } from 'content/hidden-cards'
import { clearIndents, indentAdjacentCards } from 'content/indent'
import { BoardCard } from 'content/jira-adapter'

/** One column with a gap, and the hidden cards after `hideCards`. */
function hiddenIn(rows: [key: string, parent: string | null][], hidden = true): string[] {
  const list = document.createElement('div')

  list.dataset.boardColumnIndex = '0'
  list.style.rowGap = '4px'
  document.body.replaceChildren(list)

  const cards = rows.map(([key, parentKey]): BoardCard => {
    const element = document.createElement('div')

    element.id = key
    list.append(element)

    return { key, parentKey, element, host: element, column: '0', lane: 0 }
  })
  const board = { adapter: null, cards }
  const result = groupCards({ cards, info: () => undefined, children: () => undefined })

  indentAdjacentCards(board)
  hideCards(board, result, { hidden: () => hidden, columnOf: () => ({ index: 0, name: null }) })

  return [...list.querySelectorAll('[data-jiragami-hidden]')].map((card) => card.id)
}

describe('hideCards', () => {
  beforeEach(() => {
    clearIndents()
    showCards()
  })

  it('hides the subtasks under the parent, and takes their gap away', () => {
    expect(
      hiddenIn([
        ['A-1', null],
        ['A-2', 'A-1'],
        ['A-3', 'A-1'],
      ])
    ).toEqual(['A-2', 'A-3'])
    expect(document.getElementById('A-2')!.style.getPropertyValue('--jiragami-list-gap')).toBe('4px')

    showCards()
    expect(document.body.innerHTML).not.toMatch(/jiragami-(hidden|list-gap)/)
  })

  it('hides nothing while one subtask stands away, or when the user does not want it', () => {
    expect(
      hiddenIn([
        ['A-1', null],
        ['A-2', 'A-1'],
        ['A-9', null],
        ['A-3', 'A-1'],
      ])
    ).toEqual([])
    expect(
      hiddenIn(
        [
          ['A-1', null],
          ['A-2', 'A-1'],
        ],
        false
      )
    ).toEqual([])
  })
})
