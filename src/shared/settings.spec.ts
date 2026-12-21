import { DEFAULT_SETTINGS, groupingFor, isSiteEnabled, parseSettings, withSite } from 'shared/settings'
import { DEFAULT_TITLE_TAGS } from 'shared/title-tags'

describe('parseSettings', () => {
  it('returns the defaults for empty storage', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS)
  })

  it('has the documented defaults', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      // Every Jira Cloud site is listed, but Chrome grants access to it only after one click on the options page.
      domains: ['*.atlassian.net'],
      disabledSites: [],
      // Read-only by default: no Jira write without an explicit opt-in.
      statusChanges: false,
      animateIcon: true,
      grouping: 'auto',
      titleTags: DEFAULT_TITLE_TAGS,
      iconTheme: 'blue',
      appearance: 'system',
    })
  })

  it('keeps the settings of an older version and fills in the new ones', () => {
    const settings = parseSettings({ domains: ['a.example.com'], iconTheme: 'graphite', animateIcon: false })

    expect(settings).toMatchObject({ domains: ['a.example.com'], iconTheme: 'graphite', animateIcon: false })
    expect(settings.appearance).toBe('system')
  })

  it('keeps a saved Mist, and reads the appearance of the settings page', () => {
    expect(parseSettings({ iconTheme: 'mist', appearance: 'dark' })).toMatchObject({
      iconTheme: 'mist',
      appearance: 'dark',
    })
    expect(parseSettings({ iconTheme: 'pink', appearance: 'sepia' })).toMatchObject({
      iconTheme: 'blue',
      appearance: 'system',
    })
  })

  it('keeps valid values', () => {
    expect(
      parseSettings({
        disabledSites: ['a.example.com'],
        domains: ['a.example.com'],
        iconTheme: 'mist',
        animateIcon: false,
        statusChanges: true,
        grouping: 'parent',
        boardGrouping: { 'a.example.com/board/1': 'column' },
      })
    ).toEqual({
      ...DEFAULT_SETTINGS,
      disabledSites: ['a.example.com'],
      domains: ['a.example.com'],
      iconTheme: 'mist',
      animateIcon: false,
      statusChanges: true,
      grouping: 'parent',
      boardGrouping: { 'a.example.com/board/1': 'column' },
    })
  })

  it('drops invalid and duplicate domains and wrong types', () => {
    expect(
      parseSettings({
        disabledSites: ['nope', 'B.example.com', 3],
        domains: ['A.example.com', 'a.example.com', 'nope', 5],
        iconTheme: 'neon',
        grouping: 'tree',
        boardGrouping: { a: 'column', b: 'tree' },
      })
    ).toEqual({
      ...DEFAULT_SETTINGS,
      domains: ['a.example.com'],
      disabledSites: ['b.example.com'],
      boardGrouping: { a: 'column' },
    })
  })
})

describe('groupingFor', () => {
  it('uses Within column on a board and Under parent on a flat list by default', () => {
    expect(groupingFor(DEFAULT_SETTINGS, 'x', true)).toBe('column')
    expect(groupingFor(DEFAULT_SETTINGS, 'x', false)).toBe('parent')
  })

  it('lets the general choice and then the choice for one view win', () => {
    const settings = { ...DEFAULT_SETTINGS, grouping: 'parent' as const, boardGrouping: { x: 'column' as const } }

    expect(groupingFor(settings, 'y', true)).toBe('parent')
    expect(groupingFor(settings, 'x', false)).toBe('column')
  })
})

describe('sites', () => {
  it('is enabled on every site by default', () => {
    expect(isSiteEnabled(DEFAULT_SETTINGS, 'a.example.com')).toBe(true)
  })

  it('turns every host under a wildcard entry off with one switch, and on again', () => {
    const off = withSite(['b.example.com'], '*.example.com', false)

    expect(off).toEqual(['b.example.com', '*.example.com'])
    expect(isSiteEnabled({ ...DEFAULT_SETTINGS, disabledSites: off }, 'team.example.com')).toBe(false)
    expect(isSiteEnabled({ ...DEFAULT_SETTINGS, disabledSites: off }, 'example.com')).toBe(true)
    expect(withSite(off, '*.example.com', true)).toEqual(['b.example.com'])
  })

  it('turns one host back on by lifting the wildcard that covers it, and leaves other hosts alone', () => {
    const off = withSite(['*.example.com'], 'team.example.com', true)

    expect(off).toEqual([])
    expect(withSite(['*.example.com', 'x.example.com'], 'a.example.com', false)).toEqual([
      '*.example.com',
      'x.example.com',
      'a.example.com',
    ])
  })

  it('disables and enables one site without touching the others', () => {
    const off = withSite(['b.example.com'], 'a.example.com', false)

    expect(off).toEqual(['b.example.com', 'a.example.com'])
    expect(isSiteEnabled({ ...DEFAULT_SETTINGS, disabledSites: off }, 'a.example.com')).toBe(false)
    expect(isSiteEnabled({ ...DEFAULT_SETTINGS, disabledSites: off }, 'b.example.com')).toBe(false)
    expect(withSite(off, 'a.example.com', true)).toEqual(['b.example.com'])
    expect(withSite(off, 'a.example.com', false)).toEqual(off)
  })
})
