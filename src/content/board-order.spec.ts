import { createBoardOrder, previousHost } from 'content/board-order'
import { BoardCard } from 'content/jira-adapter'

/** Columns of list items. `+` stands for a child of the list that is not a card. */
function draw(...columns: string[][]): BoardCard[] {
  document.body.innerHTML = columns
    .map((keys) => `<div role="list">${keys.map((key) => `<div role="listitem" id="${key}"></div>`).join('')}</div>`)
    .join('')

  return columns.flat().flatMap((key) => {
    const host = document.getElementById(key)!

    return key === '+' ? [] : [{ key, host, element: host, parentKey: null, column: null, lane: null }]
  })
}

const keys = (cards: BoardCard[]): string[] => cards.map((card) => card.key)
const orders = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('[role="listitem"]')].map((item) => item.style.order)

describe('createBoardOrder', () => {
  it('shows the gathered cards right after their parent, without moving any node', () => {
    const cards = draw(['A', 'P', 'B', 'S1', 'S2', '+'])
    const order = createBoardOrder()

    order.gathered('P', ['S1', 'S2'])

    expect(keys(order.apply(cards))).toStrictEqual(['A', 'P', 'S1', 'S2', 'B'])
    expect(orders()).toStrictEqual(['0', '1', '4', '2', '3', '5'])
    expect([...document.querySelectorAll('[role="listitem"]')].map((item) => item.id)).toStrictEqual([
      'A',
      'P',
      'B',
      'S1',
      'S2',
      '+',
    ])
    expect(previousHost(document.getElementById('S1')!)?.id).toBe('P')
    expect(previousHost(document.getElementById('B')!)?.id).toBe('S2')
  })

  it('changes nothing on a second run', async () => {
    const cards = draw(['P', 'B', 'S1'])
    const order = createBoardOrder()
    const changes = vi.fn()

    order.gathered('P', ['S1'])
    order.apply(cards)
    new MutationObserver(changes).observe(document.body, { subtree: true, attributes: true })
    order.apply(cards)
    await Promise.resolve()

    expect(changes).not.toHaveBeenCalled()
  })

  it('leaves a card in another column where it is', () => {
    const cards = draw(['P', 'B'], ['C', 'S1'])
    const order = createBoardOrder()

    order.gathered('P', ['S1'])

    expect(keys(order.apply(cards))).toStrictEqual(['P', 'B', 'C', 'S1'])
    expect(orders()).toStrictEqual(['', '', '', ''])
  })

  it.each(['reset', 'clear'] as const)('removes every order on %s', (method) => {
    const cards = draw(['P', 'B', 'S1'])
    const order = createBoardOrder()

    order.gathered('P', ['S1'])
    order.apply(cards)
    order[method]()

    expect(orders()).toStrictEqual(['', '', ''])
    expect(keys(order.apply(cards))).toStrictEqual(method === 'reset' ? ['P', 'S1', 'B'] : ['P', 'B', 'S1'])
  })

  it('shows the subtasks in the order Jira ranked them, not in the order they stood', () => {
    const cards = draw(['P', 'X', 'A', 'B'])
    const order = createBoardOrder()

    order.gathered('P', ['B', 'A'])

    expect(keys(order.apply(cards))).toStrictEqual(['P', 'B', 'A', 'X'])
  })

  it('keeps an earlier gathered card under the parent when its second move fails', () => {
    const cards = draw(['P', 'X', 'A', 'B', 'C'])
    const order = createBoardOrder()

    order.gathered('P', ['A', 'B'])
    order.apply(cards)
    order.gathered('P', ['B', 'C'])

    expect(keys(order.apply(cards))).toStrictEqual(['P', 'B', 'C', 'A', 'X'])
  })

  it('forgets the gather when Jira itself draws the cards in another order', () => {
    const order = createBoardOrder()

    order.gathered('P', ['A'])
    order.apply(draw(['P', 'X', 'A']))

    expect(keys(order.apply(draw(['P', 'X', 'New', 'A'])))).toStrictEqual(['P', 'A', 'X', 'New'])
    expect(keys(order.apply(draw(['A', 'P', 'X'])))).toStrictEqual(['A', 'P', 'X'])
    expect(keys(order.apply(draw(['P', 'X', 'A'])))).toStrictEqual(['P', 'X', 'A'])
  })
})
