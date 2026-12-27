import { fireEvent, screen, within } from '@testing-library/preact'
import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issue-info'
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
  [...element.querySelectorAll<HTMLElement>('.seg')].map((seg) => [
    seg.dataset.jiragamiStatus ?? '',
    seg.style.width,
    seg.classList.contains('seg-done'),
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
  it('is one button with a closed state, and no native tooltip that would compete with the breakdown', () => {
    const button = within(panel()).getByRole('button', { name: /\. View subtasks\./ })

    expect(button.title).toBe('')
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it('describes itself with a tooltip: each status, its count and its color', () => {
    const element = mounted(panel())
    const row = within(element).getByRole('button', { name: /\. View subtasks\./ })
    const tip = within(element).getByRole('tooltip', { hidden: true })

    expect(row.getAttribute('aria-describedby')).toBe(tip.id)
    expect([...tip.children].map((line) => line.textContent)).toEqual(['To Do: 2', 'In Progress: 1', 'Done: 1'])
    expect([...tip.querySelectorAll('.dot')].map((dot) => dot.classList.contains('seg-done'))).toEqual([
      false,
      false,
      true,
    ])
    expect(tip.parentElement).toBe(row.parentElement)
  })

  it('hides the tooltip on Escape until the focus or the pointer leaves', () => {
    const element = mounted(panel())
    const row = within(element).getByRole('button', { name: /\. View subtasks\./ })

    fireEvent.keyDown(row, { key: 'Escape' })
    expect(row.hasAttribute('data-jiragami-dismissed')).toBe(true)
    fireEvent.blur(row)
    expect(row.hasAttribute('data-jiragami-dismissed')).toBe(false)
  })

  it('is one row: the count and the track, with no chevron', () => {
    const row = panel().querySelector('.bar') as HTMLElement

    expect([...row.children].map((child) => child.getAttribute('class'))).toEqual(['label', 'track'])
    expect(row.querySelectorAll('svg')).toHaveLength(0)
  })

  it('shows the number of subtasks once', () => {
    expect(panel().querySelector('.bar')?.textContent).toBe('4 subtasks')
  })

  it('has no inline subtask list: the card keeps only the summary', () => {
    const element = panel()

    expect(element.querySelector('.rows')).toBeNull()
    expect(element.querySelector('.body')).toBeNull()
    expect(element.querySelectorAll('button')).toHaveLength(2)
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

    expect(element.querySelectorAll('.seg-done')).toHaveLength(0)
    expect(element.querySelector('.seg')?.classList).toContain('tone-neutral')
  })

  it('keeps the number of done subtasks in the name of the row', () => {
    const row = panel().querySelector('.bar')

    expect(row?.getAttribute('aria-label')).toBe('4 subtasks, 1 done. View subtasks.')
  })

  it('is still a row when a status is not known', () => {
    expect(panel({ counts: null }).querySelector('.bar')).not.toBeNull()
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

    within(element)
      .getByRole('button', { name: /\. View subtasks\./ })
      .click()

    const popover = document.querySelector<HTMLElement>('.popover')!

    expect(popover.querySelectorAll('.list-group, .list-close')).toHaveLength(0)
    expect([...popover.querySelectorAll<HTMLAnchorElement>('.row')].map((row) => row.getAttribute('href'))).toEqual([
      '/browse/P-3',
      '/browse/P-4',
      '/browse/P-5',
      '/browse/P-2',
    ])
    expect(popover.querySelectorAll('.seg')).toHaveLength(0)
    expect(popover.querySelectorAll('.row-indicator')).toHaveLength(4)
  })

  it('focuses the dialog for mouse opening and the first row for keyboard opening', () => {
    const element = mounted(panel())
    const row = within(element).getByRole<HTMLButtonElement>('button', { name: /\. View subtasks\./ })

    row.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(document.activeElement).toBe(document.querySelector('.popover'))
    closePopover()
    row.click()
    expect(document.activeElement).toBe(document.querySelector('.overview-row'))
  })

  it('does not duplicate a subtask that appears twice during a board update', () => {
    const element = mounted(panel({ others: ['P-2', 'P-3', 'P-4', 'P-5'] }))

    within(element)
      .getByRole('button', { name: /\. View subtasks\./ })
      .click()
    expect(document.querySelectorAll('.overview-row[href="/browse/P-2"]')).toHaveLength(1)

    const segments = [...element.querySelectorAll<HTMLElement>('.seg')]

    expect(segments.reduce((sum, segment) => sum + Number.parseFloat(segment.style.width), 0)).toBe(100)
  })

  it('opens a popover with every subtask, completed ones included, when the row is clicked', () => {
    const element = mounted(panel())
    const row = within(element).getByRole<HTMLButtonElement>('button', { name: /\. View subtasks\./ })

    row.click()

    const popover = document.querySelector<HTMLElement>('.popover')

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
      within(document.body)
        .getByRole('button', { name: /\. View subtasks\./ })
        .click()

      expect(document.querySelector('.popover')?.textContent).toContain('2 of 4 completed')
    } finally {
      data.set('P-4', info('3', 'In Progress', 'progress'))
    }
  })

  it('shows the status and the assignee of each subtask', () => {
    mounted(panel())
    within(document.body)
      .getByRole('button', { name: /\. View subtasks\./ })
      .click()

    expect(document.querySelectorAll('.popover .lozenge').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.popover .unassigned').length).toBe(4)
  })

  it('closes on a second click on the row', () => {
    const element = mounted(panel())
    const row = within(element).getByRole<HTMLButtonElement>('button', { name: /\. View subtasks\./ })

    row.click()
    row.click()

    expect(document.querySelector('.popover')).toBeNull()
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

    const row = within(card).getByRole<HTMLButtonElement>('button', { name: /\. View subtasks\./ })

    row.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    row.dispatchEvent(new Event('mousedown', { bubbles: true }))
    row.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
    row.click()

    expect(seen).toEqual([])
  })
})

describe('list icon button', () => {
  const triggers = (element: HTMLElement) => ({
    bar: within(element).getByRole<HTMLButtonElement>('button', { name: /\. View subtasks\./ }),
    icon: within(element).getByRole<HTMLButtonElement>('button', { name: 'View subtasks' }),
  })

  afterEach(() => closePopover())

  it('stands right after the bar, with a tooltip and the popup state', () => {
    const element = panel()
    const { bar, icon } = triggers(element)

    expect(bar.nextElementSibling).toBe(icon)
    expect(icon.title).toBe('View subtasks')
    expect(icon.getAttribute('aria-haspopup')).toBe('dialog')
    expect(icon.getAttribute('aria-expanded')).toBe('false')
  })

  it.each(['bar', 'icon'] as const)('opens one popup from the %s, and both controls say so', (name) => {
    const element = panel()
    const { bar, icon } = triggers(element)

    document.body.append(element)
    triggers(element)[name].click()

    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect([bar, icon].map((button) => button.getAttribute('aria-expanded'))).toStrictEqual(['true', 'true'])

    // The other control closes it, as a second click on the same one does.
    const other = name === 'bar' ? icon : bar

    other.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    other.click()

    expect(screen.queryByRole('dialog')).toBeNull()
    expect([bar, icon].map((button) => button.getAttribute('aria-expanded'))).toStrictEqual(['false', 'false'])
    element.remove()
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
    const element = makePanel(withChildren({ onGather, stacked: (key) => key === 'P-2' }))
    const button = within(element).getByRole('button', { name: /^Gather/ })

    expect([button.title, button.getAttribute('aria-label')]).toStrictEqual(['Gather subtasks', 'Gather subtasks'])
    button.click()
    expect(onGather).toHaveBeenCalledWith(['P-2', 'P-3'])
  })

  it('is hidden when every subtask already stands under the parent, and without a gather handler', () => {
    const onGather = vi.fn()

    expect(
      within(makePanel(withChildren({ onGather, stacked: () => true }))).queryByRole('button', { name: /^Gather/ })
    ).toBeNull()
    expect(
      within(makePanel(withChildren({ stacked: () => false }))).queryByRole('button', { name: /^Gather/ })
    ).toBeNull()
  })

  it('is disabled and shows a loading indicator in the same button while Jira works', () => {
    const onGather = vi.fn()
    const element = makePanel(withChildren({ onGather, gathering: true }))
    const button = within(element).getByRole<HTMLButtonElement>('button', { name: 'Gathering subtasks…' })

    button.click()

    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(button.querySelector('.spinner')).not.toBeNull()
    expect(button.querySelector('svg')).toBeNull()
    expect(onGather).not.toHaveBeenCalled()
  })

  it('shows a failure next to the button', () => {
    const element = makePanel(withChildren({ onGather: vi.fn(), gatherError: 'Jira did not move P-3.' }))

    expect(within(element).getByRole('alert').textContent).toBe('Jira did not move P-3.')
  })

  it.each([
    [false, 'Hide subtasks', 'true'],
    [true, 'Show subtasks', 'false'],
  ])('becomes a toggle when every subtask stands under the parent (hidden: %s)', (hidden, name, expanded) => {
    const onToggleHidden = vi.fn()
    const element = makePanel(withChildren({ onGather: vi.fn(), stacked: () => true, hidden, onToggleHidden }))
    const button = within(element).getByRole('button', { name })

    expect([button.title, button.textContent]).toStrictEqual([name, ''])
    // The eye and its line: the CSS draws the line while the cards are hidden, and previews the change on hover.
    expect(button.querySelectorAll('svg')).toHaveLength(2)
    expect(button.querySelector('.eye-slash')).not.toBeNull()
    button.click()

    expect(button.getAttribute('aria-expanded')).toBe(expanded)
    expect(onToggleHidden).toHaveBeenCalledOnce()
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
    within(element)
      .getByRole('button', { name: /\. View subtasks\./ })
      .click()

    const rows = [...document.querySelectorAll<HTMLElement>('.overview-row')]
    const off = rows.find((row) => row.textContent.includes('P-3'))
    const on = rows.find((row) => row.textContent.includes('P-2'))

    expect(off?.classList).toContain('released')
    expect(off?.querySelector('.release-note')?.textContent).toBe('Released in W49 - 03/12/2026')
    expect(on?.classList).not.toContain('released')
    expect(on?.querySelector('.release-note')).toBeNull()
    closePopover()
  })
})
