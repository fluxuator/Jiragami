import { IssueInfo } from 'content/issues'
import { TransitionsOf } from 'content/move-plan'
import { makeMoveContent, MoveInput } from 'content/render/move-popover'
import { makeStatusList } from 'content/render/status-list'
import { JiraError, MoveResult, Transition } from 'content/transitions'

const info = (statusId: string, status: string, category: IssueInfo['category']): IssueInfo => ({
  parent: 'P-1',
  summary: `Task in ${status}`,
  status,
  statusId,
  statusColor: null,
  category,
  issueType: null,
  assignee: { name: 'Test User', avatarUrl: null },
})

const to = (transitionId: string, id: string, name: string, extra: Partial<Transition> = {}): Transition => ({
  id: transitionId,
  to: { id, name, category: id === '9' ? 'done' : 'progress', color: null },
  available: true,
  requiredFields: [],
  ...extra,
})

const data = new Map([
  ['P-2', info('1', 'To Do', 'todo')],
  ['P-3', info('1', 'To Do', 'todo')],
  ['P-4', info('9', 'Done', 'done')],
  ['P-5', info('5', 'Backlog', 'todo')],
])

function setup(patch: Partial<MoveInput> = {}, transitions?: Map<string, TransitionsOf>) {
  const all =
    transitions ??
    new Map<string, TransitionsOf>([
      ['P-2', [to('21', '3', 'In Progress'), to('31', '9', 'Done')]],
      // Another workflow: other transition ids to the same status.
      ['P-3', [to('7', '3', 'In Progress')]],
      ['P-4', [to('41', '3', 'In Progress')]],
      ['P-5', [to('51', '3', 'In Progress', { requiredFields: ['Resolution'] })]],
    ])
  let resolve: (results: MoveResult[]) => void = () => undefined
  const input: MoveInput = {
    title: 'Move subtasks',
    keys: ['P-2', 'P-3', 'P-4', 'P-5'],
    parentKey: 'P-1',
    parentStatusId: '3',
    info: (key) => data.get(key),
    load: () => Promise.resolve({ transitions: all, columnStatuses: new Set(['3', '4']) }),
    submit: vi.fn(
      () =>
        new Promise<MoveResult[]>((done) => {
          resolve = done
        })
    ),
    onDone: vi.fn(),
    onCancel: vi.fn(),
    setBusy: vi.fn(),
    ...patch,
  }
  const element = makeMoveContent(input)

  document.body.replaceChildren(element)

  return { element, input, finish: (results: MoveResult[]) => resolve(results) }
}

const boxes = (element: HTMLElement): HTMLInputElement[] => [
  ...element.querySelectorAll<HTMLInputElement>('.jiragami-pick input'),
]
const checked = (element: HTMLElement): boolean[] => boxes(element).map((box) => box.checked)
const all = (element: HTMLElement): HTMLInputElement =>
  element.querySelector('.jiragami-select-all input') as HTMLInputElement
const confirm = (element: HTMLElement): HTMLButtonElement =>
  element.querySelector('.jiragami-confirm') as HTMLButtonElement
const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0)
  })

