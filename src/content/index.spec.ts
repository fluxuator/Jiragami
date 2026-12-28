/** @vitest-environment-options { "url": "https://example.atlassian.net/" } */
import { FakeChrome, fakeChrome } from '@fluxuator/plugwright/testing'
import { screen, waitFor, within } from '@testing-library/preact'

const HOST = window.location.host

const card = (key: string): string =>
  `<div role="listitem" id="host-${key}"><div id="${key}"><a data-board-card-link draggable="true" href="/browse/${key}" aria-label="${key} Title."></a><span>Title ${key}</span></div></div>`

const issue = (key: string, parent: string | null): unknown => ({
  key,
  fields: {
    summary: `Title ${key}`,
    status: { id: '1', name: 'To Do', statusCategory: { key: 'new' } },
    issuetype: { name: parent ? 'Subtask' : 'Story', subtask: parent !== null },
    ...(parent ? { parent: { key: parent } } : {}),
  },
})

const ISSUES = [issue('AB-1', null), issue('AB-9', null), issue('AB-2', 'AB-1')]

/** Jira in memory: it answers every read with the three tickets, and accepts every rank. */
const jira = vi.fn((url: string | URL | Request, init?: RequestInit) => {
  const path = decodeURIComponent(url instanceof Request ? url.url : String(url))

  if (init?.method === 'PUT') {
    return Promise.resolve(new Response(null, { status: 204 }))
  }
  if (path.includes('/search/jql')) {
    const issues = path.includes('parent in') ? ISSUES.slice(2) : ISSUES

    // The ticket of the card that loads later is known only to the request that asks for it.
    const late = path.includes('AB-3') ? [issue('AB-3', 'AB-1')] : []

    return Promise.resolve(Response.json({ issues: [...issues, ...late], isLast: true }))
  }

  return Promise.resolve(new Response(null, { status: 404 }))
})

const MENU = 'Jiragami board controls'
const el = (id: string): HTMLElement => document.getElementById(id)!
const rowButton = (name: string): Promise<HTMLElement> => within(el('AB-1')).findByRole('button', { name })

let fake: FakeChrome

