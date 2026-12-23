const BATCH = 50

/** Data older than this is asked again on the next page change. There is no timer: no change, no request. */
export const TTL_MS = 120_000

export type Category = 'todo' | 'progress' | 'done'

export interface Person {
  name: string
  avatarUrl: string | null
}

export interface IssueInfo {
  parent: string | null
  summary: string
  /** The status name as Jira shows it, in the language of the user. */
  status: string
  /** The status id. Two workflows can have statuses with the same name: the id keeps them apart. */
  statusId: string | null
  /** The native color name of the status category in Jira ("blue-gray", "yellow", "green"), or null. */
  statusColor: string | null
  /** From the Jira status category (new, indeterminate, done), never from the status name. Null when unknown. */
  category: Category | null
  issueType: { name: string; iconUrl: string | null; subtask?: boolean } | null
  assignee: Person | null
  /** The first fix version of the ticket: its name, and whether Jira has released it. Null without one. */
  release?: { name: string; released: boolean } | null
}

export interface ChildList {
  keys: string[]
  /** False when Jira did not return the full list (more pages than we ask for). */
  complete: boolean
}

interface Stamped<T> {
  value: T
  at: number
}

const issues = new Map<string, Stamped<IssueInfo>>()
const children = new Map<string, Stamped<ChildList>>()
const revisions = new Map<string, number>()

/** Keys that no strategy could load. They are not asked again until the page reloads. */
const failedKeys = new Set<string>()

const failedChildren = new Set<string>()

let now = (): number => Date.now()

/** For tests: a fixed clock. */
export function setClock(clock: () => number): void {
  now = clock
}

export function issueInfo(key: string): IssueInfo | undefined {
  return issues.get(key)?.value
}

export function childList(parent: string): ChildList | undefined {
  return children.get(parent)?.value
}

/** Drops what we know about these tickets, for example after a card moved to another column. */
export function invalidate(keys: Iterable<string>): void {
  for (const key of keys) {
    const parent = issues.get(key)?.value.parent

    revisions.set(key, (revisions.get(key) ?? 0) + 1)
    issues.delete(key)
    children.delete(key)
    if (parent) {
      children.delete(parent)
    }
  }
}

/** Refresh moved issues without discarding the last known status while Jira answers. */
export function markIssuesStale(keys: Iterable<string>): void {
  for (const key of keys) {
    const entry = issues.get(key)

    revisions.set(key, (revisions.get(key) ?? 0) + 1)
    if (entry) {
      entry.at = -Infinity
    }
    failedKeys.delete(key)
  }
}

/**
 * Marks all data as old. The next load asks Jira again, but the page keeps the old data until the answer comes, so
 * nothing blinks. Use it when the data may have changed outside the board, for example in the Jira issue view.
 */
export function markStale(): void {
  markIssuesStale(issues.keys())
  for (const entry of children.values()) {
    entry.at = -Infinity
  }
}

export function clearIssueData(): void {
  issues.clear()
  children.clear()
  failedKeys.clear()
  failedChildren.clear()
}

const fresh = <T>(entry: Stamped<T> | undefined): boolean => entry !== undefined && now() - entry.at < TTL_MS

export interface ApiIssue {
  key: string
  fields?: {
    parent?: { key?: string }
    summary?: string
    status?: { id?: string; name?: string; statusCategory?: { key?: string; colorName?: string } }
    issuetype?: { name?: string; iconUrl?: string; subtask?: boolean }
    assignee?: { displayName?: string; avatarUrls?: Record<string, string> } | null
    fixVersions?: { name?: string; released?: boolean }[]
  }
}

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
    throw new Error(`Jira answered ${response.status}`)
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

  return (await json(await fetch(url, { credentials: 'same-origin' }))) as SearchPage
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
      await fetch('/rest/api/3/issue/bulkfetch', {
        method: 'POST',
        credentials: 'same-origin',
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
          (await json(
            await fetch(`/rest/api/3/issue/${key}?fields=${FIELDS.join(',')}`, { credentials: 'same-origin' })
          )) as ApiIssue
      )
    ),
}

const CATEGORY: Record<string, Category> = { new: 'todo', indeterminate: 'progress', done: 'done' }

type Fields = NonNullable<ApiIssue['fields']>

function issueType(type: Fields['issuetype']): IssueInfo['issueType'] {
  return type?.name
    ? {
        name: type.name,
        iconUrl: type.iconUrl ?? null,
        ...(type.subtask === undefined ? {} : { subtask: type.subtask }),
      }
    : null
}

function assigneeOf(assignee: Fields['assignee']): IssueInfo['assignee'] {
  return assignee?.displayName
    ? { name: assignee.displayName, avatarUrl: assignee.avatarUrls?.['24x24'] ?? null }
    : null
}

