import { screen } from '@testing-library/preact'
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
