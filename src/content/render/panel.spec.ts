import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issues'
import { animateBar, makePanel, PanelInput } from 'content/render/panel'
import { closePopover } from 'content/render/popover'
import { parseTitleTagSettings } from 'shared/title-tags'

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
  others: ['P-3', 'P-4', 'P-5'],
  ...patch,
})

const input = (patch: Partial<PanelInput> = {}): PanelInput => ({
  group: group(),
  info: lookup,
  titleTags: parseTitleTagSettings(undefined),
  statusChanges: false,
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
  it('is one row: label, one counter, the track, one chevron at the end', () => {
    const row = panel().querySelector('.jiragami-bar') as HTMLElement

    expect([...row.children].map((child) => child.getAttribute('class'))).toEqual([
      'jiragami-label',
      'jiragami-counter',
      'jiragami-track',
      'jiragami-bar-chevron',
    ])
    expect(row.querySelectorAll('svg')).toHaveLength(1)
  })

  it('shows the done/total counter once', () => {
    expect(panel().textContent.split('1/4').length).toBe(2)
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

  it('keeps the done/total counter in the name of the row', () => {
    const row = panel().querySelector('.jiragami-bar')

    expect(row?.getAttribute('aria-label')).toContain('1/4')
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
  it('opens a popover with every subtask, completed ones included, when the row is clicked', () => {
    const element = mounted(panel())
    const row = element.querySelector<HTMLButtonElement>('.jiragami-bar') as HTMLButtonElement

    row.click()

    const popover = document.querySelector<HTMLElement>('.jiragami-popover')

    expect(popover?.parentElement).toBe(document.body)
    expect(row.getAttribute('aria-expanded')).toBe('true')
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
