import { FakeChrome, fakeChrome } from '@fluxuator/plugwright/testing'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { App } from 'popup/app'

const HOST = 'team.atlassian.net'
const GRANT = `https://${HOST}/*`

function open(init: { url?: string; sync?: Record<string, unknown>; grants?: string[] } = {}): FakeChrome {
  const tab = { id: 8, active: true, url: init.url ?? `https://${HOST}/jira/software/boards/1` } as chrome.tabs.Tab
  const fake = fakeChrome({ sync: init.sync ?? {}, grants: init.grants ?? [], tabs: [tab] })

  vi.stubGlobal('chrome', fake.chrome)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.stubGlobal('close', vi.fn())
  fake.spies.runtime.sendMessage.mockResolvedValue(true)
  render(<App />)

  return fake
}

const siteSwitch = (): Promise<HTMLInputElement> =>
  screen.findByRole('checkbox', { name: `Enable on this site: ${HOST}` })
const message = (enabled: boolean): unknown => ({ type: 'jiragami:set-site', host: HOST, tabId: 8, enabled })

describe('toolbar popup', () => {
  beforeEach(() => vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('is off on first use and invites the user to turn it on', async () => {
    open()
    expect((await siteSwitch()).checked).toBe(false)
    expect(screen.getByText(/Turn on Jiragami/)).toBeDefined()
    expect(screen.getByText(/Chrome will ask/)).toBeDefined()
  })

  it('names the switch in words and shows the host below them', async () => {
    open()
    await siteSwitch()
    expect(screen.getByText('Enable on this site')).toBeDefined()
    expect(screen.getByText(HOST)).toBeDefined()
  })

  it('asks for access in the click itself, and notes the site for the worker: the popup may close', async () => {
    const fake = open()
    const request = fake.spies.permissions.request.mockResolvedValue(true)

    fireEvent.click(await siteSwitch())
    expect(request).toHaveBeenCalledWith({ origins: [GRANT] })
    expect(fake.session.awaitingSite).toEqual({ host: HOST, tabId: 8 })
    await waitFor(() => expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith(message(true)))
  })

  it('stays off and says why when Chrome gives no access', async () => {
    const fake = open()

    fake.spies.permissions.request.mockResolvedValue(false)
    fireEvent.click(await siteSwitch())
    expect((await screen.findByRole('alert')).textContent).toContain('did not allow access')
    expect(fake.session.awaitingSite).toBeUndefined()
    expect(fake.spies.runtime.sendMessage).not.toHaveBeenCalled()
    expect((await siteSwitch()).checked).toBe(false)
  })

  it('turns an allowed site off and on again without a new question', async () => {
    const fake = open({ grants: [GRANT] })
    const toggle = await siteSwitch()

    expect(toggle.checked).toBe(true)
    fireEvent.click(toggle)
    await waitFor(() => expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith(message(false)))

    await fake.chrome.storage.sync.set({ disabledSites: [HOST] })
    await waitFor(async () => expect((await siteSwitch()).checked).toBe(false))
    fireEvent.click(await siteSwitch())
    await waitFor(() => expect(fake.spies.runtime.sendMessage).toHaveBeenLastCalledWith(message(true)))
    expect(fake.spies.permissions.request).not.toHaveBeenCalled()
  })

  it('shows the installed version and the source, without the author or a text that repeats the switch', async () => {
    open({ grants: [GRANT] })
    expect(await screen.findByText('v0.0.0')).toBeDefined()
    expect(screen.getByRole('link', { name: /source/i }).getAttribute('href')).toContain('Jiragami')
    expect(screen.queryByText('Andrii Shkodiak')).toBeNull()
    expect(screen.queryByText(/Turn on Jiragami|toolbar/)).toBeNull()
  })

  it('says when the change was not saved', async () => {
    const fake = open({ grants: [GRANT] })

    fake.spies.runtime.sendMessage.mockResolvedValue(false)
    fireEvent.click(await siteSwitch())
    expect((await screen.findByRole('alert')).textContent).toContain('could not save')
  })

  it('has no switch on a page that is not Jira, but still opens the settings', async () => {
    const fake = open({ url: 'https://example.com/' })

    expect(await screen.findByRole('heading', { name: 'Jira site not detected' })).toBeDefined()

    const link = screen.getByRole('link', { name: 'settings' })

    expect(link.parentElement?.textContent).toBe(
      'Open a Jira board on *.atlassian.net or add your Jira domain in settings.'
    )
    expect(screen.queryByRole('button', { name: 'Open settings' })).toBeNull()
    fireEvent.click(link)
    expect(fake.spies.runtime.openOptionsPage).toHaveBeenCalledOnce()
    fake.spies.runtime.openOptionsPage.mockClear()
    expect(screen.queryByRole('checkbox')).toBeNull()

    const gear = screen.getByRole('button', { name: 'Jiragami settings' })

    // Icon only: the name is for screen readers, the tooltip for the pointer.
    expect([gear.title, gear.textContent]).toStrictEqual(['Settings', ''])
    fireEvent.click(gear)
    expect(fake.spies.runtime.openOptionsPage).toHaveBeenCalled()
  })
})
