import { fireEvent, within } from '@testing-library/preact'
import { createBoardOrder } from 'content/board-order'
import { fold, FoldContext, unfold } from 'content/fold'
import { IssueInfo } from 'content/issue-info'
import { ChildList } from 'content/issues'
import { closePopover } from 'content/render/popover'
import { StatusActions } from 'content/status-actions'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_SETTINGS, Settings } from 'shared/settings'
import { DEFAULT_TITLE_TAGS } from 'shared/title-prefixes'

type Place = [key: string, column: number, lane?: number]

const card = (key: string): string =>
  `<div role="listitem" id="host-${key}"><div id="${key}">` +
  `<a data-board-card-link href="/jira/browse/${key}" aria-label="${key} ${key} title."></a>` +
  `<div><span>${key} title</span></div></div></div>`

/** A board with real layout attributes: one cell per column and swimlane, cards in Jira order. */
function board(places: Place[]): void {
  const lanes = new Map<number, Map<number, string[]>>()

  for (const [key, column, lane = 0] of places) {
    const columns = lanes.get(lane) ?? new Map<number, string[]>()

    columns.set(column, [...(columns.get(column) ?? []), key])
    lanes.set(lane, columns)
  }
  document.body.innerHTML = [...lanes]
    .map(
      ([lane, columns]) =>
        `<div data-board-row="${lane}">${[...columns]
          .map(([column, keys]) => `<div data-board-column-index="${column}">${keys.map(card).join('')}</div>`)
          .join('')}</div>`
    )
    .join('')
}

const info = (parent: string | null, status = 'To Do', category: IssueInfo['category'] = 'todo'): IssueInfo => ({
  parent,
  summary: 'title',
  status,
  statusId: status,
  statusColor: null,
  category,
  issueType: null,
  assignee: null,
})

let issues: Map<string, IssueInfo>
let children: Map<string, ChildList>
let settings: Settings

function context(patch: Partial<Settings> = {}): FoldContext {
  settings = { ...DEFAULT_SETTINGS, ...patch }

  return {
    settings,
    info: (key) => issues.get(key),
    children: (parent) => children.get(parent),
  }
}

const el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement
const panel = (key: string): HTMLElement | null => el(key).querySelector('.panel')
/** The links of the popover that the summary of a parent opens: every subtask, as the user sees it. */
const listed = (key: string): string[] => {
  within(el(key))
    .queryByRole('button', { name: /\. View subtasks\./ })
    ?.click()

  const links = [...document.querySelectorAll('.popover a')].map((link) => link.getAttribute('href') ?? '')

  closePopover()

  return links.sort()
}

beforeEach(() => {
  unfold()
  issues = new Map([
    ['AB-1', info(null)],
    ['AB-2', info('AB-1')],
    ['AB-3', info('AB-1', 'Done', 'done')],
    ['AB-4', info('AB-1')],
  ])
  children = new Map([['AB-1', { keys: ['AB-2', 'AB-3', 'AB-4'], complete: true }]])
})