describe('makeMoveContent', () => {
  it('says that it loads, and allows nothing before the transitions are known', () => {
    const { element } = setup({ load: () => new Promise<never>(() => {}) })

    expect(element.textContent).toContain('Jiragami gets the transitions')
    expect(confirm(element).disabled).toBe(true)
  })

  it('selects the status of the parent and checks the subtasks that can go there, but not the done one', async () => {
    const { element } = setup()

    await settle()

    expect((element.querySelector('select') as HTMLSelectElement).value).toBe('3')
    expect(checked(element)).toEqual([true, true, false, false])
    expect(confirm(element).textContent).toBe('Move to In Progress')
    expect(element.querySelector('.jiragami-selected')?.textContent).toBe('2 selected')
  })

  it('disables a subtask that cannot move there and says why, with a link to Jira', async () => {
    const { element } = setup()

    await settle()

    const row = element.querySelectorAll('.jiragami-move-row')[3] as HTMLElement

    expect(boxes(element)[3]?.disabled).toBe(true)
    expect(row.querySelector('.jiragami-reason')?.textContent).toBe(
      'Jira needs more fields (Resolution). Open the ticket to move it.'
    )
    expect(row.querySelector('a')?.getAttribute('href')).toBe('/browse/P-5')
  })

  it('has a select-all box with an indeterminate state', async () => {
    const { element } = setup()

    await settle()
    boxes(element)[0]?.click()
    await settle()
    expect(all(element).indeterminate).toBe(true)
    all(element).click()
    await settle()
    expect(checked(element)).toEqual([true, true, true, false])
    expect(all(element).checked).toBe(true)
    all(element).click()
    await settle()
    expect(checked(element)).toEqual([false, false, false, false])
    expect(confirm(element).disabled).toBe(true)
  })

  it('lists the column statuses first and marks a status that no subtask can reach', async () => {
    const { element } = setup(
      {},
      new Map<string, TransitionsOf>([
        ['P-2', [to('21', '3', 'In Progress'), to('22', '8', 'Blocked', { available: false })]],
        ['P-3', []],
        ['P-4', []],
        ['P-5', []],
      ])
    )

    await settle()

    const groups = [...element.querySelectorAll('optgroup')].map((group) => group.label)
    const blocked = element.querySelector<HTMLOptionElement>('option[value="8"]')

    expect(groups).toEqual(['In this column', 'Other statuses'])
    expect(blocked?.disabled).toBe(true)
    expect(blocked?.textContent).toBe('Blocked (not available)')
  })

  it('sends the transition id of each subtask, once, also after a second click', async () => {
    const { element, input } = setup()

    await settle()
    confirm(element).click()
    confirm(element).click()

    expect(input.submit).toHaveBeenCalledTimes(1)
    expect(input.submit).toHaveBeenCalledWith([
      { key: 'P-2', transitionId: '21' },
      { key: 'P-3', transitionId: '7' },
    ])
    expect(input.setBusy).toHaveBeenCalledWith(true)
    await settle()
    expect(confirm(element).textContent).toBe('Moving')
  })

  it('reports success only after Jira confirms it', async () => {
    const { element, input, finish } = setup()

    await settle()
    confirm(element).click()
    expect(input.onDone).not.toHaveBeenCalled()
    finish([
      { key: 'P-2', ok: true },
      { key: 'P-3', ok: true },
    ])
    await settle()

    expect(input.onDone).toHaveBeenCalledWith(
      [
        { key: 'P-2', ok: true },
        { key: 'P-3', ok: true },
      ],
      expect.objectContaining({ id: '3', name: 'In Progress' })
    )
    expect(input.setBusy).toHaveBeenLastCalledWith(false)
  })

  it('keeps the failed subtasks after a partial failure, with the reason from Jira', async () => {
    const { element, finish } = setup()

    await settle()
    confirm(element).click()
    finish([
      { key: 'P-2', ok: true },
      {
        key: 'P-3',
        ok: false,
        error: new JiraError('permission', 'You do not have permission to change this ticket.'),
      },
    ])
    await settle()

    const rows = element.querySelectorAll('.jiragami-move-row')

    expect(rows[0]?.querySelector('.jiragami-reason')?.textContent).toBe('Moved to In Progress.')
    expect(boxes(element)[0]?.disabled).toBe(true)
    expect(rows[1]?.querySelector('.jiragami-reason')?.textContent).toBe(
      'You do not have permission to change this ticket.'
    )
    expect(rows[1]?.classList).toContain('jiragami-failed')
    expect(checked(element)).toEqual([false, true, false, false])
  })

  it('says so when no transition is available', async () => {
    const { element } = setup(
      {},
      new Map<string, TransitionsOf>([
        ['P-2', []],
        ['P-3', new JiraError('session', 'Your Jira session expired.')],
        ['P-4', []],
        ['P-5', []],
      ])
    )

    await settle()

    expect(element.querySelector('.jiragami-move-note')?.textContent).toBe(
      'Jira offers no status change for these subtasks.'
    )
    expect(confirm(element).disabled).toBe(true)
  })

  it('checks only the subtasks of the badge that opened it', async () => {
    const { element } = setup({ limitTo: ['P-3'] })

    await settle()

    expect(checked(element)).toEqual([false, true, false, false])
  })

  it('cancels without any request', async () => {
    const { element, input } = setup()

    await settle()
    element.querySelector<HTMLButtonElement>('.jiragami-cancel')?.click()

    expect(input.onCancel).toHaveBeenCalled()
    expect(input.submit).not.toHaveBeenCalled()
  })
})

describe('makeStatusList', () => {
  it('lists the subtasks of one status with key, summary and avatar, as native links', () => {
    const element = makeStatusList({
      title: '2 subtasks in To Do',
      keys: ['P-2', 'P-3'],
      parentKey: 'P-1',
      info: (key) => data.get(key),
    })

    expect(element.querySelector('.jiragami-popover-title')?.textContent).toBe('2 subtasks in To Do')
    expect([...element.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      '/browse/P-2',
      '/browse/P-3',
    ])
    expect(element.querySelectorAll('[data-jiragami-nav]')).toHaveLength(2)
    expect(element.querySelector('input')).toBeNull()
  })
})
