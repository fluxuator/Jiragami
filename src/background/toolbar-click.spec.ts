import { FakeChrome, fakeChrome } from '@fluxuator/plugwright/testing'
import { createToolbarClick, POPUP } from 'background/toolbar-click'
import { DEFAULT_SETTINGS } from 'shared/settings'

const HOST = 'team.atlassian.net'
const GRANT = `https://${HOST}/*`
const BOARD = `https://${HOST}/jira/software/boards/1`

function setup({ grants = [] as string[], tabs = [] as { id: number; url?: string }[] } = {}) {
  const fake: FakeChrome = fakeChrome({ grants })
  const setPopup = vi.fn().mockResolvedValue(undefined)
  const openPopup = vi.fn().mockResolvedValue(undefined)
  const enable = vi.fn().mockResolvedValue(true)

  vi.stubGlobal('chrome', {
    ...fake.chrome,
    action: { setPopup, openPopup },
    tabs: { query: () => Promise.resolve(tabs) },
  })

  const toolbar = createToolbarClick({ settings: () => DEFAULT_SETTINGS, enable })

  return { fake, setPopup, openPopup, enable, toolbar, request: fake.spies.permissions.request }
}

const click = (url: string | undefined): chrome.tabs.Tab => ({ id: 8, active: true, url }) as chrome.tabs.Tab

describe('a click on the toolbar button without a popup', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks for a new site in the click itself, turns it on, and gives the tab its popup', async () => {
    const { toolbar, request, enable, setPopup, openPopup, fake } = setup()

    request.mockResolvedValue(true)

    const done = toolbar.click(click(BOARD))

    expect(request).toHaveBeenCalledWith({ origins: [GRANT] })
    expect(fake.session.awaitingSite).toEqual({ host: HOST, tabId: 8 })
    await done
    expect(enable).toHaveBeenCalledWith({ host: HOST, tabId: 8 })
    expect(setPopup).toHaveBeenCalledWith({ tabId: 8, popup: POPUP })
    expect(openPopup).not.toHaveBeenCalled()
    expect(fake.session.awaitingSite).toBeUndefined()
  })

  it('adds nothing when the user refuses, so the next click asks again', async () => {
    const { toolbar, request, enable, setPopup, fake } = setup()

    request.mockResolvedValue(false)
    await toolbar.click(click(BOARD))
    expect(enable).not.toHaveBeenCalled()
    expect(setPopup).not.toHaveBeenCalled()
    expect(fake.session.awaitingSite).toBeUndefined()
  })

  it.each(['https://example.com/', 'chrome://extensions', undefined])(
    'never asks for %s: the popup opens and says what to do',
    async (url) => {
      const { toolbar, request, enable, openPopup } = setup()

      await toolbar.click(click(url))
      expect(request).not.toHaveBeenCalled()
      expect(enable).not.toHaveBeenCalled()
      expect(openPopup).toHaveBeenCalled()
    }
  )

  it('opens the popup for a site that has access already, and does not change its state', async () => {
    const { toolbar, request, enable, openPopup } = setup({ grants: [GRANT] })

    request.mockResolvedValue(true)
    await toolbar.click(click(BOARD))
    expect(enable).not.toHaveBeenCalled()
    expect(openPopup).toHaveBeenCalled()
  })

  it('opens the popup when Chrome cannot ask, and the settings when it cannot open the popup', async () => {
    const { toolbar, request, openPopup, fake } = setup()

    request.mockRejectedValue(new Error('No user gesture'))
    openPopup.mockRejectedValue(new Error('Too old'))
    await toolbar.click(click(BOARD))
    expect(openPopup).toHaveBeenCalled()
    expect(fake.spies.runtime.openOptionsPage).toHaveBeenCalled()
  })
})

describe('the popup of each tab', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is set only where the site has access', async () => {
    const { toolbar, setPopup } = setup({ grants: [GRANT], tabs: [{ id: 1, url: BOARD }, { id: 2 }] })

    await toolbar.syncAll()
    expect(setPopup).toHaveBeenCalledTimes(2)
    expect(setPopup).toHaveBeenCalledWith({ tabId: 1, popup: POPUP })
    expect(setPopup).toHaveBeenCalledWith({ tabId: 2, popup: '' })
  })
})