describe('fold within the column', () => {
  it('shows Jira parent fields unless the subtask is directly below its visible parent', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
      ['AB-4', 1],
      ['AB-5', 1],
    ])
    for (const key of ['AB-2', 'AB-3', 'AB-4', 'AB-5']) {
      issues.set(key, {
        ...info(key === 'AB-5' ? 'AB-99' : 'AB-1'),
        issueType: { name: 'Subtask', iconUrl: null, subtask: true },
      })
      el(key).insertAdjacentHTML(
        'beforeend',
        '<div role="group" aria-label="Work Type">Improvement</div>' +
          '<div role="group" aria-label="Übergeordnet"><button>AB-1 Epic</button></div>'
      )
    }

    const ctx = context()
    const hidden = (key: string): boolean | undefined =>
      el(key).querySelector('[aria-label=Übergeordnet]')?.hasAttribute('data-jiragami-parent-hidden')

    fold(ctx)
    expect(hidden('AB-2')).toBe(true)
    expect(hidden('AB-3')).toBe(true)
    expect(hidden('AB-4')).toBe(false)
    expect(hidden('AB-5')).toBe(false)
    expect(document.querySelector('.parent-toggle')).toBeNull()
    el('host-AB-1').after(el('host-AB-3'))
    fold(ctx)
    expect(hidden('AB-3')).toBe(true)
    expect(hidden('AB-2')).toBe(true)
    unfold()
    expect(hidden('AB-3')).toBe(false)
  })

  it('keeps the parent field hidden when Jira copies that field without the card wrapper', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    issues.set('AB-2', { ...info('AB-1'), issueType: { name: 'Subtask', iconUrl: null, subtask: true } })
    el('AB-2').insertAdjacentHTML('beforeend', '<div role="group" aria-label="Übergeordnet">AB-1 Epic</div>')
    fold(context())

    const parent = el('AB-2').querySelector<HTMLElement>('[role="group"][aria-label="Übergeordnet"]')!
    const copy = parent.cloneNode(true) as HTMLElement

    document.body.append(copy)
    expect(copy.hasAttribute('data-jiragami-parent-hidden')).toBe(true)
    expect(copy.matches('[role="group"][aria-label="Übergeordnet"][data-jiragami-parent-hidden]')).toBe(true)
    copy.remove()
  })

  it('keeps the parent field of a non-subtask visible and hides it on a subtask in the block', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
    ])
    issues.set('AB-2', { ...info('AB-1'), issueType: { name: 'Story', iconUrl: null, subtask: false } })
    issues.set('AB-3', { ...info('AB-1'), issueType: { name: 'Subtask', iconUrl: null, subtask: true } })
    el('AB-2').insertAdjacentHTML('beforeend', '<div role="group" aria-label="Übergeordnet">AB-1 Epic</div>')
    el('AB-3').insertAdjacentHTML('beforeend', '<div role="group" aria-label="Übergeordnet">AB-1 Epic</div>')
    fold(context())
    expect(el('AB-2').querySelector('[aria-label=Übergeordnet]')?.hasAttribute('data-jiragami-parent-hidden')).toBe(
      false
    )
    expect(el('AB-3').querySelector('[aria-label=Übergeordnet]')?.hasAttribute('data-jiragami-parent-hidden')).toBe(
      true
    )
  })

  it('indents the block of subtasks right under their parent in one column, and restores it when disabled', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
      ['AB-4', 1],
    ])
    issues.set('AB-2', info('AB-1'))
    issues.set('AB-3', info('AB-1'))
    issues.set('AB-4', info('AB-1'))
    fold(context())
    expect(el('AB-2').hasAttribute('data-jiragami-indented')).toBe(true)
    expect(el('AB-3').hasAttribute('data-jiragami-indented')).toBe(true)
    expect(el('AB-4').hasAttribute('data-jiragami-indented')).toBe(false)

    unfold()
    expect(el('AB-2').hasAttribute('data-jiragami-indented')).toBe(false)
    expect(el('AB-3').hasAttribute('data-jiragami-indented')).toBe(false)
  })

  it('stops the indent at the first card that is not a subtask of the parent', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
    ])
    issues.set('AB-2', info('AB-1'))
    issues.set('AB-3', info('AB-9'))
    fold(context())
    expect(el('AB-2').hasAttribute('data-jiragami-indented')).toBe(true)
    expect(el('AB-3').hasAttribute('data-jiragami-indented')).toBe(false)
  })

  it('groups a subtask from the same column and swimlane, in Jira order', () => {
    board([
      ['AB-1', 0],
      ['AB-4', 0],
      ['AB-2', 0],
      ['AB-3', 2],
    ])
    fold(context())
    expect(listed('AB-1')).toEqual(['/browse/AB-2', '/browse/AB-3', '/browse/AB-4'])
  })

  it('keeps a subtask from another column in place, with no marker and its Parent field shown', () => {
    board([
      ['AB-1', 0],
      ['AB-3', 2],
    ])
    fold(context())
    expect(el('AB-3').querySelector('.marker')).toBeNull()
  })

  it('uses the column on the board, not the status: two statuses in one column are grouped', () => {
    issues.set('AB-4', info('AB-1', 'In Review', 'progress'))
    board([
      ['AB-1', 1],
      ['AB-2', 1],
      ['AB-4', 1],
    ])
    fold(context())

    // Grouped subtasks stay where Jira draws them, with no "Subtask of" marker.
    expect(el('AB-2').querySelector('.marker')).toBeNull()
    expect(el('AB-4').querySelector('.marker')).toBeNull()
  })

  it('does not group across swimlanes', () => {
    board([
      ['AB-1', 0, 0],
      ['AB-2', 0, 1],
    ])
    fold(context())
    expect(el('AB-2').querySelector('.marker')).toBeNull()
  })

  it('shows a summary without a button when no subtask is in the same column', () => {
    board([
      ['AB-1', 0],
      ['AB-3', 2],
    ])
    fold(context())

    expect(panel('AB-1')?.querySelector('.label')?.textContent).toBe('3 subtasks')
    expect(panel('AB-1')?.querySelector('button.bar')).not.toBeNull()
  })

  it('shows a subtask whose parent is not on the board, without a second copy', () => {
    board([['AB-2', 0]])
    fold(context())
    expect(document.querySelectorAll('[href="/browse/AB-2"], [href="/jira/browse/AB-2"]')).toHaveLength(1)
  })

  it('shows no section for a ticket without subtasks', () => {
    children.set('AB-1', { keys: [], complete: true })
    issues = new Map([['AB-1', info(null)]])
    board([['AB-1', 0]])
    fold(context())

    expect(panel('AB-1')).toBeNull()
  })

  it('marks the counter when the list of subtasks is not complete', () => {
    children.set('AB-1', { keys: ['AB-2', 'AB-3', 'AB-4'], complete: false })
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    fold(context())

    expect(panel('AB-1')?.querySelector('.label')?.textContent).toContain('+')
  })
})