/** The script runs once per page, so one page goes through every step. */
describe('the content script on a board', () => {
  beforeAll(async () => {
    fake = fakeChrome({ sync: {} })
    vi.stubGlobal('chrome', fake.chrome)
    vi.stubGlobal('fetch', jira)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
    window.history.pushState({}, '', '/jira/software/projects/AB/boards/1')
    document.body.innerHTML = `
      <div>
        <div><input name="search" /></div>
        <div id="toolbar"><span><button>Insights</button></span><span><button>More</button></span></div>
      </div>
      <div>
        <div><div role="heading" aria-level="4">To Do</div>
          <div data-board-column-index="0"><div role="list">${['AB-1', 'AB-9', 'AB-2'].map(card).join('')}</div></div>
        </div>
        <div><div role="heading" aria-level="4">Done</div><div data-board-column-index="1"></div></div>
      </div>`
    await import('content/index')
  })

  afterAll(() => vi.unstubAllGlobals())

  it('gathers every loose subtask from the toolbar, after a confirmation', async () => {
    ;(await screen.findByRole('button', { name: MENU })).click()
    ;(await screen.findByRole('button', { name: 'Gather visible subtasks (1)' })).click()
    ;(await screen.findByRole('button', { name: 'Gather' })).click()

    expect(await screen.findByText('All visible subtasks are gathered')).toBeDefined()
    expect(Number(el('host-AB-2').style.order)).toBeLessThan(Number(el('host-AB-9').style.order))
    // Only the last column hides at first. Every column has the eye, so the user can hide and show there.
    ;(await rowButton('Hide subtasks')).click()
    await rowButton('Show subtasks')
    expect(el('host-AB-2').hasAttribute('data-jiragami-hidden')).toBe(true)
    ;(await rowButton('Show subtasks')).click()
    await rowButton('Hide subtasks')
  })

  it('offers the button again when Jira loads more cards into the open menu', async () => {
    // AB-3 is a subtask of AB-1 that comes into view later, away from its parent.
    document.querySelector('[role="list"]')!.insertAdjacentHTML('beforeend', card('AB-3'))

    expect(await screen.findByRole('button', { name: 'Gather visible subtasks (1)' })).toBeDefined()
    expect(screen.queryByText('All visible subtasks are gathered')).toBeNull()

    document.getElementById('host-AB-3')!.remove()
    expect(await screen.findByText('All visible subtasks are gathered')).toBeDefined()
  })

  it('hides the gathered subtasks of a column that the user picks, and stores that for the board', async () => {
    screen.getByRole('checkbox', { name: 'To Do' }).click()

    await rowButton('Show subtasks')
    expect(el('host-AB-2').hasAttribute('data-jiragami-hidden')).toBe(true)
    expect(await fake.chrome.storage.sync.get('hiddenColumns')).toEqual({
      hiddenColumns: { [`${HOST}/1`]: ['Done', 'To Do'] },
    })
  })

  it('shows every card in the order of Jira while the user drags', async () => {
    expect(el('host-AB-2').hasAttribute('data-jiragami-hidden')).toBe(true)

    el('AB-9')
      .querySelector('a')!
      .dispatchEvent(new Event('dragstart', { bubbles: true }))
    // The guard waits one task, so the layout does not change during `dragstart`.
    await waitFor(() => expect(el('host-AB-2').hasAttribute('data-jiragami-hidden')).toBe(false))
    expect(el('host-AB-2').style.order).toBe('')

    window.dispatchEvent(new Event('dragend'))
    expect(await rowButton('Gather subtasks')).toBeDefined()
  })

  it('gathers by itself after the user turns that on, once per card', async () => {
    const ranks = (): number => jira.mock.calls.filter(([, init]) => init?.method === 'PUT').length
    const before = ranks()

    // The menu is still open from the steps before.
    screen.getByRole('switch', { name: 'Auto-gather' }).click()
    await waitFor(() => expect(ranks()).toBe(before + 1), { timeout: 3000 })
    expect(await fake.chrome.storage.sync.get('autoGatherBoards')).toEqual({ autoGatherBoards: [`${HOST}/1`] })

    // A new card starts another run, which leaves the gathered one alone.
    document.querySelector('[role="list"]')!.insertAdjacentHTML('beforeend', card('AB-8'))
    await new Promise((resolve) => {
      setTimeout(resolve, 1000)
    })
    expect(ranks()).toBe(before + 1)

    screen.getByRole('switch', { name: 'Auto-gather' }).click()
    el('AB-9')
      .querySelector('a')!
      .dispatchEvent(new Event('dragstart', { bubbles: true }))
    await waitFor(() => expect(el('host-AB-2').style.order).toBe(''))
    window.dispatchEvent(new Event('dragend'))
    expect(await rowButton('Gather subtasks')).toBeDefined()
  })

  it('keeps watching the board after a run that failed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    vi.spyOn(document, 'querySelectorAll').mockImplementationOnce(() => {
      throw new Error('Broken page')
    })
    document.body.append(document.createElement('i'))
    await waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining('Jiragami'), expect.any(Error)))

    el('AB-1').querySelector('.panel')!.remove()
    expect(await rowButton('Gather subtasks')).toBeDefined()
  })

  it('leaves nothing on the page when the site is turned off', async () => {
    await fake.chrome.storage.sync.set({ disabledSites: [HOST] })

    await waitFor(() => expect(within(el('AB-1')).queryAllByRole('button')).toEqual([]))
    expect(screen.queryByRole('button', { name: MENU })).toBeNull()
    expect(document.querySelector('[role="list"]')!.outerHTML).not.toContain('jiragami')
  })

  it('stops and warns when another copy draws on the same page', async () => {
    await fake.chrome.storage.sync.set({ disabledSites: [] })
    await rowButton('Gather subtasks')

    // A released version writes this on every run and knows nothing about other copies.
    document.documentElement.dataset.jiragamiAdapter = 'board-2026-12'

    expect(await screen.findByRole('alert')).toBeDefined()
    await waitFor(() => expect(within(el('AB-1')).queryAllByRole('button')).toEqual([]))
    expect(screen.queryByRole('button', { name: MENU })).toBeNull()

    document.querySelector('[role="list"]')!.insertAdjacentHTML('beforeend', card('AB-7'))
    await new Promise((resolve) => {
      setTimeout(resolve, 100)
    })
    expect(within(el('AB-1')).queryAllByRole('button')).toEqual([])
  })
})