function statusOf(status: Fields['status']): Pick<IssueInfo, 'status' | 'statusId' | 'statusColor' | 'category'> {
  return {
    status: status?.name ?? '',
    statusId: status?.id ?? null,
    statusColor: status?.statusCategory?.colorName ?? null,
    category: CATEGORY[status?.statusCategory?.key ?? ''] ?? null,
  }
}

function releaseOf(versions: Fields['fixVersions']): IssueInfo['release'] {
  const first = versions?.[0]

  return first?.name ? { name: first.name, released: first.released === true } : null
}

export function toInfo(key: string, fields: ApiIssue['fields']): IssueInfo {
  const { parent, summary, status, issuetype, assignee, fixVersions } = fields ?? {}

  return {
    parent: parent?.key ?? null,
    summary: summary ?? key,
    ...statusOf(status),
    issueType: issueType(issuetype),
    assignee: assigneeOf(assignee),
    release: releaseOf(fixVersions),
  }
}

export const STRATEGIES: readonly ApiStrategy[] = [searchJql, bulkFetch, singleIssue]

/** The strategy that worked last. It is tried first next time, so a retired endpoint costs one failure, not many. */
let active = 0

async function fetchWithFallback(keys: string[], strategies: readonly ApiStrategy[]): Promise<ApiIssue[]> {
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
    }
  }

  throw lastError
}

export function resetApiState(): void {
  active = 0
}

function batchesOf<T>(items: T[], size: number): T[][] {
  const batches: T[][] = []

  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size))
  }

  return batches
}

/** Runs one item at a time: Jira rate limits and the shared fallback state need ordered requests. */
async function runInOrder<T>(items: readonly T[], run: (item: T) => Promise<void>, index = 0): Promise<void> {
  const item = items[index]

  if (item === undefined) {
    return
  }
  await run(item)
  await runInOrder(items, run, index + 1)
}

async function loadIssueBatch(batch: string[], strategies: readonly ApiStrategy[]): Promise<void> {
  const requested = new Map(batch.map((key) => [key, revisions.get(key) ?? 0]))

  try {
    const found = await fetchWithFallback(batch, strategies)
    const byKey = new Map<string, ApiIssue>()

    for (const entry of found) {
      if (!byKey.has(entry.key)) {
        byKey.set(entry.key, entry)
      }
    }
    for (const key of batch) {
      if (requested.get(key) !== (revisions.get(key) ?? 0)) {
        continue
      }

      const issue = byKey.get(key)

      if (issue) {
        issues.set(key, { value: toInfo(key, issue.fields), at: now() })
      } else {
        failedKeys.add(key)
      }
    }
  } catch (error) {
    // Every strategy failed. A broken API must not turn into a request loop.
    console.warn('Jiragami: no Jira API strategy worked, only the Parent field of the cards is used', error)
    for (const key of batch) {
      if (requested.get(key) === (revisions.get(key) ?? 0)) {
        failedKeys.add(key)
      }
    }
  }
}

/** Asks for the keys that are not known or are old. Resolves true when the cache changed. */
export async function loadIssues(keys: string[], strategies: readonly ApiStrategy[] = STRATEGIES): Promise<boolean> {
  const missing = [...new Set(keys)].filter((key) => !fresh(issues.get(key)) && !failedKeys.has(key))

  await runInOrder(batchesOf(missing, BATCH), (batch) => loadIssueBatch(batch, strategies))

  return missing.length > 0
}

const CHILD_BATCH = 40
const MAX_PAGES = 5

/** One JQL search, page by page. The other strategies cannot search: without it, only the board is used. */
async function fetchChildren(parents: string[]): Promise<{ found: ApiIssue[]; complete: boolean }> {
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

async function loadChildBatch(batch: string[]): Promise<void> {
  const requested = new Map(revisions)

  try {
    const { found, complete } = await fetchChildren(batch)
    const lists = new Map(batch.map((parent) => [parent, [] as string[]]))

    for (const issue of found) {
      const info = toInfo(issue.key, issue.fields)

      if ((requested.get(issue.key) ?? 0) === (revisions.get(issue.key) ?? 0)) {
        issues.set(issue.key, { value: info, at: now() })
      }
      if (info.parent) {
        lists.get(info.parent)?.push(issue.key)
      }
    }
    for (const [parent, keys] of lists) {
      children.set(parent, { value: { keys, complete }, at: now() })
    }
  } catch (error) {
    console.warn('Jiragami: could not load subtasks, only the cards on the board are used', error)
    for (const parent of batch) {
      failedChildren.add(parent)
    }
  }
}

/** Asks Jira for the subtasks of the given tickets. Resolves true when the cache changed. */
export async function loadChildren(parentKeys: string[]): Promise<boolean> {
  const missing = [...new Set(parentKeys)].filter((key) => !fresh(children.get(key)) && !failedChildren.has(key))

  await runInOrder(batchesOf(missing, CHILD_BATCH), loadChildBatch)

  return missing.length > 0
}
