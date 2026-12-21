import { DEFAULT_SETTINGS, parseSettings } from 'shared/settings'

describe('parseSettings', () => {
  it('returns the defaults for empty storage', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps valid values', () => {
    expect(
      parseSettings({ enabled: false, collapseByDefault: false, domains: ['a.example.com'], iconTheme: 'mist' })
    ).toEqual({
      enabled: false,
      collapseByDefault: false,
      domains: ['a.example.com'],
      iconTheme: 'mist',
    })
  })

  it('drops invalid and duplicate domains and wrong types', () => {
    expect(
      parseSettings({ enabled: 'yes', domains: ['A.example.com', 'a.example.com', 'nope', 5], iconTheme: 'neon' })
    ).toEqual({
      ...DEFAULT_SETTINGS,
      domains: ['a.example.com'],
    })
  })
})