describe('reconcile and undo', () => {
  it('updates visible progress colors when Jira supplies the board configuration', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    children.set('AB-1', { keys: ['AB-2'], complete: true })

    const ctx = context()
    const issue = { ...info('AB-1', 'Review', 'progress'), statusId: '42' }

    issues.set('AB-2', issue)
    fold(ctx)
    expect(panel('AB-1')?.querySelector('.tone-information')).toBeTruthy()
    fold({ ...ctx, statusColumns: new Map([['42', { index: 2, name: 'Review' }]]) })
    expect(panel('AB-1')?.querySelector('.seg.tone-discovery')).toBeTruthy()
  })

  it('refreshes an open overview when a subtask status changes', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    children.set('AB-1', { keys: ['AB-2'], complete: true })

    const ctx = context()

    fold(ctx)
    within(panel('AB-1')!)
      .getByRole('button', { name: /\. View subtasks\./ })
      .click()

    const popover = document.querySelector('.popover')

    issues.set('AB-2', info('AB-1', 'Done', 'done'))
    fold(ctx)
    expect(document.querySelector('.popover')).toBe(popover)
    expect(popover?.textContent).toContain('1 of 1 completed')
    expect(popover?.textContent).toContain('Done')
    expect(panel('AB-1')?.querySelector('.label')?.textContent).toBe('1 subtask')
  })

  it('moves a subtask out of the group when it goes to another column', () => {
    const ctx = context()

    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    fold(ctx)
    board([
      ['AB-1', 0],
      ['AB-2', 1],
    ])

    const result = fold(ctx)

    expect(result.moved).toEqual(['AB-2'])
    expect(el('AB-2').querySelector('.marker')).toBeNull()
  })

  it('formats a title with tags and restores it while the user edits it', () => {
    issues.set('AB-1', { ...info(null), summary: '[CLI][BE] Fix it' })
    board([['AB-1', 0]])
    el('AB-1').querySelector('span')!.textContent = '[CLI][BE] Fix it'
    fold(context({ titleTags: { ...DEFAULT_TITLE_TAGS, enabled: true } }))

    expect(el('AB-1').querySelector('.tags')).not.toBeNull()
    fold(context({ titleTags: { ...DEFAULT_TITLE_TAGS, enabled: true } }))
    expect(el('AB-1').querySelector('.tags')).not.toBeNull()
    el('AB-1').append(document.createElement('textarea'))
    fold(context({ titleTags: { ...DEFAULT_TITLE_TAGS, enabled: true } }))
    expect(el('AB-1').querySelector('span')?.textContent).toBe('[CLI][BE] Fix it')
  })

  it('restores the page on unfold and builds it again on the next fold', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 1],
    ])

    const before = document.body.innerHTML

    fold(context())
    unfold()
    expect(document.body.innerHTML).toBe(before)
    expect(document.getElementById('jiragami-style')).toBeNull()
    fold(context())
  })

  it('folds a real page sample from the Parent field alone, before Jira has answered', () => {
    document.body.innerHTML = readFileSync(
      join(import.meta.dirname, '__fixtures__/board-wrapper-build-100300.html'),
      'utf8'
    )
    issues = new Map()
    children = new Map()

    const result = fold(context())

    expect(result.adapterId).toBe('board-2026-12')
    expect(result.keys).toHaveLength(9)
    // DEMO-4023 and DEMO-4006 are in the Done column with their subtasks: the Parent field is enough.
    expect(result.parents.toSorted()).toEqual(['DEMO-4006', 'DEMO-4023'])

    const link = document.querySelector<HTMLElement>('a[data-board-card-link][aria-label^="DEMO-4006 "]')!
    const content = link.parentElement!.lastElementChild!
    const footer = content.lastElementChild

    expect(footer?.classList.contains('panel')).toBe(true)
    expect(footer?.querySelector('button.bar')).not.toBeNull()
    fold(context())
    expect(content.lastElementChild).toBe(footer)
    expect(content.querySelectorAll('.panel')).toHaveLength(1)
    // Nothing is hidden on the board: the subtasks stay where Jira draws them, so they can be dragged.
    expect(document.querySelectorAll('[data-jiragami-hidden]')).toHaveLength(0)
  })
})

