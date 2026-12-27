import { ApiIssue, IssueInfo, toInfo } from 'content/issue-info'
import { ApiStrategy, fetchChildren, fetchWithFallback, STRATEGIES } from 'content/jira-search'

const BATCH = 50

/** Data older than this is asked again on the next page change. There is no timer: no change, no request. */
export const TTL_MS = 120_000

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

/** The pause after a failure. A broken API must not turn into a request loop, and a short failure must end by itself. */
export const RETRY_MS = 60_000

/** Keys that did not load, with the time when they are asked again. */
const failedKeys = new Map<string, number>()
const failedChildren = new Map<string, number>()

/** Keys that Jira works on now: every change of the page asks for data, and one request is enough. */
const loadingKeys = new Set<string>()
const loadingChildren = new Set<string>()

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
    loadingKeys.delete(key)
    loadingChildren.delete(key)
    issues.delete(key)
    children.delete(key)
    if (parent) {
      children.delete(parent)
      loadingChildren.delete(parent)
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
    loadingKeys.delete(key)
  }
}

/**
 * Marks all data as old. The next load asks Jira again, but the page keeps the old data until the answer comes, so
 * nothing blinks. Use it when the data may have changed outside the board, for example in the Jira issue view.
 */
export function markStale(): void {
  markIssuesStale(issues.keys())
  loadingChildren.clear()
  for (const entry of children.values()) {
    entry.at = -Infinity
  }
}

export function clearIssueData(): void {
  issues.clear()
  children.clear()
  failedKeys.clear()
  failedChildren.clear()
  loadingKeys.clear()
  loadingChildren.clear()
}

const waits = (failed: Map<string, number>, key: string): boolean => now() < (failed.get(key) ?? 0)

const fresh = <T>(entry: Stamped<T> | undefined): boolean => entry !== undefined && now() - entry.at < TTL_MS

function batchesOf<T>(items: T[], size: number): T[][] {
  const batches: T[][] = []

  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size))
  }

  return batches
}

/** Loads the keys batch by batch: Jira rate limits and the shared fallback state need ordered requests. */
async function loadInOrder(
  keys: string[],
  size: number,
  loading: Set<string>,
  load: (batch: string[]) => Promise<void>
): Promise<boolean> {
  keys.forEach((key) => loading.add(key))
  for (const batch of batchesOf(keys, size)) {
    await load(batch)
    batch.forEach((key) => loading.delete(key))
  }

  return keys.length > 0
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
        // Jira does not know the ticket, or the user may not see it. The same question gets the same answer.
        failedKeys.set(key, Infinity)
      }
    }
  } catch (error) {
    console.warn('Jiragami: no Jira API strategy worked, only the Parent field of the cards is used', error)
    for (const key of batch) {
      if (requested.get(key) === (revisions.get(key) ?? 0)) {
        failedKeys.set(key, now() + RETRY_MS)
      }
    }
  }
}

/** Asks for the keys that are not known or are old. Resolves true when the cache changed. */
export async function loadIssues(keys: string[], strategies: readonly ApiStrategy[] = STRATEGIES): Promise<boolean> {
  const missing = [...new Set(keys)].filter(
    (key) => !fresh(issues.get(key)) && !waits(failedKeys, key) && !loadingKeys.has(key)
  )

  return loadInOrder(missing, BATCH, loadingKeys, (batch) => loadIssueBatch(batch, strategies))
}

const CHILD_BATCH = 40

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
      failedChildren.set(parent, now() + RETRY_MS)
    }
  }
}

/** Asks Jira for the subtasks of the given tickets. Resolves true when the cache changed. */
export async function loadChildren(parentKeys: string[]): Promise<boolean> {
  const missing = [...new Set(parentKeys)].filter(
    (key) => !fresh(children.get(key)) && !waits(failedChildren, key) && !loadingChildren.has(key)
  )

  return loadInOrder(missing, CHILD_BATCH, loadingChildren, loadChildBatch)
}
