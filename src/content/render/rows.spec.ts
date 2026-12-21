import { IssueInfo } from 'content/issues'
import { rowLink } from 'content/render/rows'
import { parseTitleTagSettings } from 'shared/title-tags'

const info: IssueInfo = {
  parent: 'SHOP-1',
  summary: '[PV:BE] Replace nestjs-ddtrace with an OpenTelemetry tracing module',
  status: 'In Progress',
  statusId: '3',
  statusColor: null,
  category: 'progress',
  assignee: null,
  issueType: null,
} as unknown as IssueInfo

const input = (titleTags?: ReturnType<typeof parseTitleTagSettings>) => ({
  info: () => info,
  parentKey: 'SHOP-1',
  showStatus: true,
  titleTags,
})

describe('compact row summary', () => {
  it('shows the title tags of a subtask as badges, with the exact text kept', () => {
    const summary = rowLink('SHOP-4030', input(parseTitleTagSettings(undefined))).querySelector('.jiragami-summary')

    expect(summary?.querySelector('.jiragami-projects')).not.toBeNull()
    expect(summary?.querySelector('.jiragami-scope')).not.toBeNull()
    expect(summary?.textContent).toContain('[PV:BE] Replace nestjs-ddtrace')
  })

  it('stays plain text when no title tags are given', () => {
    const summary = rowLink('SHOP-4030', input()).querySelector('.jiragami-summary')

    expect(summary?.querySelector('.jiragami-tags')).toBeNull()
    expect(summary?.textContent).toBe(info.summary)
  })
})
