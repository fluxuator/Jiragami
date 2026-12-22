import { DEFAULT_SETTINGS } from 'shared/settings'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  vi.doUnmock('background/icons')
  vi.doUnmock('background/availability')
  vi.doUnmock('background/tab-sync')
})

it('requests the current site from the click and injects the content script after access is granted', async () => {
  let click: ((tab: chrome.tabs.Tab) => void) | undefined
  const origins: string[] = []
  let settings = { ...DEFAULT_SETTINGS, domains: ['*.atlassian.net'], disabledSites: ['team.atlassian.net'] }
  const request = vi.fn(({ origins: requested }: { origins: string[] }) => {
    origins.push(...requested)

    return Promise.resolve(true)
  })
  const executeScript = vi.fn().mockResolvedValue([])
  const register = vi.fn().mockResolvedValue(undefined)
  const listener = { addListener: vi.fn() }
  const animator = { show: vi.fn(), forget: vi.fn(), remember: vi.fn(), repaint: vi.fn(), stateOf: vi.fn() }

  vi.doMock('background/icons', () => ({
    animator,
    setAvailableIcon: vi.fn().mockResolvedValue(undefined),
    setIconTheme: vi.fn(),
    showAvailableIcon: vi.fn(),
  }))
  vi.doMock('background/availability', () => ({ syncAvailability: vi.fn() }))
  vi.doMock('background/tab-sync', () => ({ syncTabs: vi.fn() }))
  vi.stubGlobal('chrome', {
    action: {
      onClicked: {
        addListener: (fn: typeof click) => {
          click = fn
        },
      },
      disable: vi.fn(),
    },
    permissions: {
      contains: ({ origins: requested }: { origins: string[] }) =>
        Promise.resolve(requested.every((item) => origins.includes(item))),
      getAll: () => Promise.resolve({ origins: [...origins] }),
      request,
      remove: vi.fn().mockResolvedValue(true),
      onAdded: listener,
      onRemoved: listener,
    },
    scripting: {
      getRegisteredContentScripts: vi.fn().mockResolvedValue([]),
      unregisterContentScripts: vi.fn().mockResolvedValue(undefined),
      registerContentScripts: register,
      executeScript,
    },
    storage: {
      sync: {
        get: () => Promise.resolve(settings),
        set: (patch: Partial<typeof settings>) => {
          settings = { ...settings, ...patch }

          return Promise.resolve()
        },
      },
      session: { get: () => Promise.resolve({}), set: vi.fn().mockResolvedValue(undefined) },
      onChanged: listener,
    },
    runtime: { onInstalled: listener, onStartup: listener, onMessage: listener, openOptionsPage: vi.fn() },
    tabs: { onUpdated: listener, onRemoved: listener },
  })
  await import('background/index')
  await vi.waitFor(() => expect(click).toBeDefined())
  click!({ id: 8, active: true, url: 'https://team.atlassian.net/jira/software/boards/1' } as chrome.tabs.Tab)
  expect(request).toHaveBeenCalledWith({ origins: ['https://team.atlassian.net/*'] })
  await vi.waitFor(() => expect(executeScript).toHaveBeenCalledWith({ target: { tabId: 8 }, files: ['content.js'] }))
  expect(settings.disabledSites).toEqual([])
  expect(register).toHaveBeenCalledWith([
    { id: 'jiragami', js: ['content.js'], matches: ['https://team.atlassian.net/*'], runAt: 'document_idle' },
  ])
  expect(chrome.runtime.openOptionsPage).not.toHaveBeenCalled()
})

it('paints the cached state of a tab again when the page has loaded, since Chrome may have cleared its icon', async () => {
  let onUpdated: ((tabId: number, change: { status?: string; url?: string }, tab: chrome.tabs.Tab) => void) | undefined
  const listener = { addListener: vi.fn() }
  const animator = { show: vi.fn(), forget: vi.fn(), remember: vi.fn(), repaint: vi.fn(), stateOf: vi.fn() }

  vi.doMock('background/icons', () => ({
    animator,
    setAvailableIcon: vi.fn().mockResolvedValue(undefined),
    setIconTheme: vi.fn(),
    showAvailableIcon: vi.fn(),
  }))
  vi.doMock('background/availability', () => ({ syncAvailability: vi.fn() }))
  vi.doMock('background/tab-sync', () => ({ syncTabs: vi.fn() }))
  vi.stubGlobal('chrome', {
    action: { onClicked: listener, disable: vi.fn() },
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
    runtime: { onInstalled: listener, onStartup: listener, onMessage: listener },
    tabs: {
      onUpdated: { addListener: (fn: typeof onUpdated) => (onUpdated = fn) },
      onRemoved: listener,
    },
  })
  await import('background/index')
  await vi.waitFor(() => expect(onUpdated).toBeDefined())
  onUpdated!(4, { status: 'complete' }, { id: 4, url: 'https://team.atlassian.net/jira' } as chrome.tabs.Tab)
  await vi.waitFor(() => expect(animator.repaint).toHaveBeenCalledWith(4))
})
