import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Chrome accepts up to four dot-separated integers, each 0 to 65535, and no prerelease suffix. */
export const isChromeVersion = (value: string): boolean =>
  /^\d+(\.\d+){0,3}$/.test(value) && value.split('.').every((part) => Number(part) <= 65535)

/**
 * The version of the next local build: `<manifest version>.<n>`. The counter `n` is kept in `.dev-build-number`.
 * A missing or broken counter file starts at 1. Chrome shows the new version, so you see that a reload took effect.
 */
export function nextDevVersion(root: string): string {
  const base = (JSON.parse(readFileSync(join(root, 'public/manifest.json'), 'utf8')) as { version: string }).version
  const counter = join(root, '.dev-build-number')
  const previous = existsSync(counter) ? Number(readFileSync(counter, 'utf8').trim()) : 0
  const next = (Number.isInteger(previous) && previous > 0 ? previous : 0) + 1

  writeFileSync(counter, `${next}\n`)

  return `${base}.${next}`
}
