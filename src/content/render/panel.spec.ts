import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issues'
import { animateBar, makePanel, PanelInput } from 'content/render/panel'
import { closePopover } from 'content/render/popover'
import { parseTitleTagSettings } from 'shared/title-prefixes'

const info = (statusId: string, status: string, category: IssueInfo['category']): IssueInfo => ({
  parent: 'P-1',
  summary: `${status} task`,
  status,
  statusId,
  statusColor: null,
  category,
  issueType: null,
  assignee: null,
})

const data = new Map([
  ['P-2', info('1', 'To Do', 'todo')],
  ['P-3', info('1', 'To Do', 'todo')],
  ['P-4', info('3', 'In Progress', 'progress')],
  ['P-5', info('9', 'Done', 'done')],
])
const lookup = (key: string): IssueInfo | undefined => data.get(key)

const group = (patch: Partial<ParentGroup> = {}): ParentGroup => ({
  key: 'P-1',
  grouped: [{ key: 'P-2', depth: 1, samePlace: true }],
  total: 4,
  complete: true,
  counts: { todo: 2, progress: 1, done: 1 },
  elsewhere: 3,
  offBoard: 0,
  offBoardKeys: [],
  others: ['P-3', 'P-4', 'P-5'],
  ...patch,
})

const input = (patch: Partial<PanelInput> = {}): PanelInput => ({
  group: group(),
  info: lookup,
  titleTags: parseTitleTagSettings(undefined),
  ...patch,
})

const panel = (patch: Partial<ParentGroup> = {}): HTMLElement => makePanel(input({ group: group(patch) }))

const segments = (element: HTMLElement): [string, string, boolean][] =>
  [...element.querySelectorAll<HTMLElement>('.jiragami-seg')].map((seg) => [
    seg.dataset.jiragamiStatus ?? '',
    seg.style.width,
    seg.classList.contains('jiragami-seg-done'),
  ])

/** The panel sits in the page, as it does on a board: the popover is anchored to the row. */
function mounted(element: HTMLElement): HTMLElement {
  document.body.replaceChildren(element)

  return element
}

afterEach(() => {
  closePopover()
  document.body.replaceChildren()
})

describe('summary row', () => {
  it('does not show a tooltip when hovered or focused', () => {
    const element = panel()
    const row = element.querySelector<HTMLButtonElement>('.jiragami-bar')!

    document.body.append(element)
    row.dispatchEvent(new Event('pointerenter'))
    row.focus()
    expect(document.querySelector('[role="tooltip"]')).toBeNull()
  })

  it('is one row: the count, the track, one chevron at the end', () => {
    const row = panel().querySelector('.jiragami-bar') as HTMLElement

    expect([...row.children].map((child) => child.getAttribute('class'))).toEqual([
      'jiragami-label',
      'jiragami-track',
      'jiragami-bar-chevron',
    ])
    expect(row.querySelectorAll('svg')).toHaveLength(1)
  })

  it('shows the number of subtasks once', () => {
    expect(panel().querySelector('.jiragami-bar')?.textContent).toBe('4 subtasks')
  })

  it('has no inline subtask list: the card keeps only the summary', () => {
    const element = panel()

    expect(element.querySelector('.jiragami-rows')).toBeNull()
    expect(element.querySelector('.jiragami-body')).toBeNull()
    expect(element.querySelectorAll('button')).toHaveLength(1)
  })

  it('has one part per status, with the width of its count, done parts strong', () => {
    expect(segments(panel())).toEqual([
      ['1', '50%', false],
      ['3', '25%', false],
      ['9', '25%', true],
    ])
  })

  it('draws open statuses muted, so a bar with only open subtasks does not look complete', () => {
    const element = panel({ counts: { todo: 4, progress: 0, done: 0 }, others: ['P-3', 'P-2'], grouped: [] })

    expect(element.querySelectorAll('.jiragami-seg-done')).toHaveLength(0)
    expect(element.querySelector('.jiragami-seg')?.classList).toContain('jiragami-tone-neutral')
  })

  it('keeps the number of done subtasks in the name of the row', () => {
    const row = panel().querySelector('.jiragami-bar')

    expect(row?.getAttribute('aria-label')).toBe('4 subtasks, 1 done. Show all subtasks.')
  })

  it('is still a row when a status is not known', () => {
    expect(panel({ counts: null }).querySelector('.jiragami-bar')).not.toBeNull()
  })

  it('grows the parts from their old width when the counts change', () => {
    // Before the change, P-5 was still open.
    const before = makePanel(
      input({
        group: group({ counts: { todo: 3, progress: 1, done: 0 } }),
        info: (key) => (key === 'P-5' ? info('1', 'To Do', 'todo') : lookup(key)),
      })
    )
    const after = panel()
    const frames: FrameRequestCallback[] = []

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback))
    animateBar(before, after)

    const done = after.querySelector<HTMLElement>('[data-jiragami-status="9"]')

    expect(done?.style.width).toBe('0%')
    frames.forEach((frame) => frame(0))
    expect(done?.style.width).toBe('25%')
  })
})

