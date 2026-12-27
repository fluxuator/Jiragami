import { screen } from '@testing-library/preact'
import { clearBoardConfig } from 'content/board-config'
import { IssueInfo } from 'content/issue-info'
import { Request } from 'content/jira-request'
import { createPendingMoves } from 'content/pending-moves'
import { closePopover } from 'content/render/popover'
import { createStatusActions, ParentContext } from 'content/status-actions'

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
  const gathered = vi.fn()
  const redraw = vi.fn()
  const actions = createStatusActions({
    info: lookup,
    statusChanges: () => statusChanges,
    pending,
    refresh,
    gathered,
    redraw,
    boardId: () => '268',
    hidesColumn: (column) => column === '1',
    request,
  })
  const anchor = document.createElement('button')

  anchor.dataset.jiragamiAnchor = 'P-1|1'
  document.body.replaceChildren(anchor)

  return { actions, anchor, pending, refresh, gathered, redraw, request }
}

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0)
  })

beforeEach(() => {
  closePopover()
  clearBoardConfig()
})

describe(createStatusActions, () => {
  it('rejects badge reads and writes when disabled without calling Jira', async () => {
    const { actions, request } = setup(false)

    await expect(actions.transitions!.load('P-2')).rejects.toThrow(/disabled/)
    await expect(actions.transitions!.apply('P-2', '7')).rejects.toThrow(/disabled/)
    expect(request).not.toHaveBeenCalled()
  })

  it('prevents a second submission while Jira is applying a transition', async () => {
    const { actions, request, refresh } = setup(true)
    const first = actions.transitions!.apply('P-2', '7')

    await expect(actions.transitions!.apply('P-2', '7')).rejects.toThrow(/already/)
    await first
    expect(request).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith(['P-2'])
  })

  it('closes the popover on a second click on the same control', () => {
    const { actions, anchor } = setup(true)

    actions.onMove(anchor, parent, ['P-2'])
    expect(document.querySelector('.popover')).not.toBeNull()
    actions.onMove(anchor, parent, ['P-2'])
    expect(document.querySelector('.popover')).toBeNull()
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
    expect(screen.getByRole('button', { name: 'Move to In Progress' })).toBeDefined()
  })

  it('after a move: refreshes the data, places the cards in the parent column, and closes with a message', async () => {
    const { actions, anchor, pending, refresh } = setup(true)

    actions.onMove(anchor, parent, ['P-2', 'P-3'])
    await settle()
    screen.getByRole('button', { name: /^Move to/ }).click()
    await settle()
    await settle()

    expect(refresh).toHaveBeenCalledWith(['P-2', 'P-3', 'P-1'])
    expect(pending.placeOf('P-2', { column: '2', lane: 0 })).toEqual({ column: '1', lane: 0 })
    expect(document.querySelector('.popover')).toBeNull()
    expect(document.querySelector('.toast')?.textContent).toContain('2 subtasks moved to In Progress.')
  })

  it('after a partial failure: names the failed subtask and keeps the popover open', async () => {
    const { actions, anchor, refresh } = setup(true, jira('P-3'))

    actions.onMove(anchor, parent, ['P-2', 'P-3'])
    await settle()
    screen.getByRole('button', { name: /^Move to/ }).click()
    await settle()
    await settle()

    expect(refresh).toHaveBeenCalledWith(['P-2', 'P-1'])
    expect(document.querySelector('.popover')).not.toBeNull()
    expect(document.querySelector('.toast')?.textContent).toContain(
      '1 of 2 subtasks moved. Jira did not update 1: P-3.'
    )
  })
})

