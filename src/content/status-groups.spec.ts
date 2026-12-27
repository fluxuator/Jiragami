import { IssueInfo } from 'content/issue-info'
import { statusGroups, toneOf } from 'content/status-groups'

const info = (statusId: string | null, status: string, category: IssueInfo['category'], color: string | null = null) =>
  ({
    parent: 'P-1',
    summary: 's',
    status,
    statusId,
    statusColor: color,
    category,
    issueType: null,
    assignee: null,
  }) satisfies IssueInfo

describe(statusGroups, () => {
  it('groups by the real status, with its name and count, done last', () => {
    const data = new Map([
      ['A-1', info('3', 'Done', 'done')],
      ['A-2', info('1', 'To Do', 'todo')],
      ['A-3', info('2', 'In Progress', 'progress')],
      ['A-4', info('1', 'To Do', 'todo')],
    ])
    const groups = statusGroups(['A-1', 'A-2', 'A-3', 'A-4'], (key) => data.get(key))

    expect(groups.map(({ name, keys }) => [name, keys])).toEqual([
      ['To Do', ['A-2', 'A-4']],
      ['In Progress', ['A-3']],
      ['Done', ['A-1']],
    ])
  })

  it('keeps two statuses of one category apart, even with the same name in another workflow', () => {
    const data = new Map([
      ['A-1', info('10', 'Review', 'progress')],
      ['A-2', info('11', 'Review', 'progress')],
      ['A-3', info('12', 'Testing', 'progress')],
    ])

    expect(statusGroups(['A-1', 'A-2', 'A-3'], (key) => data.get(key))).toHaveLength(3)
  })

  it('puts tickets without data into one "Unknown status" group at the end', () => {
    const data = new Map([['A-1', info('1', 'To Do', 'todo')]])

    expect(statusGroups(['A-2', 'A-1'], (key) => data.get(key)).map(({ name }) => name)).toEqual([
      'To Do',
      'Unknown status',
    ])
  })
})

describe(toneOf, () => {
  it('uses the native Jira status color first', () => {
    expect(toneOf(info('1', 'Blocked', 'progress', 'green'))).toBe('success')
    expect(toneOf(info('1', 'Doing', 'todo', 'yellow'))).toBe('information')
    expect(toneOf(info('1', 'Open', 'done', 'blue-gray'))).toBe('neutral')
  })

  it('falls back to the status category, and then to neutral', () => {
    expect(toneOf(info('1', 'Fertig', 'done'))).toBe('success')
    expect(toneOf(info('1', 'In Arbeit', 'progress'))).toBe('information')
    expect(toneOf(info('1', 'Offen', 'todo'))).toBe('neutral')
    expect(toneOf(info('1', '?', null, 'purple'))).toBe('neutral')
    expect(toneOf(undefined)).toBe('neutral')
  })
})

describe(toneOf, () => {
  const progress = (statusId: string) => info(statusId, 'x', 'progress', 'yellow')

  it('gives the in-progress statuses of each board column its own color', () => {
    const columns = new Map(['10', '11', '12', '13', '14'].map((id, index) => [id, { index: index + 1, name: id }]))

    expect(['10', '11', '12', '13', '14'].map((id) => toneOf(progress(id), columns))).toEqual([
      'information',
      'discovery',
      'teal',
      'warning',
      'information',
    ])
  })

  it('gives statuses of one column the same color', () => {
    const columns = new Map([
      ['10', { index: 2, name: 'review' }],
      ['11', { index: 2, name: 'review' }],
    ])

    expect([toneOf(progress('10'), columns), toneOf(progress('11'), columns)]).toEqual(['discovery', 'discovery'])
  })

  it('leaves to do, done and unplaced statuses in their Jira color', () => {
    const columns = new Map([['1', { index: 2, name: 'review' }]])

    expect(toneOf(info('1', 'Open', 'todo', 'blue-gray'), columns)).toBe('neutral')
    expect(toneOf(info('1', 'Done', 'done', 'green'), columns)).toBe('success')
    expect(toneOf(progress('99'), columns)).toBe('information')
  })
})
