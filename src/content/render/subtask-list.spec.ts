import { screen } from '@testing-library/preact'
import { toInfo } from 'content/issue-info'
import { subtaskList } from 'content/render/subtask-list'
import { StatusGroup } from 'content/status-groups'
import { DEFAULT_TITLE_TAGS } from 'shared/title-prefixes'

const column = (id: string, name: string, keys: string[]): StatusGroup => ({
  id,
  name,
  category: 'todo',
  tone: 'neutral',
  keys,
})

describe(subtaskList, () => {
  it('shows the status as a plain label: the only controls are the ticket links', () => {
    document.body.replaceChildren(
      subtaskList({
        title: 'All subtasks',
        groups: [column('1', 'In Progress', ['P-2']), column('0', 'To Do', ['P-3', 'P-4'])],
        completed: '0 of 3 completed',
        parentKey: 'P-1',
        info: () => toInfo('P-2', { status: { name: 'Open' } }),
        titleTags: DEFAULT_TITLE_TAGS,
        close: vi.fn(),
      })
    )

    expect(screen.getAllByText('Open')).toHaveLength(3)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
