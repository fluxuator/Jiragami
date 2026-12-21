const BOARD_PATH = /\/boards?\//

/**
 * Opens the Jira issue view (the dialog over the board) as Jira does: the ticket goes into `selectedIssue` in the
 * address, and a `popstate` tells the Jira router to read the address again.
 */
export function openIssue(key: string): void {
  const url = new URL(window.location.href)

  const state: unknown = window.history.state

  url.searchParams.set('selectedIssue', key)
  window.history.pushState(state, '', url)
  window.dispatchEvent(new PopStateEvent('popstate', { state }))
}

/**
 * A plain click on a ticket link on a board opens the issue view, as a click on a Jira card does. Ctrl, Cmd, Shift,
 * Alt and the middle button keep the normal link (a new tab or window). Outside a board, the link opens the page.
 */
export function onIssueClick(event: MouseEvent, key: string): void {
  const modified = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey

  if (event.button !== 0 || modified || event.defaultPrevented || !BOARD_PATH.test(window.location.pathname)) {
    return
  }
  event.preventDefault()
  openIssue(key)
}
