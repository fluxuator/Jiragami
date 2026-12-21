import { clearBoardConfig } from 'content/board-config'
import { IssueInfo } from 'content/issues'
import { createPendingMoves } from 'content/pending-moves'
import { closePopover } from 'content/render/popover'
import { createStatusActions, ParentContext } from 'content/status-actions'
import { statusGroups } from 'content/status-groups'

const info = (statusId: string, status: string, category: IssueInfo['category']): IssueInfo => ({
  parent: 'P-1',
  summary: `Task in ${status}`,
  status,
  statusId,
  statusColor: null,
  category,
  issueType: null,
  assignee: null,
})

const data = new Map([
  ['P-1', info('3', 'In Progress', 'progress')],
  ['P-2', info('1', 'To Do', 'todo')],
  ['P-3', info('1', 'To Do', 'todo')],
])
const lookup = (key: string): IssueInfo | undefined => data.get(key)
const parent: ParentContext = {
  key: 'P-1',
  statusId: '3',
  column: '1',
  lane: 0,
  columnName: 'In Progress',
  nearStatuses: ['3'],
}

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status })
const transitions = {
  transitions: [{ id: '21', to: { id: '3', name: 'In Progress', statusCategory: { key: 'indeterminate' } } }],
}

/** A mocked Jira: no request reaches a real site. */
function jira(failKey?: string) {
  return vi.fn((url: string, init?: RequestInit) => {
    if (url.includes('/configuration')) {
      return Promise.resolve(json({ columnConfig: { columns: [{ name: 'In Progress', statuses: [{ id: '3' }] }] } }))
    }
    if (init?.method === 'POST') {
      return Promise.resolve(url.includes(`/${failKey}/`) ? json({}, 403) : new Response(null, { status: 204 }))
    }

    return Promise.resolve(json(transitions))
  })
}

function setup(statusChanges: boolean, request = jira()) {
  const pending = createPendingMoves()
  const refresh = vi.fn()
  const actions = createStatusActions({
    info: lookup,
    statusChanges: () => statusChanges,
    pending,
    refresh,
    boardId: () => '268',
    request,
  })
  const anchor = document.createElement('button')

  anchor.dataset.jiragamiAnchor = 'P-1|1'
  document.body.replaceChildren(anchor)

  return { actions, anchor, pending, refresh, request }
}

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
const group = statusGroups(['P-2', 'P-3'], lookup)[0]!

beforeEach(() => {
  closePopover()
  clearBoardConfig()
})

describe('createStatusActions', () => {
  it('opens a read-only list from a badge, without any request', () => {
    const { actions, anchor, request } = setup(false)

    actions.onBadge(anchor, parent, group)

    expect(document.querySelector('.jiragami-popover-title')?.textContent).toBe('2 subtasks in To Do')
    expect(document.querySelector('.jiragami-popover input')).toBeNull()
    expect(request).not.toHaveBeenCalled()
  })

  it('closes the popover on a second click on the same badge', () => {
    const { actions, anchor } = setup(false)

    actions.onBadge(anchor, parent, group)
    actions.onBadge(anchor, parent, group)

    expect(document.querySelector('.jiragami-popover')).toBeNull()
  })

  it('asks for transitions only when the move popover opens', async () => {
    const { actions, anchor, request } = setup(true)

    expect(request).not.toHaveBeenCalled()
    actions.onMove(anchor, parent, ['P-2', 'P-3'])
    await settle()

    expect(request.mock.calls.map(([url]) => url)).toEqual([
      '/rest/api/3/issue/P-2/transitions?expand=transitions.fields&includeUnavailableTransitions=true',
      '/rest/api/3/issue/P-3/transitions?expand=transitions.fields&includeUnavailableTransitions=true',
      '/rest/agile/1.0/board/268/configuration',
    ])
    expect(document.querySelector('.jiragami-confirm')?.textContent).toBe('Move to In Progress')
  })

  it('after a move: refreshes the data, places the cards in the parent column, and closes with a message', async () => {
    const { actions, anchor, pending, refresh } = setup(true)

    actions.onMove(anchor, parent, ['P-2', 'P-3'])
    await settle()
    document.querySelector<HTMLButtonElement>('.jiragami-confirm')?.click()
    await settle()
    await settle()

    expect(refresh).toHaveBeenCalledWith(['P-2', 'P-3', 'P-1'])
    expect(pending.placeOf('P-2', { column: '2', lane: 0 })).toEqual({ column: '1', lane: 0 })
    expect(document.querySelector('.jiragami-popover')).toBeNull()
    expect(document.querySelector('.jiragami-toast')?.textContent).toContain('2 subtasks moved to In Progress.')
  })

  it('after a partial failure: names the failed subtask and keeps the popover open', async () => {
    const { actions, anchor, refresh } = setup(true, jira('P-3'))

    actions.onMove(anchor, parent, ['P-2', 'P-3'])
    await settle()
    document.querySelector<HTMLButtonElement>('.jiragami-confirm')?.click()
    await settle()
    await settle()

    expect(refresh).toHaveBeenCalledWith(['P-2', 'P-1'])
    expect(document.querySelector('.jiragami-popover')).not.toBeNull()
    expect(document.querySelector('.jiragami-toast')?.textContent).toContain(
      '1 of 2 subtasks moved. 1 could not be updated: P-3.'
    )
  })

  it('opens the move popover from a badge when status changes are on, with the subtasks of that status', async () => {
    const { actions, anchor } = setup(true)

    actions.onBadge(anchor, parent, group)
    await settle()

    expect(document.querySelectorAll('.jiragami-move-row')).toHaveLength(2)
    expect(document.querySelector('.jiragami-popover-title')?.textContent).toBe('Move 2 subtasks from To Do')
  })
})
