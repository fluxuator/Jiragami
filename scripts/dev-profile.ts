import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { PREFIX_ICON_IDS } from '../src/shared/prefix-icon-ids.ts'
import { regexError } from '../src/shared/title-prefix-regex.ts'
import {
  PREFIX_COLORS,
  PREFIX_DETECTIONS,
  PrefixColor,
  PrefixDetection,
  PrefixIconId,
  PrefixRule,
  TITLE_PREFIX_VERSION,
  TITLE_TAG_DISPLAYS,
  TitleTagDisplay,
  TitleTagSettings,
  UNKNOWN_PREFIX_MODES,
  UnknownPrefixMode,
} from '../src/shared/title-prefix-types.ts'

export interface DevProfile {
  titlePrefixes: TitleTagSettings
}

const fail = (message: string): never => {
  throw new Error(`config/dev-profile.local.json: ${message}`)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const oneOf = <T extends string>(values: readonly T[], value: unknown, field: string): T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)
    ? (value as T)
    : fail(`${field} must be one of ${values.join(', ')}`)

const bool = (value: unknown, field: string): boolean =>
  typeof value === 'boolean' ? value : fail(`${field} must be true or false`)

function parseRule(value: unknown, index: number, ids: Set<string>, prefixes: Set<string>): PrefixRule {
  if (!isRecord(value)) {
    return fail(`rules[${index}] must be an object`)
  }

  const id = value.id
  const prefix = value.prefix
  const label = value.label ?? ''
  const icon = oneOf<PrefixIconId>(PREFIX_ICON_IDS, value.icon, `rules[${index}].icon`)
  const color = oneOf<PrefixColor>(PREFIX_COLORS, value.color, `rules[${index}].color`)

  if (typeof id !== 'string' || id.trim() === '') {
    return fail(`rules[${index}].id must be a non-empty string`)
  }
  if (typeof prefix !== 'string' || prefix.trim() === '' || prefix.trim().length > 48) {
    return fail(`rules[${index}].prefix must be 1 to 48 characters`)
  }
  if (typeof label !== 'string' || label.length > 48) {
    return fail(`rules[${index}].label must be a string of up to 48 characters`)
  }

  const normalizedId = id.trim()
  const normalizedPrefix = prefix.trim().toLowerCase()

  if (ids.has(normalizedId)) {
    return fail(`rules[${index}].id must be unique`)
  }
  if (prefixes.has(normalizedPrefix)) {
    return fail(`rules[${index}].prefix must be unique without case or surrounding spaces`)
  }
  ids.add(normalizedId)
  prefixes.add(normalizedPrefix)

  return { id: normalizedId, prefix: prefix.trim(), label: label.trim(), icon, color }
}

/** Validates the shape of the local development profile. Invalid profiles stop a development build. */
export function parseDevProfile(raw: unknown): DevProfile {
  if (!isRecord(raw) || !isRecord(raw.titlePrefixes)) {
    return fail('the root needs a titlePrefixes object')
  }

  const value = raw.titlePrefixes
  const preview = value.preview

  if (preview !== undefined) {
    return fail('preview is not supported')
  }
  if (value.version !== TITLE_PREFIX_VERSION) {
    return fail(`titlePrefixes.version must be ${TITLE_PREFIX_VERSION}`)
  }
  if (!Array.isArray(value.rules) || value.rules.length > 200) {
    return fail('titlePrefixes.rules must be an array of up to 200 rules')
  }

  const ids = new Set<string>()
  const prefixes = new Set<string>()
  const rules = value.rules.map((rule, index) => parseRule(rule, index, ids, prefixes))
  const regex = value.regex

  if (typeof regex !== 'string' || regex.length === 0) {
    return fail('titlePrefixes.regex must be a non-empty string')
  }

  const patternError = regexError(regex)

  if (patternError) {
    return fail(`titlePrefixes.regex: ${patternError}`)
  }

  return {
    titlePrefixes: {
      version: TITLE_PREFIX_VERSION,
      enabled: bool(value.enabled, 'titlePrefixes.enabled'),
      showIcons: bool(value.showIcons, 'titlePrefixes.showIcons'),
      display: oneOf<TitleTagDisplay>(TITLE_TAG_DISPLAYS, value.display, 'titlePrefixes.display'),
      detection: oneOf<PrefixDetection>(PREFIX_DETECTIONS, value.detection, 'titlePrefixes.detection'),
      regex,
      unknown: oneOf<UnknownPrefixMode>(UNKNOWN_PREFIX_MODES, value.unknown, 'titlePrefixes.unknown'),
      removePrefixes: bool(value.removePrefixes, 'titlePrefixes.removePrefixes'),
      rules,
    },
  }
}

/** Loads `config/dev-profile.local.json` when it exists. A missing file is normal and returns null. */
export function loadDevProfile(root: string): DevProfile | null {
  const path = join(root, 'config', 'dev-profile.local.json')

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
