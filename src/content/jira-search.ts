import { ApiIssue } from 'content/issue-info'
import { defaultRequest, failure, jiraIsAway, send } from 'content/jira-request'

/**
 * One way to ask Jira for a batch of tickets. Jira retires endpoints (the old `/search` answers 410), so there are
 * several, and the next one is tried when one fails.
 */
export interface ApiStrategy {
  id: string
  fetch(keys: string[]): Promise<ApiIssue[]>
}

const FIELDS = ['parent', 'summary', 'status', 'issuetype', 'assignee', 'fixVersions']

async function json(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw await failure(response)
  }

  return response.json()
}

interface SearchPage {
  issues?: ApiIssue[]
  nextPageToken?: string
  isLast?: boolean
}

async function search(jql: string, pageToken?: string): Promise<SearchPage> {
  const token = pageToken ? `&nextPageToken=${encodeURIComponent(pageToken)}` : ''
  const url = `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=${FIELDS.join(',')}&maxResults=100${token}`

  return (await json(await send(defaultRequest, url))) as SearchPage
}

const searchJql: ApiStrategy = {
  id: 'search-jql',
  async fetch(keys) {
    return (await search(`key in (${keys.join(',')})`)).issues ?? []
  },
}

const bulkFetch: ApiStrategy = {
  id: 'bulkfetch',
  async fetch(keys) {
    const body = (await json(
      await send(defaultRequest, '/rest/api/3/issue/bulkfetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ issueIdsOrKeys: keys, fields: FIELDS }),
      })
    )) as { issues?: ApiIssue[] }

    return body.issues ?? []
  },
}

const singleIssue: ApiStrategy = {
  id: 'issue-by-key',
  fetch: (keys) =>
    Promise.all(
      keys.map(
        async (key) =>
          (await json(await send(defaultRequest, `/rest/api/3/issue/${key}?fields=${FIELDS.join(',')}`))) as ApiIssue
      )
    ),
}

export const STRATEGIES: readonly ApiStrategy[] = [searchJql, bulkFetch, singleIssue]

/** The strategy that worked last. It is tried first next time, so a retired endpoint costs one failure, not many. */
let active = 0

export async function fetchWithFallback(keys: string[], strategies: readonly ApiStrategy[]): Promise<ApiIssue[]> {
  let lastError: unknown

  for (let step = 0; step < strategies.length; step++) {
    const index = (active + step) % strategies.length
    const strategy = strategies[index]

    try {
      const found = (await strategy?.fetch(keys)) ?? []

      active = index
      document.documentElement.dataset.jiragamiApi = strategy?.id ?? ''

      return found
    } catch (error) {
      lastError = error
      if (jiraIsAway(error)) {
        break
      }
    }
  }

  throw lastError
}

export function resetApiState(): void {
  active = 0
}

const MAX_PAGES = 5

/** One JQL search, page by page. The other strategies cannot search: without it, only the board is used. */
export async function fetchChildren(parents: string[]): Promise<{ found: ApiIssue[]; complete: boolean }> {
  const found: ApiIssue[] = []
  let token: string | undefined

  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await search(`parent in (${parents.join(',')}) ORDER BY rank ASC`, token)

    found.push(...(result.issues ?? []))
    token = result.isLast === false || result.nextPageToken ? result.nextPageToken : undefined
    if (!token) {
      return { found, complete: true }
    }
  }

  return { found, complete: false }
}
