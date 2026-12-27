import { fireEvent, screen, waitFor } from '@testing-library/preact'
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
  to: { id: '2', name: 'Doing', category: 'progress', color: 'yellow' },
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
  it('offers distinct workflow actions, confirms the chosen id and updates the row', async () => {
    const load = vi
      .fn()
      .mockResolvedValue([
        start,
        { ...start, id: '9', name: 'Resume' },
        { ...start, id: '8', name: 'Request review', to: null },
      ])
    const { trigger, apply } = badge(load)

    expect(load).toHaveBeenCalledWith('P-2')

    const first = await screen.findByRole('button', { name: /Start work.*Doing/ })

    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement?.textContent).toContain('Resume')
    expect(screen.getByText('Request review')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Resume.*Doing/ }))
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Confirm/ }))
    await waitFor(() => expect(trigger.textContent).toContain('Doing'))
    expect(apply).toHaveBeenCalledWith('P-2', '9')
    expect(trigger.classList).toContain('tone-information')
    expect(document.activeElement).toBe(trigger)
    expect(screen.getByRole('link').getAttribute('aria-label')).toContain('Doing')
  })

  it('explains unavailable moves and returns focus on Escape', async () => {
    const { trigger } = badge(vi.fn().mockResolvedValue([{ ...start, available: false }]))

    expect(await screen.findByText(/No available transitions/)).toBeDefined()
    expect(screen.queryByRole('group')).toBeNull()
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('explains required fields without offering an unusable choice', async () => {
    badge(vi.fn().mockResolvedValue([{ ...start, requiredFields: ['Resolution'] }]))
    expect(await screen.findByText(/Resolution/)).toBeDefined()
    expect(screen.queryByRole('button', { name: /Start work/ })).toBeNull()
  })

  it('shows a load error and does not change the status after a rejected submission', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([start])
    const { trigger } = badge(load, vi.fn().mockRejectedValue(new Error('Forbidden')))

    expect((await screen.findByRole('alert')).textContent).toContain('Offline')
    fireEvent.click(trigger)
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole('button', { name: /Start work/ }))
    fireEvent.click(screen.getByRole('button', { name: /Confirm/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('Forbidden')
    expect(trigger.textContent).toContain('Open')
  })
})