describe('gather', () => {
  it('sends no request for the subtasks that stand under the parent already', async () => {
    const request = vi.fn<Request>(() => Promise.resolve(new Response(null, { status: 204 })))
    const { actions, gathered } = setup(false, request)

    await actions.gather('P-1', ['P-2', 'P-3', 'P-4'], ['P-4'])
    expect(request.mock.calls.map(([, init]) => init?.body)).toEqual([
      JSON.stringify({ issues: ['P-4'], rankAfterIssue: 'P-3' }),
    ])
    expect(gathered).toHaveBeenCalledWith('P-1', ['P-2', 'P-3', 'P-4'])
  })

  const ranks = (failKey: string) =>
    vi.fn((_url: string, init?: RequestInit) =>
      Promise.resolve(
        typeof init?.body === 'string' && init.body.includes(`["${failKey}"]`)
          ? json({}, 403)
          : new Response(null, { status: 204 })
      )
    )

  it('reports only the moved subtasks, so a failed one stays where it is', async () => {
    const { actions, gathered } = setup(false, ranks('P-3'))

    actions.onGather(parent, ['P-2', 'P-3'])
    await settle()

    expect(gathered).toHaveBeenCalledWith('P-1', ['P-2'])
  })

  it('does not ask for a reload after a full success', async () => {
    const { actions } = setup(false, ranks('none'))

    actions.onGather(parent, ['P-2'])
    await settle()

    expect(screen.getByText('1 subtask moved under P-1.')).toBeDefined()
  })

  it('is busy until Jira answers, and a second click sends nothing', async () => {
    const request = ranks('P-2')
    const { actions, redraw } = setup(false, request)

    actions.onGather(parent, ['P-2'])
    actions.onGather(parent, ['P-2'])

    expect(actions.gathering('P-1')).toBe(true)
    await settle()
    expect(actions.gathering('P-1')).toBe(false)
    expect(request).toHaveBeenCalledTimes(1)
    expect(redraw).toHaveBeenCalledTimes(2)
  })

  it('keeps a failure for the card until the next try, without a toast', async () => {
    const { actions } = setup(false, ranks('P-3'))

    actions.onGather(parent, ['P-2', 'P-3'])
    await settle()

    expect(actions.gatherError('P-1')).toBe('1 of 2 subtasks moved under P-1. Jira did not move 1: P-3.')
    expect(screen.queryByText(/Jira did not move/)).toBeNull()

    actions.onGather(parent, ['P-3'])
    expect(actions.gatherError('P-1')).toBeUndefined()
    await settle()
  })
})

describe('hidden subtasks', () => {
  it('starts hidden in a column that hides, flips per parent, and sends nothing to Jira', () => {
    const { actions, redraw, request } = setup(false)

    expect(actions.hidden('P-1', '1')).toBe(true)
    actions.onToggleHidden('P-1', '1')
    expect(actions.hidden('P-1', '1')).toBe(false)
    expect(actions.hidden('P-9', '1')).toBe(true)
    actions.onToggleHidden('P-1', '1')
    expect(actions.hidden('P-1', '1')).toBe(true)
    expect(redraw).toHaveBeenCalledTimes(2)
    expect(request).not.toHaveBeenCalled()
  })

  it('shows a column that does not hide at first, and lets the user hide it there too', () => {
    const { actions } = setup(false)

    expect(actions.hidden('P-1', '0')).toBe(false)
    actions.onToggleHidden('P-1', '0')
    expect(actions.hidden('P-1', '0')).toBe(true)
    // The parent moved on: the other column has its own default.
    expect(actions.hidden('P-1', '2')).toBe(false)
    actions.resetHidden('0')
    expect(actions.hidden('P-1', '0')).toBe(false)
  })

  it('hides again after a new gather, and after the user turns the column on again', async () => {
    const { actions } = setup(
      false,
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 })))
    )

    actions.onToggleHidden('P-1', '1')
    actions.onGather(parent, ['P-2'])
    expect(actions.hidden('P-1', '1')).toBe(true)
    await settle()

    actions.onToggleHidden('P-1', '1')
    actions.resetHidden('1')
    expect(actions.hidden('P-1', '1')).toBe(true)
  })
})
