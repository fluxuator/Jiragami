import { diagnostics } from 'options/diagnostics'
import { DEFAULT_SETTINGS, Settings } from 'shared/settings'

const settings: Settings = {
  ...DEFAULT_SETTINGS,
  domains: ['secret-team.atlassian.net', 'other.atlassian.net'],
  disabledSites: ['other.atlassian.net'],
  iconTheme: 'berry',
  titleTags: {
    ...DEFAULT_SETTINGS.titleTags,
    enabled: true,
    rules: [{ id: 'rule-1', prefix: 'PAYROLL', label: 'Secret label', icon: 'server', color: 'blue-3' }],
  },
}

const report = (): string =>
  diagnostics({
    settings,
    version: '1.2.3',
    userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0.6778.86 Safari/537.36',
    sitesWithoutAccess: 1,
    reducedMotion: true,
    darkMode: false,
    jira: [{ build: '100300', adapter: 'board-2026-12', api: 'search-jql', hosting: 'atlassian.net', language: 'en' }],
  })

describe(diagnostics, () => {
  it('reports the version, the browser and the settings that help to find a fault', () => {
    expect(JSON.parse(report())).toEqual({
      extension: 'Jiragami',
      version: '1.2.3',
      chrome: '131',
      sites: { count: 2, disabled: 1, withoutAccess: 1 },
      settings: {
        iconTheme: 'berry',
        animateIcon: true,
        statusChanges: false,
        appearance: 'system',
      },
      titlePrefixes: {
        enabled: true,
        showIcons: true,
        display: 'auto',
        detection: 'brackets',
        unknown: 'neutral',
        removePrefixes: true,
        rules: 1,
      },
      page: { reducedMotion: true, darkMode: false },
      jira: [
        { build: '100300', adapter: 'board-2026-12', api: 'search-jql', hosting: 'atlassian.net', language: 'en' },
      ],
    })
  })

  it('leaves out site addresses, board names and scope names', () => {
    const text = report()

    for (const secret of ['secret-team', 'other.atlassian', 'SECRET', 'boards/7', 'PAYROLL', 'Macintosh']) {
      expect(text).not.toContain(secret)
    }
  })
})
