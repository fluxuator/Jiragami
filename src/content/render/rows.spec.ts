import { IssueInfo } from 'content/issue-info'
import { rowLink } from 'content/render/rows'
import { parseTitleTagSettings } from 'shared/title-prefixes'

const info: IssueInfo = {
  parent: 'DEMO-1',
  summary: '[WEB][API] Replace the old date picker with the shared calendar module',
  status: 'In Progress',
  statusId: '3',
  statusColor: null,
  category: 'progress',
  assignee: null,
  issueType: null,
} as unknown as IssueInfo

const enabled = () => parseTitleTagSettings({ enabled: true })
const input = (titleTags?: ReturnType<typeof parseTitleTagSettings>) => ({
  info: () => info,
  parentKey: 'DEMO-1',
  showStatus: true,
  titleTags,
})

describe('compact row summary', () => {
  it('shows the title tags of a subtask as badges, with the exact text kept', () => {
    const summary = rowLink('DEMO-4030', input(enabled())).querySelector('.summary')

    expect(summary?.querySelectorAll('.badge')).toHaveLength(2)
    expect(summary?.textContent).toBe('[WEB][API] Replace the old date picker with the shared calendar module')
  })

  it('stays plain text when no title tags are given', () => {
    const summary = rowLink('DEMO-4030', input()).querySelector('.summary')

    expect(summary?.querySelector('.tags')).toBeNull()
    expect(summary?.textContent).toBe(info.summary)
  })
})
