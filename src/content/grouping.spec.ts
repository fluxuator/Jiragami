import { CardPlace, groupCards, GroupInput } from 'content/grouping'
import { Category, ChildList, IssueInfo } from 'content/issues'

const card = (
  key: string,
  parentKey: string | null,
  column: string | null = '3',
  lane: number | null = 0
): CardPlace => ({
  key,
  parentKey,
  column,
  lane,
})

const info = (category: Category | null, status = 'Status'): IssueInfo => ({
  parent: null,
  summary: 'summary',
  status,
  statusId: null,
  statusColor: null,
  category,
  issueType: null,
  assignee: null,
})

function input(cards: CardPlace[], patch: Partial<GroupInput> = {}): GroupInput {
  return { cards, info: () => info('todo'), children: () => undefined, mode: 'column', ...patch }
}

describe('groupCards, within column', () => {
  it('groups subtasks in the column and swimlane of the parent, in Jira order', () => {
    const result = groupCards(input([card('A-1', null), card('A-3', 'A-1'), card('A-2', 'A-1')]))

    expect([...result.hidden]).toEqual(['A-3', 'A-2'])
    expect(result.groups.get('A-1')?.grouped.map(({ key }) => key)).toEqual(['A-3', 'A-2'])
    expect(result.markers.size).toBe(0)
  })

  it('groups subtasks with different statuses in the same column: the column comes from the layout', () => {
    const statuses = new Map([
      ['A-2', info('progress', 'Review')],
      ['A-3', info('progress', 'QA')],
    ])
    const result = groupCards(
      input([card('A-1', null), card('A-2', 'A-1'), card('A-3', 'A-1')], { info: (key) => statuses.get(key) })
    )

    expect(result.hidden.size).toBe(2)
  })

  it('keeps a subtask of another column in place, marks it, and counts it as elsewhere', () => {
    const result = groupCards(input([card('A-1', null, '3'), card('A-2', 'A-1', '1'), card('A-3', 'A-1', '3')]))

    expect(result.hidden.has('A-2')).toBe(false)
    expect(result.markers.get('A-2')).toBe('A-1')
    expect(result.groups.get('A-1')).toMatchObject({ total: 2, elsewhere: 1 })
  })

  it('keeps a subtask of another swimlane in place', () => {
    const result = groupCards(input([card('A-1', null, '3', 0), card('A-2', 'A-1', '3', 1)]))

    expect(result.hidden.size).toBe(0)
    expect(result.markers.get('A-2')).toBe('A-1')
    expect(result.groups.get('A-1')?.grouped).toEqual([])
  })

  it('keeps a subtask in place, without a marker, when its parent is not on the board', () => {
    const result = groupCards(input([card('A-2', 'A-1')]))

    expect(result.hidden.size).toBe(0)
    expect(result.markers.size).toBe(0)
    expect(result.groups.size).toBe(0)
  })

  it('never groups a card with an unknown column', () => {
    const result = groupCards(input([card('A-1', null, null), card('A-2', 'A-1', null)]))

    expect(result.hidden.size).toBe(0)
  })

  it('follows a subtask that moves to another column', () => {
    const before = groupCards(input([card('A-1', null, '3'), card('A-2', 'A-1', '3')]))
    const after = groupCards(input([card('A-1', null, '3'), card('A-2', 'A-1', '1')]))

    expect(before.hidden.has('A-2')).toBe(true)
    expect(after.hidden.has('A-2')).toBe(false)
    expect(after.markers.get('A-2')).toBe('A-1')
  })

  it('recalculates the children when the parent moves', () => {
    const result = groupCards(input([card('A-1', null, '1'), card('A-2', 'A-1', '3'), card('A-3', 'A-1', '1')]))

    expect(result.groups.get('A-1')?.grouped.map(({ key }) => key)).toEqual(['A-3'])
  })

  it('groups two levels under the top card', () => {
    const result = groupCards(input([card('E-1', null), card('S-1', 'E-1'), card('T-1', 'S-1')]))

    expect(result.groups.get('E-1')?.grouped).toEqual([
      { key: 'S-1', depth: 1, samePlace: true },
      { key: 'T-1', depth: 2, samePlace: true },
    ])
    expect(result.groups.has('S-1')).toBe(false)
  })

  it('hides nothing in a parent loop', () => {
    const result = groupCards(input([card('A-1', 'A-2'), card('A-2', 'A-1')]))

    expect(result.hidden.size).toBe(0)
  })
})

