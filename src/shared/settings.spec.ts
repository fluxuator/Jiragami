import { DEFAULT_SETTINGS, isSiteEnabled, loadSettings, parseSettings, withSite } from 'shared/settings'
import { DEFAULT_TITLE_TAGS } from 'shared/title-prefixes'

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

  it('keeps the hidden columns of each board and drops broken entries', () => {
    const hiddenColumns = { 'a.example.com/1': ['Done'], 'a.example.com/2': [], bad: 'Done', worse: [1] }

    expect(parseSettings({ hiddenColumns }).hiddenColumns).toEqual({
      'a.example.com/1': ['Done'],
      'a.example.com/2': [],
    })
    expect(parseSettings({ hiddenColumns: 'x' }).hiddenColumns).toEqual({})
  })

  it('gathers by itself only on the boards that the user chose', () => {
    expect(parseSettings({}).autoGatherBoards).toEqual([])
    expect(parseSettings({ autoGatherBoards: ['a.example.com/1'] }).autoGatherBoards).toEqual(['a.example.com/1'])
    expect(parseSettings({ autoGatherBoards: ['a', 1] }).autoGatherBoards).toEqual([])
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
      })
    ).toEqual({
      ...DEFAULT_SETTINGS,
      disabledSites: ['a.example.com'],
      domains: ['a.example.com'],
      iconTheme: 'mist',
      animateIcon: false,
      statusChanges: true,
    })
  })

  it('drops invalid and duplicate domains and wrong types', () => {
    expect(
      parseSettings({
        disabledSites: ['nope', 'B.example.com', 3],
        domains: ['A.example.com', 'a.example.com', 'nope', 5],
        iconTheme: 'neon',
      })
    ).toEqual({
      ...DEFAULT_SETTINGS,
      domains: ['a.example.com'],
      disabledSites: ['b.example.com'],
    })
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

describe('loadSettings dev profile seeds', () => {
  const profile = {
    titlePrefixes: {
      ...DEFAULT_TITLE_TAGS,
      enabled: true,
      rules: [{ id: 'profile-be', prefix: 'BE', label: '', icon: 'server', color: 'blue' }],
    },
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function storage(raw: Record<string, unknown>): { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn> } {
    const sync = {
      get: vi.fn(() => Promise.resolve(raw)),
      set: vi.fn(() => Promise.resolve()),
    }

    vi.stubGlobal('chrome', { storage: { sync } })

    return sync
  }

  it('loads a development profile only when storage has no title tags', async () => {
    vi.stubGlobal('JIRAGAMI_DEV_PROFILE', profile)

    const sync = storage({ appearance: 'dark' })

    const settings = await loadSettings()

    expect(settings.titleTags.rules).toHaveLength(1)
    expect(settings.titleTags.enabled).toBe(true)
    expect(settings.appearance).toBe('dark')
    expect(sync.set).toHaveBeenCalledWith({ titleTags: settings.titleTags })
  })

  it('keeps user edits when storage already has title tags', async () => {
    vi.stubGlobal('JIRAGAMI_DEV_PROFILE', profile)

    const edited = { ...DEFAULT_TITLE_TAGS, enabled: false, rules: [] }
    const sync = storage({ titleTags: edited })

    const settings = await loadSettings()

    expect(settings.titleTags).toEqual(edited)
    expect(sync.set).not.toHaveBeenCalled()
  })

  it('uses production defaults when this build has no dev profile', async () => {
    vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null)

    const sync = storage({})

    const settings = await loadSettings()

    expect(settings.titleTags).toEqual(DEFAULT_TITLE_TAGS)
    expect(sync.set).not.toHaveBeenCalled()
  })
})
