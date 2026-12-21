import { fold, FoldContext, unfold } from 'content/fold'
import { ChildList, IssueInfo } from 'content/issues'
import { closePopover } from 'content/render/popover'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_SETTINGS, Settings } from 'shared/settings'

type Place = [key: string, column: number, lane?: number]

const card = (key: string): string =>
  `<div role="listitem" id="host-${key}"><div data-testid="board.content.cell.card" id="${key}">` +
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
    view: 'jira/board/1',
    settings,
    info: (key) => issues.get(key),
    children: (parent) => children.get(parent),
  }
}

const el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement
const panel = (key: string): HTMLElement | null => el(key).querySelector('.jiragami-panel')
/** The links of the popover that the summary of a parent opens: every subtask, as the user sees it. */
const listed = (key: string): string[] => {
  panel(key)?.querySelector<HTMLButtonElement>('button.jiragami-bar')?.click()

  const links = [...document.querySelectorAll('.jiragami-popover a')].map((link) => link.getAttribute('href') ?? '')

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

  it('keeps a subtask from another column in place, with a link to its parent', () => {
    board([
      ['AB-1', 0],
      ['AB-3', 2],
    ])
    fold(context())
    expect(el('AB-3').querySelector('.jiragami-marker a')?.getAttribute('href')).toBe('/browse/AB-1')
  })

  it('uses the column on the board, not the status: two statuses in one column are grouped', () => {
    issues.set('AB-4', info('AB-1', 'In Review', 'progress'))
    board([
      ['AB-1', 1],
      ['AB-2', 1],
      ['AB-4', 1],
    ])
    fold(context())

    // Grouped subtasks stay where Jira draws them and get no "Subtask of" marker: only the ones outside the group do.
    expect(el('AB-2').querySelector('.jiragami-marker')).toBeNull()
    expect(el('AB-4').querySelector('.jiragami-marker')).toBeNull()
  })

  it('does not group across swimlanes', () => {
    board([
      ['AB-1', 0, 0],
      ['AB-2', 0, 1],
    ])
    fold(context())
    expect(el('AB-2').querySelector('.jiragami-marker')).not.toBeNull()
  })

  it('shows a summary without a button when no subtask is in the same column', () => {
    board([
      ['AB-1', 0],
      ['AB-3', 2],
    ])
    fold(context())

    expect(panel('AB-1')?.querySelector('.jiragami-counter')?.textContent).toBe('1/3')
    expect(panel('AB-1')?.querySelector('button.jiragami-bar')).not.toBeNull()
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

    expect(panel('AB-1')?.querySelector('.jiragami-counter')?.textContent).toContain('+')
  })
})

describe('fold under the parent', () => {
  it('groups subtasks from all columns and shows the status of each', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 0],
      ['AB-3', 2],
    ])
    fold(context({ grouping: 'parent' }))
    expect(el('AB-1').querySelector('.jiragami-rows')).toBeNull()
    expect(listed('AB-1')).toEqual(['/browse/AB-2', '/browse/AB-3', '/browse/AB-4'])
    expect(el('AB-3').querySelector('.jiragami-marker')).toBeNull()
  })

  it('lists every subtask, also the ones that the board filter hides, once each', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 1],
    ])
    fold(context({ grouping: 'parent' }))

    expect(listed('AB-1')).toEqual(['/browse/AB-2', '/browse/AB-3', '/browse/AB-4'])
  })
})

describe('reconcile and undo', () => {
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
    expect(el('AB-2').querySelector('.jiragami-marker')).not.toBeNull()
  })

  it('formats a title with tags and restores it while the user edits it', () => {
    issues.set('AB-1', { ...info(null), summary: '[CLI:BE] Fix it' })
    board([['AB-1', 0]])
    el('AB-1').querySelector('span')!.textContent = '[CLI:BE] Fix it'
    fold(context())

    expect(el('AB-1').querySelector('.jiragami-tags')).not.toBeNull()
    fold(context())
    expect(el('AB-1').querySelector('.jiragami-tags')).not.toBeNull()
    el('AB-1').append(document.createElement('textarea'))
    fold(context())
    expect(el('AB-1').querySelector('span')?.textContent).toBe('[CLI:BE] Fix it')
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

    expect(result.adapterId).toBe('board-roles')
    expect(result.hasColumns).toBe(true)
    expect(result.keys).toHaveLength(9)
    // DEMO-4023 and DEMO-4006 are in the Done column with their subtasks: the Parent field is enough.
    expect(result.parents.toSorted()).toEqual(['DEMO-4006', 'DEMO-4023'])
    // Nothing is hidden on the board: the subtasks stay where Jira draws them, so they can be dragged.
    expect(document.querySelectorAll('[data-jiragami-hidden]')).toHaveLength(0)
  })
})

describe('other columns', () => {
  it('shows no row when all subtasks are in the column of the parent', () => {
    children.set('AB-1', { keys: ['AB-2'], complete: true })
    board([
      ['AB-1', 0],
      ['AB-2', 0],
    ])
    fold(context())

    expect(el('AB-1').querySelector('.jiragami-others')).toBeNull()
  })

  it('shows no row under parent: there all subtasks are in the list', () => {
    board([
      ['AB-1', 0],
      ['AB-2', 1],
    ])
    fold(context({ grouping: 'parent' }))

    expect(el('AB-1').querySelector('.jiragami-others')).toBeNull()
  })

  it('keeps its elements when Jira draws the page again with the same data', () => {
    const ctx = context()

    board([
      ['AB-1', 0],
      ['AB-3', 1],
    ])
    fold(ctx)

    const row = el('AB-1').querySelector('.jiragami-others')

    fold(ctx)
    expect(el('AB-1').querySelector('.jiragami-others')).toBe(row)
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

    expect(document.querySelector('.jiragami-others')).toBeNull()
  })
})
