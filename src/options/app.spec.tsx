import { fakeChrome } from '@fluxuator/plugwright/testing'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { App } from 'options/app'

const rule = { id: 'r1', prefix: 'API', label: '', icon: 'none', color: 'neutral' }

const setUp = (sync: Record<string, unknown> = {}): ReturnType<typeof fakeChrome> => {
  const fake = fakeChrome({
    sync: { domains: ['a.atlassian.net'], titleTags: { enabled: true, rules: [rule] }, ...sync },
    grants: ['https://a.atlassian.net/*'],
  })

  vi.stubGlobal('chrome', fake.chrome)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  render(<App />)

  return fake
}

describe('settings page', () => {
  beforeEach(() => vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null))

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('turns a site off and keeps it in the list', async () => {
    const fake = setUp()

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Enable Jiragami on a.atlassian.net' }))

    await waitFor(() => expect(fake.sync.disabledSites).toStrictEqual(['a.atlassian.net']))
    expect(await screen.findByText('Disabled')).toBeDefined()
  })

  it('does not add a site when Chrome refuses access', async () => {
    const fake = setUp()

    fake.spies.permissions.request.mockResolvedValue(false)
    await screen.findByText('a.atlassian.net')
    fireEvent.input(screen.getByRole('textbox', { name: 'Jira site' }), { target: { value: 'b.atlassian.net' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add site' }))

    expect(await screen.findByText(/Chrome did not allow access/)).toBeDefined()
    expect(fake.sync.domains).toStrictEqual(['a.atlassian.net'])
  })

  it('does not save a duplicate prefix', async () => {
    const fake = setUp({
      titleTags: { enabled: true, rules: [rule, { ...rule, id: 'r2', prefix: 'UI' }] },
    })
    const second = await screen.findByRole('textbox', { name: 'Prefix of rule 2' })

    fireEvent.input(second, { target: { value: 'api' } })

    expect(second.getAttribute('aria-invalid')).toBe('true')
    fireEvent.blur(second)
    expect((second as HTMLInputElement).value).toBe('UI')
    expect((fake.sync.titleTags as { rules: unknown[] }).rules).toHaveLength(2)
  })

  it('removes a prefix rule and saves', async () => {
    const fake = setUp()

    fireEvent.click(await screen.findByRole('button', { name: 'Remove rule API' }))

    await waitFor(() => expect((fake.sync.titleTags as { rules: unknown[] }).rules).toStrictEqual([]))
  })

  it('applies the appearance from synced settings', async () => {
    setUp({ appearance: 'dark' })

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
  })
})

describe('support links', () => {
  beforeEach(() => vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null))

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('offers the issue tracker and an email to the author', async () => {
    setUp()

    const issue = await screen.findByRole('link', { name: /Report an issue/ })

    expect(issue.getAttribute('href')).toBe('https://github.com/fluxuator/Jiragami/issues/new')
    expect(screen.getByRole('link', { name: /Contact support/ }).getAttribute('href')).toMatch(/^mailto:/)
  })
})
