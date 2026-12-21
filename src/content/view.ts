/**
 * The key of a board or view. Its settings use this key. When the path has a board id, the
 * key is the host and the board id ("acme.atlassian.net/board/268"). Then the backlog and the board share the key.
 * Other paths use the host and the path.
 */
export function viewKey(url: { host: string; pathname: string }): string {
  const board = /\/boards\/(\d+)(?:\/|$)/.exec(url.pathname)?.[1]

  return board ? `${url.host}/board/${board}` : `${url.host}${url.pathname.replace(/\/+$/, '')}`
}
