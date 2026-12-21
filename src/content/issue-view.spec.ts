import { onIssueClick, openIssue } from 'content/issue-view'

const BOARD = '/jira/software/projects/AB/boards/1?filter=x'

const click = (init: MouseEventInit = {}): MouseEvent =>
  new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })

beforeEach(() => {
  window.history.replaceState(null, '', BOARD)
})

describe('openIssue', () => {
  it('opens the Jira issue view: it adds selectedIssue to the address and tells the Jira router', () => {
    const popstate = vi.fn()

    window.addEventListener('popstate', popstate)
    openIssue('AB-2')
    window.removeEventListener('popstate', popstate)

    expect(new URLSearchParams(window.location.search).get('selectedIssue')).toBe('AB-2')
    expect(new URLSearchParams(window.location.search).get('filter')).toBe('x')
    expect(popstate).toHaveBeenCalledTimes(1)
  })
})

describe('onIssueClick', () => {
  it('opens the issue view on a plain click on a board, instead of the ticket page', () => {
    const event = click()

    onIssueClick(event, 'AB-2')

    expect(event.defaultPrevented).toBe(true)
    expect(window.location.search).toContain('selectedIssue=AB-2')
  })

  it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }])(
    'keeps the normal link for %o (a new tab or window)',
    (init) => {
      const event = click(init)

      onIssueClick(event, 'AB-2')

      expect(event.defaultPrevented).toBe(false)
      expect(window.location.search).not.toContain('selectedIssue')
    }
  )

  it('keeps the normal link outside a board, where Jira has no issue view for it', () => {
    window.history.replaceState(null, '', '/jira/your-work')

    const event = click()

    onIssueClick(event, 'AB-2')

    expect(event.defaultPrevented).toBe(false)
  })
})