describe('other columns', () => {
  it('detects a changed column after Jira temporarily removes the card', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])

    const ctx = context()

    fold(ctx)

    const host = el('host-AB-2')

    host.remove()
    fold(ctx)

    const column = document.createElement('div')

    column.dataset.boardColumnIndex = '1'
    document.querySelector('[data-board-row]')!.append(column)
    column.append(host)
    expect(fold(ctx).moved).toEqual(['AB-2'])
  })

  it('shows no row when all subtasks are in the column of the parent', () => {
    children.set('AB-1', { keys: ['AB-2'], complete: true })
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    fold(context())

    expect(el('AB-1').querySelector('.others')).toBeNull()
  })

  it('keeps its elements when Jira draws the page again with the same data', () => {
    const ctx = context()

    board([
      ['AB-1', 0],
      ['AB-3', 1],
    ])
    fold(ctx)

    const row = el('AB-1').querySelector('.others')

    fold(ctx)
    expect(el('AB-1').querySelector('.others')).toBe(row)
  })

  it('groups a moved subtask under its parent at once, while Jira still draws it in the old column', () => {
    issues.set('AB-3', info('AB-1', 'To Do', 'todo'))
    board([
      ['AB-1', 0],
      ['AB-3', 1],
    ])

    const ctx = {
      ...context(),
      placeOf: (key: string, drawn: { column: string | null; lane: number | null }) =>
        key === 'AB-3' ? { column: '0', lane: 0 } : drawn,
    }

    fold(ctx)
    expect(listed('AB-1')).toEqual(['/browse/AB-2', '/browse/AB-3', '/browse/AB-4'])
  })

  it('goes away on unfold', () => {
    board([
      ['AB-1', 0],
      ['AB-3', 1],
    ])
    fold(context())
    unfold()

    expect(document.querySelector('.others')).toBeNull()
  })
})

describe('gathered cards', () => {
  it('are indented under the parent where the page shows them, and unfold puts them back', () => {
    issues = new Map([
      ['AB-1', info(null)],
      ['AB-2', info(null)],
      ['AB-3', info('AB-1')],
    ])
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
    ])

    const order = createBoardOrder()

    order.gathered('AB-1', ['AB-3'])
    fold({ ...context(), order })

    expect(el('AB-3').dataset.jiragamiIndented).toBe('')
    expect(within(el('AB-1')).queryByRole('button', { name: /^Gather/ })).toBeNull()

    unfold()

    expect(el('host-AB-3').style.order).toBe('')
    expect(el('AB-3').dataset.jiragamiIndented).toBeUndefined()
  })
})

