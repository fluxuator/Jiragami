import { toInfo } from 'content/issue-info'
import {
  childList,
  clearIssueData,
  invalidate,
  issueInfo,
  loadChildren,
  loadIssues,
  markIssuesStale,
  markStale,
  RETRY_MS,
  setClock,
  TTL_MS,
} from 'content/issues'
import { ApiStrategy, resetApiState } from 'content/jira-search'

type Issue = { key: string; fields: Record<string, unknown> }

const issue = (key: string, parent?: string, category = 'new'): Issue => ({
  key,
  fields: {
    parent: parent ? { key: parent } : undefined,
    summary: `${key} title`,
    status: { name: 'Localized status', statusCategory: { key: category } },
  },
})

const strategy = (id: string, behaviour: () => Promise<Issue[]>): ApiStrategy & { calls: number } => {
  const result = {
    id,
    calls: 0,
    fetch() {
      result.calls += 1

      return behaviour()
    },
  }

  return result
}

const works = (id: string): ReturnType<typeof strategy> =>
  strategy(id, () => Promise.resolve([issue('AB-1'), issue('AB-2', 'AB-1')]))
const broken = (id: string): ReturnType<typeof strategy> =>
  strategy(id, () => Promise.reject(new Error('Jira answered 410')))

const page = (issues: Issue[], next?: string): Response =>
  new Response(JSON.stringify({ issues, nextPageToken: next, isLast: next === undefined }), { status: 200 })

let time = 0

