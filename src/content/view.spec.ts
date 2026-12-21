import { viewKey } from 'content/view'

describe('viewKey', () => {
  it('uses the board id', () => {
    expect(viewKey({ host: 'a.atlassian.net', pathname: '/jira/software/projects/DEMO/boards/268' })).toBe(
      'a.atlassian.net/board/268'
    )
    expect(viewKey({ host: 'a.atlassian.net', pathname: '/jira/software/c/projects/DEMO/boards/268/backlog' })).toBe(
      'a.atlassian.net/board/268'
    )
  })

  it('uses the path for other views', () => {
    expect(viewKey({ host: 'a.atlassian.net', pathname: '/jira/software/c/projects/DEMO/list/' })).toBe(
      'a.atlassian.net/jira/software/c/projects/DEMO/list'
    )
  })
})