describe('hidden subtasks', () => {
  const actions = (hidden: boolean): StatusActions => ({
    onMove: vi.fn(),
    onGather: vi.fn(),
    gathering: () => false,
    gatherError: () => undefined,
    hidden: () => hidden,
    resetHidden: vi.fn(),
    gather: vi.fn(),
    onToggleHidden: vi.fn(),
  })

  beforeEach(() => {
    issues = new Map([
      ['AB-1', info(null)],
      ['AB-2', info('AB-1')],
      ['AB-3', info(null)],
    ])
  })

  it('marks only the cards under the parent, keeps their place, and shows them again', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
    ])

    fold({ ...context(), actions: actions(true) })

    expect(el('host-AB-2').dataset.jiragamiHidden).toBe('')
    expect(el('host-AB-3').dataset.jiragamiHidden).toBeUndefined()
    expect(el('host-AB-2').previousElementSibling).toBe(el('host-AB-1'))
    expect(within(el('AB-1')).getByRole('button', { name: 'Show subtasks' })).toBeDefined()

    fold({ ...context(), actions: actions(false) })
    expect(el('host-AB-2').dataset.jiragamiHidden).toBeUndefined()
  })

  it('reports the parents with a loose subtask in their column', () => {
    issues.set('AB-4', info('AB-1'))
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
      ['AB-4', 0],
    ])
    expect(fold(context()).groups).toEqual([{ parent: 'AB-1', column: '0', keys: ['AB-2', 'AB-4'], loose: ['AB-4'] }])

    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 0],
      ['AB-4', 1],
    ])
    expect(fold(context()).groups).toEqual([{ parent: 'AB-1', column: '0', keys: ['AB-2'], loose: [] }])
  })

  it('hides nothing while a subtask stands away, and unfold removes the mark', () => {
    board([
      ['AB-1', 0],
      ['AB-3', 0],
      ['AB-2', 0],
    ])
    fold({ ...context(), actions: actions(true) })
    expect(el('host-AB-2').dataset.jiragamiHidden).toBeUndefined()
    expect(within(el('AB-1')).getByRole('button', { name: /^Gather/ })).toBeDefined()

    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    fold({ ...context(), actions: actions(true) })
    unfold()
    expect(el('host-AB-2').dataset.jiragamiHidden).toBeUndefined()
  })
})

describe('toggle button after a click', () => {
  it('holds its new icon under the pointer until the pointer leaves', () => {
    issues = new Map([
      ['AB-1', info(null)],
      ['AB-2', info('AB-1')],
    ])
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])

    let hidden = false
    const ctx = {
      ...context(),
      actions: {
        onMove: vi.fn(),
        onGather: vi.fn(),
        gathering: () => false,
        gatherError: () => undefined,
        hidden: () => hidden,
        resetHidden: vi.fn(),
        gather: vi.fn(),
        onToggleHidden: vi.fn(),
      },
    }

    fold(ctx)
    within(el('AB-1')).getByRole('button', { name: 'Hide subtasks' }).focus()
    hidden = true
    fold(ctx)

    const button = within(el('AB-1')).getByRole('button', { name: 'Show subtasks' })

    expect(button.dataset.jiragamiHeld).toBe('')
    fireEvent.pointerLeave(button)
    expect(button.dataset.jiragamiHeld).toBeUndefined()
  })
})

describe('row state after a gather', () => {
  const actions = (state: Partial<StatusActions>): StatusActions => ({
    onMove: vi.fn(),
    onGather: vi.fn(),
    gathering: () => false,
    gatherError: () => undefined,
    hidden: () => false,
    resetHidden: vi.fn(),
    gather: vi.fn(),
    onToggleHidden: vi.fn(),
    ...state,
  })
  const loose = (): void =>
    board([
      ['AB-1', 0],
      ['AB-9', 0],
      ['AB-2', 0],
    ])

  beforeEach(() => {
    issues = new Map([
      ['AB-1', info(null)],
      ['AB-2', info('AB-1')],
      ['AB-9', info(null)],
    ])
  })

  it('drops the gather error once every subtask stands under the parent', () => {
    const failed = { ...context(), actions: actions({ gatherError: () => 'Jira did not move AB-2' }) }

    loose()
    fold(failed)
    expect(within(el('AB-1')).getByRole('alert').textContent).toBe('Jira did not move AB-2')
    el('host-AB-1').after(el('host-AB-2'))
    fold(failed)
    expect(within(el('AB-1')).queryByRole('alert')).toBeNull()
  })

  it('keeps the keyboard focus from the gather button to the button that takes its place', () => {
    loose()
    fold({ ...context(), actions: actions({}) })
    within(el('AB-1')).getByRole('button', { name: 'Gather subtasks' }).focus()

    fold({ ...context(), actions: actions({ gathering: () => true }) })
    expect(document.activeElement).toBe(within(el('AB-1')).getByRole('button', { name: /^Gathering/ }))

    el('host-AB-1').after(el('host-AB-2'))
    fold({ ...context(), actions: actions({}) })
    expect(document.activeElement).toBe(within(el('AB-1')).getByRole('button', { name: 'Hide subtasks' }))
  })
})