beforeEach(() => {
  clearIssueData()
  resetApiState()
  time = 1_000
  setClock(() => time)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('toInfo', () => {
  it('takes the category from the status category, not from the status name', () => {
    expect(toInfo('AB-1', issue('AB-1', undefined, 'done').fields)).toMatchObject({
      status: 'Localized status',
      category: 'done',
    })
    expect(toInfo('AB-1', { status: { name: 'Fertig' } }).category).toBeNull()
  })

  it('keeps the status id and the native status color', () => {
    const info = toInfo('AB-1', {
      status: { id: '10001', name: 'Review', statusCategory: { key: 'indeterminate', colorName: 'yellow' } },
    })

    expect(info).toMatchObject({ statusId: '10001', statusColor: 'yellow', category: 'progress' })
    expect(toInfo('AB-1', {})).toMatchObject({ statusId: null, statusColor: null })
  })

  it('reads the assignee and the issue type', () => {
    const info = toInfo('AB-1', {
      assignee: { displayName: 'Test User', avatarUrls: { '24x24': 'a.png' } },
      issuetype: { name: 'Subtask', iconUrl: 't.svg' },
    })

    expect(info.assignee).toEqual({ name: 'Test User', avatarUrl: 'a.png' })
    expect(info.issueType).toEqual({ name: 'Subtask', iconUrl: 't.svg' })
    expect(toInfo('AB-1', { assignee: null }).assignee).toBeNull()
  })

  it('reads the first fix version as the release of the ticket, or null without one', () => {
    expect(toInfo('AB-1', { fixVersions: [{ name: 'W49 - 03/12/2026', released: true }] }).release).toEqual({
      name: 'W49 - 03/12/2026',
      released: true,
    })
    expect(toInfo('AB-1', { fixVersions: [] }).release).toBeNull()
    expect(toInfo('AB-1', {}).release).toBeNull()
  })

  it('records whether the issue type is a subtask', () => {
    expect(toInfo('AB-1', { issuetype: { name: 'Localized', subtask: true } }).issueType?.subtask).toBe(true)
    expect(toInfo('AB-1', { issuetype: { name: 'Story', subtask: false } }).issueType?.subtask).toBe(false)
  })
})

describe('loadIssues', () => {
  it('stores the data and asks only for unknown keys', async () => {
    const only = works('only')

    expect(await loadIssues(['AB-1', 'AB-2'], [only])).toBe(true)
    expect(issueInfo('AB-2')).toMatchObject({ parent: 'AB-1', category: 'todo' })
    expect(await loadIssues(['AB-1', 'AB-2'], [only])).toBe(false)
    expect(only.calls).toBe(1)
  })

  it('asks again for old data, but only after the time to live', async () => {
    const only = works('only')

    await loadIssues(['AB-1'], [only])
    time += TTL_MS - 1
    await loadIssues(['AB-1'], [only])
    time += 2
    await loadIssues(['AB-1'], [only])

    expect(only.calls).toBe(2)
  })

  it('asks again after a ticket is invalidated (its card moved)', async () => {
    const only = works('only')

    await loadIssues(['AB-2'], [only])
    invalidate(['AB-2'])

    expect(issueInfo('AB-2')).toBeUndefined()
    await loadIssues(['AB-2'], [only])
    expect(only.calls).toBe(2)
  })

  it('asks again for all data after markStale, and shows the old data until the answer comes', async () => {
    const only = works('only')

    await loadIssues(['AB-2'], [only])
    markStale()

    expect(issueInfo('AB-2')).toMatchObject({ parent: 'AB-1' })
    expect(await loadIssues(['AB-2'], [only])).toBe(true)
    expect(only.calls).toBe(2)
  })

  it('keeps moved issue data until a refreshed status arrives', async () => {
    const only = works('only')

    await loadIssues(['AB-2'], [only])
    markIssuesStale(['AB-2'])
    expect(issueInfo('AB-2')).toMatchObject({ parent: 'AB-1', category: 'todo' })
    await loadIssues(['AB-2'], [strategy('new', () => Promise.resolve([issue('AB-2', 'AB-1', 'done')]))])
    expect(issueInfo('AB-2')?.category).toBe('done')
  })

  it('does not replace a newer move with an older in-flight response', async () => {
    await loadIssues(['AB-2'], [works('initial')])
    markIssuesStale(['AB-2'])

    let resolveOld!: (issues: Issue[]) => void
    const old = strategy(
      'old',
      () =>
        new Promise((resolve) => {
          resolveOld = resolve
        })
    )
    const first = loadIssues(['AB-2'], [old])

    markIssuesStale(['AB-2'])
    await loadIssues(['AB-2'], [strategy('new', () => Promise.resolve([issue('AB-2', 'AB-1', 'done')]))])
    resolveOld([issue('AB-2', 'AB-1', 'todo')])
    await first
    expect(issueInfo('AB-2')?.category).toBe('done')
  })

  it('keeps the previous status if Jira temporarily omits a moved issue', async () => {
    await loadIssues(['AB-2'], [works('initial')])
    markIssuesStale(['AB-2'])
    await loadIssues(['AB-2'], [strategy('empty', () => Promise.resolve([]))])
    expect(issueInfo('AB-2')).toMatchObject({ parent: 'AB-1', category: 'todo' })
  })

  it('moves on to the next strategy when one fails, and remembers the one that worked', async () => {
    const retired = broken('retired')
    const next = works('next')

    await loadIssues(['AB-1'], [retired, next])
    await loadIssues(['AB-2'], [retired, next])

    expect(retired.calls).toBe(1)
    expect(next.calls).toBe(2)
    expect(document.documentElement.dataset.jiragamiApi).toBe('next')
  })

  it('does not retry in a loop when every strategy fails', async () => {
    const first = broken('first')

    await loadIssues(['AB-1'], [first])

    expect(issueInfo('AB-1')).toBeUndefined()
    expect(await loadIssues(['AB-1'], [first])).toBe(false)
    expect(first.calls).toBe(1)
  })

  it('asks again after a pause, so a short failure does not last until a reload', async () => {
    let up = false
    const flaky = strategy('flaky', () => (up ? Promise.resolve([issue('AB-1')]) : Promise.reject(new Error('down'))))

    await loadIssues(['AB-1'], [flaky])
    up = true
    time += RETRY_MS - 1
    await loadIssues(['AB-1'], [flaky])
    expect(issueInfo('AB-1')).toBeUndefined()

    time += 1
    await loadIssues(['AB-1'], [flaky])
    expect(issueInfo('AB-1')?.summary).toBe('AB-1 title')
  })

  it.each([
    ['a rate limit', () => Promise.resolve(new Response('', { status: 429 }))],
    ['an expired session', () => Promise.resolve(new Response('', { status: 401 }))],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('does not try the other strategies after %s: they would fail too', async (_name, answer) => {
    const fetchMock = vi.fn(answer)

    vi.stubGlobal('fetch', fetchMock)
    await loadIssues(['AB-1', 'AB-2'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not ask twice while the first request runs, but does for a ticket that moved since', async () => {
    const slow = works('slow')
    const first = loadIssues(['AB-1'], [slow])

    expect(await loadIssues(['AB-1'], [slow])).toBe(false)
    expect(slow.calls).toBe(1)
    markIssuesStale(['AB-1'])
    await Promise.all([first, loadIssues(['AB-1'], [slow])])
    expect(slow.calls).toBe(2)
  })
})

describe('loadChildren', () => {
  it('stores the subtasks of each parent as a complete list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(page([issue('AB-2', 'AB-1'), issue('AB-3', 'AB-1')])))

    await loadChildren(['AB-1', 'AB-9'])

    expect(childList('AB-1')).toEqual({ keys: ['AB-2', 'AB-3'], complete: true })
    expect(childList('AB-9')).toEqual({ keys: [], complete: true })
    expect(issueInfo('AB-3')?.parent).toBe('AB-1')
  })

  it('reads all pages, and marks the list incomplete when there are too many', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(page([issue('AB-2', 'AB-1')], 'more')))

    vi.stubGlobal('fetch', fetchMock)
    await loadChildren(['AB-1'])

    expect(fetchMock).toHaveBeenCalledTimes(5)
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('nextPageToken=more')
    expect(childList('AB-1')?.complete).toBe(false)
  })

  it('leaves the list unknown when Jira fails, and does not ask again', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('no', { status: 500 }))

    vi.stubGlobal('fetch', fetchMock)
    await loadChildren(['AB-1'])
    await loadChildren(['AB-1'])

    expect(childList('AB-1')).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('asks again after a pause', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('no', { status: 429 }))
      .mockResolvedValueOnce(page([issue('AB-2', 'AB-1')]))

    vi.stubGlobal('fetch', fetchMock)
    await loadChildren(['AB-1'])
    time += RETRY_MS
    await loadChildren(['AB-1'])
    expect(childList('AB-1')?.keys).toEqual(['AB-2'])
  })

  it('does not ask twice while the first request runs', async () => {
    const fetchMock = vi.fn().mockResolvedValue(page([]))

    vi.stubGlobal('fetch', fetchMock)
    await Promise.all([loadChildren(['AB-1']), loadChildren(['AB-1'])])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('asks again for the list of a parent whose subtask was invalidated', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(page([issue('AB-2', 'AB-1')])))

    vi.stubGlobal('fetch', fetchMock)
    await loadChildren(['AB-1'])
    invalidate(['AB-2'])

    expect(childList('AB-1')).toBeUndefined()
  })

  it('asks again for the subtask lists after markStale, and keeps the old list until then', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(page([issue('AB-2', 'AB-1')])))

    vi.stubGlobal('fetch', fetchMock)
    await loadChildren(['AB-1'])
    markStale()

    expect(childList('AB-1')?.keys).toEqual(['AB-2'])
    await loadChildren(['AB-1'])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
