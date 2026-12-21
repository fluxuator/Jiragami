import { iconState, parseTabRecords } from 'background/tab-state'
import { DEFAULT_SETTINGS, Settings } from 'shared/settings'

const settings = (patch: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  domains: ['a.atlassian.net', 'b.atlassian.net'],
  ...patch,
})

describe('iconState', () => {
  it('is active on a configured site with a board', () => {
    expect(iconState(settings(), { host: 'a.atlassian.net', found: true, reducedMotion: false })).toBe('active')
  })

  it('is inactive on a configured site without a board, and on a tab that never reported', () => {
    expect(iconState(settings(), { host: 'a.atlassian.net', found: false, reducedMotion: false })).toBe('inactive')
    expect(iconState(settings(), undefined)).toBe('inactive')
  })

  it('is disabled on every page of a disabled site, with or without a board', () => {
    const off = settings({ disabledSites: ['a.atlassian.net'] })

    expect(iconState(off, { host: 'a.atlassian.net', found: true, reducedMotion: false })).toBe('disabled')
    expect(iconState(off, { host: 'a.atlassian.net', found: false, reducedMotion: false })).toBe('disabled')
  })

  it('does not disable other sites', () => {
    const off = settings({ disabledSites: ['a.atlassian.net'] })

    expect(iconState(off, { host: 'b.atlassian.net', found: true, reducedMotion: false })).toBe('active')
  })

  it('treats every host under a listed wildcard as configured', () => {
    const wide = settings({ domains: ['*.atlassian.net'] })

    expect(iconState(wide, { host: 'team.atlassian.net', found: true, reducedMotion: false })).toBe('active')
    expect(
      iconState(settings({ domains: ['*.atlassian.net'], disabledSites: ['*.atlassian.net'] }), {
        host: 'team.atlassian.net',
        found: true,
        reducedMotion: false,
      })
    ).toBe('disabled')
  })

  it('is inactive, never disabled, on a site that is not configured', () => {
    const off = settings({ domains: ['b.atlassian.net'], disabledSites: ['a.atlassian.net'] })

    expect(iconState(off, { host: 'a.atlassian.net', found: true, reducedMotion: false })).toBe('inactive')
  })
})

describe('parseTabRecords', () => {
  it('keeps valid records and drops garbage', () => {
    expect(
      parseTabRecords({
        '1': { host: 'a', found: true, reducedMotion: false },
        '2': { host: 'b' },
        x: { host: 'c', found: true, reducedMotion: true },
      })
    ).toEqual(new Map([[1, { host: 'a', found: true, reducedMotion: false }]]))
    expect(parseTabRecords(undefined)).toEqual(new Map())
  })
})
