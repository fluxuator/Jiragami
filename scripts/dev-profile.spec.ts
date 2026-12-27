import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { loadDevProfile, parseDevProfile } from './dev-profile.ts'

const profile = {
  titlePrefixes: {
    version: 2,
    enabled: true,
    showIcons: true,
    display: 'auto',
    detection: 'brackets',
    format: ['[]'],
    groupNames: ['Applications', 'Areas'],
    regex: '^\\[([^\\[\\]]+)\\]',
    unknown: 'neutral',
    removePrefixes: true,
    rules: [{ id: 'profile-be', prefix: 'BE', label: 'Backend', icon: 'server', color: '#bfdbfe' }],
  },
}

const withRoot = (run: (root: string) => void): void => {
  const root = mkdtempSync(join(tmpdir(), 'jiragami-profile-'))

  try {
    run(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

describe('development profile', () => {
  it('returns null when the profile file is missing', () => {
    withRoot((root) => {
      expect(loadDevProfile(root)).toBeNull()
    })
  })

  it('reads and validates a profile file', () => {
    withRoot((root) => {
      const dir = join(root, 'config')

      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'settings.local.json'), JSON.stringify(profile))
      expect(loadDevProfile(root)).toEqual(profile)
    })
  })

  it.each([
    ['not an object', []],
    ['missing titlePrefixes', {}],
    ['bad version', { titlePrefixes: { ...profile.titlePrefixes, version: 1 } }],
    ['bad display', { titlePrefixes: { ...profile.titlePrefixes, display: 'wide' } }],
    ['bad detection', { titlePrefixes: { ...profile.titlePrefixes, detection: 'custom' } }],
    ['bad unknown', { titlePrefixes: { ...profile.titlePrefixes, unknown: 'hide' } }],
    [
      'bad rule icon',
      { titlePrefixes: { ...profile.titlePrefixes, rules: [{ ...profile.titlePrefixes.rules[0], icon: 'nope' }] } },
    ],
    [
      'bad rule color',
      { titlePrefixes: { ...profile.titlePrefixes, rules: [{ ...profile.titlePrefixes.rules[0], color: 'crimson' }] } },
    ],
    [
      'duplicate rule prefix',
      {
        titlePrefixes: {
          ...profile.titlePrefixes,
          rules: [profile.titlePrefixes.rules[0], { ...profile.titlePrefixes.rules[0], id: 'other', prefix: ' be ' }],
        },
      },
    ],
    [
      'duplicate rule id',
      {
        titlePrefixes: {
          ...profile.titlePrefixes,
          rules: [profile.titlePrefixes.rules[0], { ...profile.titlePrefixes.rules[0], prefix: 'FE' }],
        },
      },
    ],
    ['bad regex type', { titlePrefixes: { ...profile.titlePrefixes, regex: 4 } }],
    ['bad regex syntax', { titlePrefixes: { ...profile.titlePrefixes, regex: '([' } }],
    ['regex without capture group', { titlePrefixes: { ...profile.titlePrefixes, regex: '^\\[[^\\]]+\\]' } }],
    ['regex with a lookahead', { titlePrefixes: { ...profile.titlePrefixes, regex: '^([a-z]+)(?=:)' } }],
  ])('rejects %s', (_name, value) => {
    expect(() => parseDevProfile(value)).toThrow(/config\/settings\.local\.json/)
  })
})
