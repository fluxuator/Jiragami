import { IssueInfo } from 'content/issue-info'
import { JiraError } from 'content/jira-request'
import { defaultDestination, destinations, initialSelection, planFor } from 'content/move-plan'
import { Transition } from 'content/transitions'

const info = (statusId: string, status: string, category: IssueInfo['category']): IssueInfo => ({
  parent: 'P-1',
  summary: 's',
  status,
  statusId,
  statusColor: null,
  category,
  issueType: null,
  assignee: null,
})

const to = (id: string, extra: Partial<Transition> = {}): Transition => ({
  id: `t${id}`,
  to: { id, name: `S${id}`, category: id === '9' ? 'done' : 'progress', color: null },
  available: true,
  requiredFields: [],
  ...extra,
})

describe(destinations, () => {
  it('counts each ticket once and picks a usable route to the same status', () => {
    const routes = [to('3', { available: false }), to('3', { id: 'a' }), to('3', { id: 'b' })]

    expect(destinations(new Map([['A-1', routes]]), null)).toMatchObject([{ reachable: 1 }])
    expect(planFor(undefined, routes, '3')).toEqual({ transitionId: 'a' })
  })

  it('lists every target status once, the statuses of the parent column first', () => {
    const list = destinations(
      new Map([
        ['A-1', [to('3'), to('9')]],
        ['A-2', [to('3'), to('4')]],
      ]),
      new Set(['4'])
    )

    expect(list.map(({ id, inColumn, reachable }) => [id, inColumn, reachable])).toEqual([
      ['4', true, 1],
      ['3', false, 2],
      ['9', false, 1],
    ])
  })

  it('handles mixed workflows: each ticket has its own transition id to the same status', () => {
    const list = destinations(
      new Map([
        ['A-1', [to('3', { id: 'x1' })]],
        ['A-2', [to('3', { id: 'y7' })]],
      ]),
      null
    )

    expect(list).toHaveLength(1)
    expect(list[0]?.reachable).toBe(2)
  })

  it('counts a blocked transition as a destination that no ticket can reach', () => {
    const list = destinations(
      new Map([['A-1', [to('3', { available: false }), to('5', { requiredFields: ['X'] })]]]),
      null
    )

    expect(list.map(({ reachable }) => reachable)).toEqual([0, 0])
  })

  it('is empty without any transition', () => {
    expect(destinations(new Map([['A-1', []]]), null)).toEqual([])
  })
})

describe(defaultDestination, () => {
  const list = destinations(
    new Map([
      ['A-1', [to('3'), to('4')]],
      ['A-2', [to('4')]],
    ]),
    new Set(['3', '4'])
  )

  it('uses the status of the parent when the subtasks can go there', () => {
    expect(defaultDestination(list, '3')).toBe('3')
  })

  it('else uses the first reachable status of the parent column', () => {
    expect(defaultDestination(list, '77')).toBe('3')
  })

  it('else selects nothing', () => {
    expect(defaultDestination(destinations(new Map([['A-1', [to('8')]]]), new Set(['3'])), '3')).toBeNull()
  })
})

describe(planFor, () => {
  it('uses the transition of this ticket to the destination', () => {
    expect(planFor(info('1', 'To Do', 'todo'), [to('3', { id: 'w5' })], '3')).toEqual({ transitionId: 'w5' })
  })

  it('explains why a ticket cannot move', () => {
    const todo = info('1', 'To Do', 'todo')

    expect(planFor(info('3', 'S3', 'progress'), [], '3')).toEqual({ reason: 'Already in S3.' })
    expect(planFor(todo, [to('4')], '3')).toEqual({
      reason: 'The workflow of this ticket has no move from To Do to this status.',
    })
    expect(planFor(todo, [to('3', { available: false })], '3')).toEqual({
      reason: 'A Jira workflow condition blocks this move.',
    })
    expect(planFor(todo, [to('3', { requiredFields: ['Resolution', 'Fix versions'] })], '3')).toEqual({
      reason: 'Jira needs more fields (Resolution, Fix versions). Open the ticket to move it.',
    })
    expect(planFor(todo, new JiraError('permission', 'No permission.'), '3')).toEqual({ reason: 'No permission.' })
    expect(planFor(todo, undefined, '3')).toEqual({ reason: 'Jiragami gets the transitions now.' })
  })
})

describe(initialSelection, () => {
  const data = new Map([
    ['A-1', info('1', 'To Do', 'todo')],
    ['A-2', info('9', 'Done', 'done')],
    ['A-3', info('1', 'To Do', 'todo')],
  ])
  const all = new Map([
    ['A-1', [to('3'), to('9')]],
    ['A-2', [to('3')]],
    ['A-3', [to('9')]],
  ])

  it('selects the tickets that can move, but not done tickets for an open status', () => {
    expect([...initialSelection(['A-1', 'A-2', 'A-3'], (key) => data.get(key), all, '3')]).toEqual(['A-1'])
  })

  it('selects done tickets when the destination is done too', () => {
    expect([...initialSelection(['A-1', 'A-2', 'A-3'], (key) => data.get(key), all, '9')]).toEqual(['A-1', 'A-3'])
  })
})
