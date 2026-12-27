import { fireEvent, screen, waitFor } from '@testing-library/preact'
import { closePopover } from 'content/render/popover'
import { subtaskList, SubtaskListInput } from 'content/render/subtask-list'
import { StatusGroup } from 'content/status-groups'
import { DEFAULT_TITLE_TAGS } from 'shared/title-prefixes'

const column = (id: string, name: string, keys: string[]): StatusGroup => ({
  id,
  name,
  category: 'todo',
  tone: 'neutral',
  keys,
})

function show(groups: StatusGroup[], onMove?: (keys: string[]) => void) {
  const input: SubtaskListInput = {
    title: 'All subtasks',
    groups,
    currentId: '1',
    completed: '0 of 3 completed',
    parentKey: 'P-1',
    info: () => undefined,
    titleTags: DEFAULT_TITLE_TAGS,
    onMove,
    close: vi.fn(),
  }

  document.body.replaceChildren(subtaskList(input))

  return input
}

const moveAll = () => screen.queryByRole('button', { name: /^Move all/ })

describe(subtaskList, () => {
  const groups = [column('1', 'In Progress', ['P-2']), column('0', 'To Do', ['P-3', 'P-4'])]

  it('moves every subtask outside the column of the parent with one button', () => {
    const onMove = vi.fn()
    const input = show(groups, onMove)

    moveAll()?.click()

    expect(moveAll()?.textContent).toBe('Move all to In Progress')
    expect(input.close).toHaveBeenCalled()
    expect(onMove).toHaveBeenCalledWith(['P-3', 'P-4'])
  })

  it('has no such button for one subtask, and none when status changes are off', () => {
    show([column('1', 'In Progress', ['P-2']), column('0', 'To Do', ['P-3'])], vi.fn())
    expect(moveAll()).toBeNull()

    show(groups)
    expect(moveAll()).toBeNull()
  })
})

const start = {
  id: '7',
  name: 'Start work',
  to: { id: '2', name: 'Doing', category: 'progress', color: 'yellow-3' },
  available: true,
  requiredFields: [],
}

function badge(load = vi.fn().mockResolvedValue([start]), apply = vi.fn().mockResolvedValue(undefined)) {
  const input: SubtaskListInput = {
    title: 'All subtasks',
    groups: [column('1', 'Board column', ['P-2'])],
    completed: '0 of 1 completed',
    parentKey: 'P-1',
    titleTags: DEFAULT_TITLE_TAGS,
    close: vi.fn(),
    info: () => ({
      parent: 'P-1',
      summary: 'Task',
      status: 'Open',
      statusId: '1',
      statusColor: null,
      category: 'todo',
      issueType: null,
      assignee: null,
    }),
    transitions: { load, apply },
  }

  document.body.replaceChildren(subtaskList(input))

  const trigger = screen.getByRole('button', { name: /change status.*P-2/i })

  trigger.focus()
  fireEvent.click(trigger)

  return { trigger, apply }
}

describe(subtaskList, () => {
  beforeEach(() => {
    closePopover()
    document.body.replaceChildren()
  })

  it('offers distinct statuses, confirms the chosen one and updates the row', async () => {
    const load = vi
      .fn()
      .mockResolvedValue([
        start,
        { ...start, id: '9', name: 'Resume', to: { id: '3', name: 'Review', category: 'progress', color: null } },
        { ...start, id: '8', name: 'Request review', to: null },
      ])
    const { trigger, apply } = badge(load)

    expect(load).toHaveBeenCalledWith('P-2')

    const first = await screen.findByRole('button', { name: 'Doing' })

    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement?.textContent).toBe('Review')
    expect(screen.getByRole('button', { name: 'Request review' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Confirm/ }))
    await waitFor(() => expect(trigger.textContent).toContain('Review'))
    expect(apply).toHaveBeenCalledWith('P-2', '9')
    expect(trigger.classList).toContain('tone-information')
    expect(document.activeElement).toBe(trigger)
    expect(screen.getByRole('link').getAttribute('aria-label')).toContain('Review')
  })

  it('lists the choices in a popover, not inside the card', async () => {
    const { trigger } = badge()
    const card = trigger.closest('[role="listitem"], li')

    await screen.findByRole('button', { name: 'Doing' })
    expect(card?.contains(screen.getByRole('button', { name: 'Doing' }))).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('explains unavailable moves and closes on Escape', async () => {
    const { trigger } = badge(vi.fn().mockResolvedValue([{ ...start, available: false }]))

    expect(await screen.findByText(/No available transitions/)).toBeDefined()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('explains required fields without offering an unusable choice', async () => {
    badge(vi.fn().mockResolvedValue([{ ...start, requiredFields: ['Resolution'] }]))
    expect(await screen.findByText(/Resolution/)).toBeDefined()
    expect(screen.queryByRole('button', { name: /Doing/ })).toBeNull()
  })

  it('shows a load error and does not change the status after a rejected submission', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([start])
    const { trigger } = badge(load, vi.fn().mockRejectedValue(new Error('Forbidden')))

    expect((await screen.findByRole('alert')).textContent).toContain('Offline')
    fireEvent.click(trigger)
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole('button', { name: 'Doing' }))
    fireEvent.click(screen.getByRole('button', { name: /Confirm/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('Forbidden')
    expect(trigger.textContent).toContain('Open')
  })
})
