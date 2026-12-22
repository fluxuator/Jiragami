import { beginAccess, enabledPatterns, nextSiteSettings } from 'background/site-access'
import { DEFAULT_SETTINGS } from 'shared/settings'

afterEach(() => vi.unstubAllGlobals())

describe('toolbar site access', () => {
  it('starts the Chrome permission request synchronously in the click gesture', async () => {
    const calls: string[] = []

    vi.stubGlobal('chrome', {
      permissions: {
        contains: () => {
          calls.push('contains')

          return Promise.resolve(false)
        },
        request: () => {
          calls.push('request')

          return Promise.resolve(true)
        },
        getAll: () => Promise.resolve({ origins: [] }),
      },
    })

    const pending = beginAccess('team.atlassian.net')

    expect(calls).toEqual(['contains', 'request'])
    expect(await pending).toEqual({ hadAccess: false, granted: true })
  })

  it('does not request access again when a known wildcard already covers the host', async () => {
    const request = vi.fn()

    vi.stubGlobal('chrome', { permissions: { request } })
    expect(await beginAccess('team.atlassian.net', ['https://*.atlassian.net/*'])).toEqual({
      hadAccess: true,
      granted: true,
    })
    expect(request).not.toHaveBeenCalled()
  })

  it('removes the redundant narrow grant added when a wildcard already covered the site', async () => {
    const remove = vi.fn().mockResolvedValue(true)

    vi.stubGlobal('chrome', {
      permissions: {
        contains: () => Promise.resolve(true),
        getAll: () => Promise.resolve({ origins: ['https://*.atlassian.net/*'] }),
        request: () => Promise.resolve(true),
        remove,
      },
    })
    expect(await beginAccess('team.atlassian.net')).toEqual({ hadAccess: true, granted: true })
    expect(remove).toHaveBeenCalledWith({ origins: ['https://team.atlassian.net/*'] })
  })

  it('keeps an existing exact grant and does not change denied permissions', async () => {
    const remove = vi.fn().mockResolvedValue(true)
    const request = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false)

    vi.stubGlobal('chrome', {
      permissions: {
        contains: () => Promise.resolve(true),
        getAll: () => Promise.resolve({ origins: ['https://team.atlassian.net/*'] }),
        request,
        remove,
      },
    })
    expect(await beginAccess('team.atlassian.net')).toEqual({ hadAccess: true, granted: true })
    expect(await beginAccess('team.atlassian.net')).toEqual({ hadAccess: true, granted: false })
    expect(remove).not.toHaveBeenCalled()
  })

  it('registers exact grants covered by an allowed wildcard without granting the wildcard', () => {
    expect(
      enabledPatterns(['*.atlassian.net'], [], ['https://team.atlassian.net/*', 'https://unrelated.example/*'])
    ).toEqual(['https://team.atlassian.net/*'])
    expect(
      enabledPatterns(['*.atlassian.net'], ['https://*.atlassian.net/*'], ['https://team.atlassian.net/*'])
    ).toEqual(['https://*.atlassian.net/*'])
  })

  it('enables a newly granted cloud site and toggles an already granted site', () => {
    const settings = { ...DEFAULT_SETTINGS, domains: [], disabledSites: ['team.atlassian.net'] }
    const added = nextSiteSettings(settings, 'team.atlassian.net', false)!

    expect(added.domains).toEqual(['team.atlassian.net'])
    expect(added.disabledSites).toEqual([])
    expect(nextSiteSettings({ ...settings, disabledSites: [] }, 'team.atlassian.net', true)?.disabledSites).toEqual([])
    expect(
      nextSiteSettings({ ...settings, domains: ['team.atlassian.net'], disabledSites: [] }, 'team.atlassian.net', true)
        ?.disabledSites
    ).toEqual(['team.atlassian.net'])
    expect(nextSiteSettings(settings, 'unknown.example.com', false)).toBeNull()
  })
})
