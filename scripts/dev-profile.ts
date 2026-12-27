import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseTitleTagFile } from '../src/shared/title-prefix-file.ts'
import { TitleTagSettings } from '../src/shared/title-prefix-types.ts'

export interface DevProfile {
  titlePrefixes: TitleTagSettings
}

const fail = (message: string): never => {
  throw new Error(`config/settings.local.json: ${message}`)
}

/** Validates the shape of the local development profile. Invalid profiles stop a development build. */
export function parseDevProfile(raw: unknown): DevProfile {
  try {
    return { titlePrefixes: parseTitleTagFile(raw) }
  } catch (error) {
    return fail((error as Error).message)
  }
}

/** Loads `config/settings.local.json` when it exists. A missing file is normal and returns null. */
export function loadDevProfile(root: string): DevProfile | null {
  const path = join(root, 'config', 'settings.local.json')

  if (!existsSync(path)) {
    return null
  }

  let raw: unknown

  try {
    raw = JSON.parse(readFileSync(path, 'utf8')) as unknown
  } catch {
    return fail('the file is not valid JSON')
  }

  return parseDevProfile(raw)
}
