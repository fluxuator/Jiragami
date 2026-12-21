import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { isChromeVersion, nextDevVersion } from './dev-version.ts'

describe('isChromeVersion', () => {
  it('accepts up to four integers of at most 65535', () => {
    expect(isChromeVersion('1')).toBe(true)
    expect(isChromeVersion('0.3.0.12')).toBe(true)
    expect(isChromeVersion('1.2.3.65535')).toBe(true)
  })

  it('rejects a prerelease suffix, too many parts and numbers that are too big', () => {
    expect(isChromeVersion('1.2.3-beta.1')).toBe(false)
    expect(isChromeVersion('1.2.3.4.5')).toBe(false)
    expect(isChromeVersion('1.65536')).toBe(false)
    expect(isChromeVersion('')).toBe(false)
  })
})

describe('nextDevVersion', () => {
  let root = ''

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'dev-version-'))
    mkdirSync(join(root, 'public'))
    writeFileSync(join(root, 'public/manifest.json'), JSON.stringify({ version: '0.3.0' }))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('numbers each build after the manifest version, starting at 1', () => {
    expect(nextDevVersion(root)).toBe('0.3.0.1')
    expect(nextDevVersion(root)).toBe('0.3.0.2')
    expect(readFileSync(join(root, '.dev-build-number'), 'utf8').trim()).toBe('2')
  })

  it('starts again at 1 when the counter file is broken', () => {
    writeFileSync(join(root, '.dev-build-number'), 'banana')
    expect(nextDevVersion(root)).toBe('0.3.0.1')
  })
})