describe('groupCards, under parent', () => {
  it('groups subtasks of every column and swimlane, and tells which are in another place', () => {
    const result = groupCards(
      input([card('A-1', null, '3', 0), card('A-2', 'A-1', '1', 0), card('A-3', 'A-1', '3', 1)], { mode: 'parent' })
    )

    expect(result.hidden.size).toBe(2)
    expect(result.markers.size).toBe(0)
    expect(result.groups.get('A-1')?.grouped.map(({ samePlace }) => samePlace)).toEqual([false, false])
  })

  it('still adds no ticket that is not on the board', () => {
    const lists = new Map<string, ChildList>([['A-1', { keys: ['A-2', 'A-9'], complete: true }]])
    const result = groupCards(
      input([card('A-1', null), card('A-2', 'A-1', '1')], { mode: 'parent', children: (key) => lists.get(key) })
    )

    expect(result.groups.get('A-1')?.grouped.map(({ key }) => key)).toEqual(['A-2'])
    expect(result.groups.get('A-1')).toMatchObject({ total: 2, offBoard: 1 })
  })
})

describe('groupCards, totals', () => {
  it('counts all known subtasks by status category, also the ones without a card', () => {
    const lists = new Map<string, ChildList>([['A-1', { keys: ['A-2', 'A-3', 'A-4'], complete: true }]])
    const categories = new Map<string, IssueInfo>([
      ['A-2', info('done')],
      ['A-3', info('progress')],
      ['A-4', info('todo')],
    ])
    const result = groupCards(
      input([card('A-1', null), card('A-2', 'A-1')], {
        children: (key) => lists.get(key),
        info: (key) => categories.get(key),
      })
    )

    expect(result.groups.get('A-1')).toMatchObject({
      total: 3,
      complete: true,
      counts: { done: 1, progress: 1, todo: 1 },
      offBoard: 2,
      elsewhere: 0,
    })
  })

  it('marks the total as incomplete without a full list from Jira', () => {
    const partial = new Map<string, ChildList>([['A-1', { keys: ['A-2'], complete: false }]])

    expect(groupCards(input([card('A-1', null), card('A-2', 'A-1')])).groups.get('A-1')?.complete).toBe(false)
    expect(
      groupCards(input([card('A-1', null), card('A-2', 'A-1')], { children: (key) => partial.get(key) })).groups.get(
        'A-1'
      )?.complete
    ).toBe(false)
  })

  it('shows no progress when a status category is unknown', () => {
    const result = groupCards(input([card('A-1', null), card('A-2', 'A-1')], { info: () => info(null) }))

    expect(result.groups.get('A-1')?.counts).toBeNull()
  })

  it('makes no group for a card without subtasks', () => {
    expect(groupCards(input([card('A-1', null)])).groups.size).toBe(0)
  })
})

describe('groupCards, other columns', () => {
  it('lists the direct subtasks that are not grouped, on and off the board, in Jira rank order', () => {
    const result = groupCards(
      input([card('A-1', null, '1'), card('A-3', 'A-1', '2'), card('A-2', 'A-1', '1')], {
        children: () => ({ keys: ['A-4', 'A-3', 'A-2'], complete: true }),
      })
    )

    expect(result.groups.get('A-1')?.others).toEqual(['A-4', 'A-3'])
  })

  it('is empty when all subtasks are grouped', () => {
    const result = groupCards(input([card('A-1', null), card('A-2', 'A-1')]))

    expect(result.groups.get('A-1')?.others).toEqual([])
  })

  it('lists all subtasks when none is in the column of the parent', () => {
    const result = groupCards(
      input([card('A-1', null, '1'), card('A-2', 'A-1', '2'), card('A-3', 'A-1', '3')], {
        children: () => ({ keys: ['A-2', 'A-3'], complete: true }),
      })
    )

    expect(result.groups.get('A-1')).toMatchObject({ grouped: [], others: ['A-2', 'A-3'] })
  })
})
