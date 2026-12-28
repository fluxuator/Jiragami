import { fakeChrome } from '@fluxuator/plugwright/testing'
import { DEFAULT_SETTINGS } from 'shared/settings'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  vi.doUnmock('background/icons')
  vi.doUnmock('background/availability')
  vi.doUnmock('background/tab-sync')
})

describe('the switch of the popup', () => {
  const HOST = 'team.atlassian.net'
  const ORIGIN = `https://${HOST}/*`

  async function start({ grants = [ORIGIN], running = false, session = {} } = {}) {
    const fake = fakeChrome({ sync: { disabledSites: [HOST] }, grants, session })
    const ping = vi.fn(() => (running ? Promise.resolve(true) : Promise.reject(new Error('No receiver'))))

    vi.doMock('background/icons', () => ({
      animator: { show: vi.fn(), forget: vi.fn(), remember: vi.fn(), repaint: vi.fn(), stateOf: vi.fn() },
      cueIcon: vi.fn(),
      setIconTheme: vi.fn(),
      showAvailableIcon: vi.fn(),
    }))
    vi.doMock('background/availability', () => ({ syncAvailability: vi.fn() }))
    vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null)

    const listener = { addListener: vi.fn() }
    const onAdded = { addListener: vi.fn() }
    const onMessage = { addListener: vi.fn() }
    const executeScript = vi.fn().mockResolvedValue([])
    const register = vi.fn().mockResolvedValue(undefined)

    vi.stubGlobal('chrome', {
      action: { onClicked: listener, setPopup: vi.fn().mockResolvedValue(undefined), disable: vi.fn() },
      permissions: {
        contains: fake.chrome.permissions.contains,
        getAll: () => Promise.resolve({ origins: [...fake.grants] }),
        onAdded,
        onRemoved: listener,
      },
      scripting: {
        getRegisteredContentScripts: vi.fn().mockResolvedValue([]),
        unregisterContentScripts: vi.fn(),
        registerContentScripts: register,
        executeScript,
      },
      storage: fake.chrome.storage,
      runtime: { onInstalled: listener, onStartup: listener, onMessage },
      tabs: { query: () => Promise.resolve([]), onUpdated: listener, onRemoved: listener, sendMessage: ping },
    })
    await import('background/index')

    const send = (message: unknown, sender: object = {}): Promise<unknown> =>
      new Promise((resolve) => {
        const kept = onMessage.addListener.mock.calls.map(([fn]) =>
          (fn as (...args: unknown[]) => unknown)(message, sender, resolve)
        )

        if (!kept.includes(true)) {
          resolve('ignored')
        }
      })

    return { fake, send, executeScript, register, added: onAdded.addListener.mock.calls[0]![0] as (p: object) => void }
  }

  const change = (enabled: boolean): unknown => ({ type: 'jiragami:set-site', host: HOST, tabId: 8, enabled })

  it('turns the site on, registers the script and starts it in the open tab', async () => {
    const { fake, send, executeScript, register } = await start()

    expect(await send(change(true))).toBe(true)
    expect(fake.sync.disabledSites).toEqual([])
    expect(register).toHaveBeenCalledWith([
      { id: 'jiragami', js: ['jira.js'], matches: [ORIGIN], runAt: 'document_idle' },
    ])
    expect(executeScript).toHaveBeenCalledWith({ target: { tabId: 8 }, files: ['jira.js'] })
  })

  it('does not start a second script in a tab that has one', async () => {
    const { send, executeScript } = await start({ running: true })

    expect(await send(change(true))).toBe(true)
    expect(executeScript).not.toHaveBeenCalled()
  })

  it('turns the site off and keeps the permission', async () => {
    const { fake, send } = await start()

    await send(change(true))
    expect(await send(change(false))).toBe(true)
    expect(fake.sync.disabledSites).toEqual([HOST])
    expect(fake.grants).toEqual([ORIGIN])
  })

  it('refuses a site without access, and a message from a web page', async () => {
    const { fake, send } = await start({ grants: [] })

    expect(await send(change(true))).toBe(false)
    expect(await send(change(true), { tab: { id: 8 }, url: `https://${HOST}/` })).toBe('ignored')
    expect(fake.sync.disabledSites).toEqual([HOST])
  })

  it('finishes the switch when Chrome closed the popup to ask for access', async () => {
    const { fake, added } = await start({ session: { awaitingSite: { host: HOST, tabId: 8 } } })

    added({ origins: [ORIGIN] })
    await vi.waitFor(() => expect(fake.sync.disabledSites).toEqual([]))
    expect(fake.session.awaitingSite).toBeUndefined()
  })
})

it('paints the cached state of a tab again when the page has loaded, since Chrome may have cleared its icon', async () => {
  let onUpdated: ((tabId: number, change: { status?: string; url?: string }, tab: chrome.tabs.Tab) => void) | undefined
  const listener = { addListener: vi.fn() }
  const animator = { show: vi.fn(), forget: vi.fn(), remember: vi.fn(), repaint: vi.fn(), stateOf: vi.fn() }

  vi.doMock('background/icons', () => ({
    animator,
    cueIcon: vi.fn(),
    setIconTheme: vi.fn(),
    showAvailableIcon: vi.fn(),
  }))

  const syncAvailability = vi.fn()
  const disable = vi.fn()
  let onInstalled: (() => void) | undefined

  vi.doMock('background/availability', () => ({ syncAvailability }))
  vi.doMock('background/tab-sync', () => ({ syncTabs: vi.fn() }))
  vi.stubGlobal('chrome', {
    action: { onClicked: listener, setPopup: vi.fn().mockResolvedValue(undefined), disable },
    permissions: {
      contains: vi.fn(),
      getAll: () => Promise.resolve({ origins: [] }),
      onAdded: listener,
      onRemoved: listener,
    },
    scripting: { getRegisteredContentScripts: vi.fn().mockResolvedValue([]) },
    storage: {
      sync: { get: () => Promise.resolve(DEFAULT_SETTINGS) },
      session: { get: () => Promise.resolve({}), set: vi.fn().mockResolvedValue(undefined) },
      onChanged: listener,
    },
    runtime: {
      onInstalled: { addListener: (fn: () => void) => (onInstalled = fn) },
      onStartup: listener,
      onMessage: listener,
    },
    tabs: {
      query: () => Promise.resolve([]),
      onUpdated: { addListener: (fn: typeof onUpdated) => (onUpdated = fn) },
      onRemoved: listener,
    },
  })
  await import('background/index')
  await vi.waitFor(() => expect(onUpdated).toBeDefined())
  onUpdated!(4, { status: 'complete' }, { id: 4, url: 'https://team.atlassian.net/jira' } as chrome.tabs.Tab)
  await vi.waitFor(() => expect(animator.repaint).toHaveBeenCalledWith(4))

  // A button that is off gets no click, so a page without Jira could not say why nothing happens.
  onInstalled!()
  await vi.waitFor(() => expect(syncAvailability).toHaveBeenCalled())
  expect(disable).not.toHaveBeenCalled()
})