describe('summary popover', () => {
  it('shows a flat list in board column order without a second progress track', () => {
    const element = mounted(
      makePanel(input({ columnOf: (key) => ({ index: key === 'P-2' ? 2 : key === 'P-3' ? 0 : 1, name: null }) }))
    )

    element.querySelector<HTMLButtonElement>('.jiragami-bar')!.click()

    const popover = document.querySelector<HTMLElement>('.jiragami-popover')!

    expect(popover.querySelectorAll('.jiragami-list-group, .jiragami-list-close')).toHaveLength(0)
    expect(
      [...popover.querySelectorAll<HTMLAnchorElement>('.jiragami-row')].map((row) => row.getAttribute('href'))
    ).toEqual(['/browse/P-3', '/browse/P-4', '/browse/P-5', '/browse/P-2'])
    expect(popover.querySelectorAll('.jiragami-seg')).toHaveLength(0)
    expect(popover.querySelectorAll('.jiragami-row-indicator')).toHaveLength(4)
  })

  it('focuses the dialog for mouse opening and the first row for keyboard opening', () => {
    const element = mounted(panel())
    const row = element.querySelector<HTMLButtonElement>('.jiragami-bar')!

    row.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(document.activeElement).toBe(document.querySelector('.jiragami-popover'))
    closePopover()
    row.click()
    expect(document.activeElement).toBe(document.querySelector('.jiragami-overview-row'))
  })

  it('does not duplicate a subtask that appears twice during a board update', () => {
    const element = mounted(panel({ others: ['P-2', 'P-3', 'P-4', 'P-5'] }))

    element.querySelector<HTMLButtonElement>('.jiragami-bar')!.click()
    expect(document.querySelectorAll('.jiragami-overview-row[href="/browse/P-2"]')).toHaveLength(1)

    const segments = [...element.querySelectorAll<HTMLElement>('.jiragami-seg')]

    expect(segments.reduce((sum, segment) => sum + Number.parseFloat(segment.style.width), 0)).toBe(100)
  })

  it('opens a popover with every subtask, completed ones included, when the row is clicked', () => {
    const element = mounted(panel())
    const row = element.querySelector<HTMLButtonElement>('.jiragami-bar') as HTMLButtonElement

    row.click()

    const popover = document.querySelector<HTMLElement>('.jiragami-popover')

    expect(popover?.parentElement).toBe(document.body)
    expect(row.getAttribute('aria-expanded')).toBe('true')
    expect(row.getAttribute('aria-controls')).toBe(popover?.id)
    expect(popover?.querySelectorAll('a[href]').length).toBe(4)
    expect(popover?.textContent).toContain('1 of 4 completed')
  })

  it('counts every done status in the popover header, not only the first one', () => {
    data.set('P-4', info('10', 'Closed', 'done'))
    try {
      mounted(panel({ counts: { todo: 2, progress: 0, done: 2 } }))
      ;(document.querySelector('.jiragami-bar') as HTMLButtonElement).click()

      expect(document.querySelector('.jiragami-popover')?.textContent).toContain('2 of 4 completed')
    } finally {
      data.set('P-4', info('3', 'In Progress', 'progress'))
    }
  })

  it('shows the status and the assignee of each subtask', () => {
    mounted(panel())
    ;(document.querySelector('.jiragami-bar') as HTMLButtonElement).click()

    expect(document.querySelectorAll('.jiragami-popover .jiragami-lozenge').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.jiragami-popover .jiragami-unassigned').length).toBe(4)
  })

  it('closes on a second click on the row', () => {
    const element = mounted(panel())
    const row = element.querySelector<HTMLButtonElement>('.jiragami-bar') as HTMLButtonElement

    row.click()
    row.click()

    expect(document.querySelector('.jiragami-popover')).toBeNull()
    expect(row.getAttribute('aria-expanded')).toBe('false')
    expect(row.hasAttribute('aria-controls')).toBe(false)
  })

  it('keeps the card out of it: the pointer and key events of the row do not reach the card', () => {
    const card = document.createElement('div')
    const seen: string[] = []

    for (const type of ['pointerdown', 'mousedown', 'keydown', 'click']) {
      card.addEventListener(type, () => seen.push(type))
    }
    card.append(panel())
    mounted(card)

    const row = card.querySelector<HTMLButtonElement>('.jiragami-bar') as HTMLButtonElement

    row.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    row.dispatchEvent(new Event('mousedown', { bubbles: true }))
    row.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
    row.click()

    expect(seen).toEqual([])
  })
})

describe('gather button', () => {
  const withChildren = (patch: Partial<PanelInput> = {}): PanelInput =>
    input({
      group: group({
        grouped: [
          { key: 'P-2', depth: 1, samePlace: true },
          { key: 'P-3', depth: 1, samePlace: true },
        ],
        others: ['P-4'],
      }),
      columnOf: () => ({ index: 0, name: 'Dev' }),
      parentColumn: 0,
      ...patch,
    })

  it('is shown while a subtask stands away, and gathers the grouped subtasks of the parent column on click', () => {
    const onGather = vi.fn()
    const button = makePanel(
      withChildren({ onGather, stacked: (key) => key === 'P-2' })
    ).querySelector<HTMLButtonElement>('.jiragami-gather')

    expect(button?.textContent).toBe('Gather subtasks')
    button?.click()
    expect(onGather).toHaveBeenCalledWith(['P-2', 'P-3'])
  })

  it('is hidden when every subtask already stands under the parent, and without a gather handler', () => {
    const onGather = vi.fn()

    expect(makePanel(withChildren({ onGather, stacked: () => true })).querySelector('.jiragami-gather')).toBeNull()
    expect(makePanel(withChildren({ stacked: () => false })).querySelector('.jiragami-gather')).toBeNull()
  })
})

describe('released subtasks', () => {
  const released = { name: 'W49 - 03/12/2026', released: true }
  const withRelease = (key: string): IssueInfo | undefined =>
    key === 'P-3' ? { ...info('9', 'Done', 'done'), release: released } : lookup(key)

  it('marks an off-board subtask with a released version, and only that row', () => {
    const element = makePanel(
      input({
        info: withRelease,
        group: group({
          grouped: [{ key: 'P-2', depth: 1, samePlace: true }],
          others: ['P-3'],
          offBoard: 1,
          offBoardKeys: ['P-3'],
        }),
      })
    )

    document.body.append(element)
    ;(element.querySelector('.jiragami-bar') as HTMLElement).click()

    const rows = [...document.querySelectorAll<HTMLElement>('.jiragami-overview-row')]
    const off = rows.find((row) => row.textContent.includes('P-3'))
    const on = rows.find((row) => row.textContent.includes('P-2'))

    expect(off?.classList).toContain('jiragami-released')
    expect(off?.querySelector('.jiragami-release-note')?.textContent).toBe('Released in W49 - 03/12/2026')
    expect(on?.classList).not.toContain('jiragami-released')
    expect(on?.querySelector('.jiragami-release-note')).toBeNull()
    closePopover()
  })
})
