import { enabledPatterns, nextSiteSettings } from 'background/site-access'
import { DEFAULT_SETTINGS } from 'shared/settings'

describe('toolbar site access', () => {
  it('registers exact grants covered by an allowed wildcard without granting the wildcard', () => {
    expect(
      enabledPatterns(['*.atlassian.net'], [], ['https://team.atlassian.net/*', 'https://unrelated.example/*'])
    ).toEqual(['https://team.atlassian.net/*'])
    expect(
      enabledPatterns(['*.atlassian.net'], ['https://*.atlassian.net/*'], ['https://team.atlassian.net/*'])
    ).toEqual(['https://*.atlassian.net/*'])
  })

  it('sets exactly the state that the popup asks for', () => {
    const off = { ...DEFAULT_SETTINGS, domains: [], disabledSites: ['team.atlassian.net'] }
    const on = nextSiteSettings(off, 'team.atlassian.net', true)!

    expect([on.domains, on.disabledSites]).toEqual([['team.atlassian.net'], []])
    expect(nextSiteSettings(on, 'team.atlassian.net', true)?.disabledSites).toEqual([])
    expect(nextSiteSettings(on, 'team.atlassian.net', false)?.disabledSites).toEqual(['team.atlassian.net'])
    expect(nextSiteSettings(off, 'unknown.example.com', true)).toBeNull()
  })
})
