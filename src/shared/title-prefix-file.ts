import { normalizeColor } from './badge-colors.ts'
// The build config loads this file through Node, so the imports are relative with extensions.
import { PREFIX_ICON_IDS } from './prefix-icon-ids.ts'
import { regexError } from './title-prefix-regex.ts'
import {
  BADGE_SIZES,
  BadgeSize,
  DEFAULT_TITLE_TAGS,
  MAX_RULE_LABEL,
  MAX_RULE_PREFIX,
  MAX_RULES,
  NEUTRAL_COLOR,
  PREFIX_DETECTIONS,
  PREFIX_SEPARATORS,
  PrefixDetection,
  PrefixIconId,
  PrefixRule,
  TITLE_PREFIX_VERSION,
  TITLE_TAG_DISPLAYS,
  TitleTagDisplay,
  TitleTagSettings,
  UNKNOWN_PREFIX_MODES,
  UnknownPrefixMode,
} from './title-prefix-types.ts'

const fail = (message: string): never => {
  throw new Error(message)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const oneOf = <T extends string>(values: readonly T[], value: unknown, field: string): T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)
    ? (value as T)
    : fail(`${field} must be one of ${values.join(', ')}`)

const bool = (value: unknown, field: string): boolean =>
  typeof value === 'boolean' ? value : fail(`${field} must be true or false`)

const parseColor = (value: unknown, at: string): string =>
  normalizeColor(value) ?? fail(`${at}.color must be a hex code of the badge palette`)

function parseRule(value: unknown, at: string, ids: Set<string>, prefixes: Set<string>): PrefixRule {
  if (!isRecord(value)) {
    return fail(`${at} must be an object`)
  }

  const id = value.id
  const prefix = value.prefix
  const label = value.label ?? ''
  const icon = oneOf<PrefixIconId>(PREFIX_ICON_IDS, value.icon, `${at}.icon`)
  const color = parseColor(value.color, at)

  if (typeof id !== 'string' || id.trim() === '') {
    return fail(`${at}.id must be a non-empty string`)
  }
  if (typeof prefix !== 'string' || prefix.trim() === '' || prefix.trim().length > MAX_RULE_PREFIX) {
    return fail(`${at}.prefix must be 1 to ${MAX_RULE_PREFIX} characters`)
  }
  if (typeof label !== 'string' || label.length > MAX_RULE_LABEL) {
    return fail(`${at}.label must be a string of up to ${MAX_RULE_LABEL} characters`)
  }

  const normalizedId = id.trim()
  const normalizedPrefix = prefix.trim().toLowerCase()

  if (ids.has(normalizedId)) {
    return fail(`${at}.id must be unique`)
  }
  if (prefixes.has(normalizedPrefix)) {
    return fail(`${at}.prefix must be unique without case or surrounding spaces`)
  }
  ids.add(normalizedId)
  prefixes.add(normalizedPrefix)

  if (value.group !== undefined && value.group !== 'application') {
    return fail(`${at}.group must be "application" or left out`)
  }

  const group = value.group === undefined ? {} : { group: 'application' as const }

  return { id: normalizedId, prefix: prefix.trim(), label: label.trim(), icon, color, ...group }
}

/** What a short file means when it says nothing else. A file that someone imports is meant to work. */
const BASE: TitleTagSettings = { ...DEFAULT_TITLE_TAGS, enabled: true }

const OPTIONS = [
  'enabled',
  'showIcons',
  'display',
  'size',
  'detection',
  'format',
  'groupNames',
  'regex',
  'unknown',
  'removePrefixes',
] as const

const RULE_FIELDS = ['label', 'icon', 'color', 'group']

const onlyKeys = (value: Record<string, unknown>, known: readonly string[], at: string): void => {
  const other = Object.keys(value).find((key) => !known.includes(key))

  if (other !== undefined) {
    fail(`${at}${other} is not a known field`)
  }
}

function parseFormat(value: unknown): TitleTagSettings['format'] {
  if (!Array.isArray(value) || value.length === 0) {
    return fail('format must be a list such as ["[]", ":"]')
  }

  return [...new Set(value.map((mark) => oneOf(PREFIX_SEPARATORS, mark, 'format')))]
}

function parseGroupNames(value: unknown): TitleTagSettings['groupNames'] {
  const names = Array.isArray(value) ? value.map((name) => (typeof name === 'string' ? name.trim() : '')) : []

  return names.length === 2 && names.every((name) => name !== '' && name.length <= MAX_RULE_LABEL)
    ? (names as [string, string])
    : fail('groupNames must be two short names')
}

function shortRules(value: unknown): PrefixRule[] {
  const entries: [unknown, unknown][] = Array.isArray(value)
    ? value.map((prefix) => [prefix, {}])
    : Object.entries(isRecord(value) ? value : fail('the root needs a prefixes list'))

  if (entries.length > MAX_RULES) {
    return fail(`prefixes must have up to ${MAX_RULES} entries`)
  }

  const ids = new Set<string>()
  const prefixes = new Set<string>()

  return entries.map(([prefix, rule], index) => {
    const at = `prefixes[${JSON.stringify(prefix)}]`
    const fields = isRecord(rule) ? rule : fail(`${at} must be an object`)

    onlyKeys(fields, RULE_FIELDS, `${at}.`)

    return parseRule(
      { icon: 'none', color: NEUTRAL_COLOR, ...fields, id: `rule-${index + 1}`, prefix },
      at,
      ids,
      prefixes
    )
  })
}

/** The shareable rule file: the prefixes, and only the options that differ from the defaults. No ids. */
export function titleTagFile(tags: TitleTagSettings): string {
  const prefixes = Object.fromEntries(
    tags.rules.map(({ prefix, label, icon, color, group }) => [
      prefix,
      {
        ...(group === undefined ? {} : { group }),
        ...(label === '' ? {} : { label }),
        ...(icon === 'none' ? {} : { icon }),
        ...(color === NEUTRAL_COLOR ? {} : { color }),
      },
    ])
  )
  const options = Object.fromEntries(
    OPTIONS.filter((key) => JSON.stringify(tags[key]) !== JSON.stringify(BASE[key])).map((key) => [key, tags[key]])
  )

  return `${JSON.stringify({ prefixes, ...options }, null, 2)}\n`
}

/** Validates a rule file, short or long, and returns its settings. Throws with the reason. */
export function parseTitleTagFile(raw: unknown): TitleTagSettings {
  if (!isRecord(raw) || raw.prefixes === undefined) {
    return parseLongFile(raw)
  }
  onlyKeys(raw, ['prefixes', ...OPTIONS], '')

  const value: Record<string, unknown> = { ...BASE, ...raw }
  const { prefixes, ...options } = value

  return parseLongFile({ titlePrefixes: { ...options, version: TITLE_PREFIX_VERSION, rules: shortRules(prefixes) } })
}

/** The long form of earlier versions, with every option and an id in each rule. */
function parseLongFile(raw: unknown): TitleTagSettings {
  if (!isRecord(raw) || !isRecord(raw.titlePrefixes)) {
    return fail('the root needs a prefixes list')
  }

  const value = raw.titlePrefixes
  const preview = value.preview

  if (preview !== undefined) {
    return fail('preview is not supported')
  }
  if (value.version !== TITLE_PREFIX_VERSION) {
    return fail(`titlePrefixes.version must be ${TITLE_PREFIX_VERSION}`)
  }
  if (!Array.isArray(value.rules) || value.rules.length > MAX_RULES) {
    return fail(`titlePrefixes.rules must be an array of up to ${MAX_RULES} rules`)
  }

  const ids = new Set<string>()
  const prefixes = new Set<string>()
  const rules = value.rules.map((rule, index) => parseRule(rule, `rules[${index}]`, ids, prefixes))
  const regex = value.regex

  if (typeof regex !== 'string' || regex.length === 0) {
    return fail('titlePrefixes.regex must be a non-empty string')
  }

  const patternError = regexError(regex)

  if (patternError) {
    return fail(`titlePrefixes.regex: ${patternError}`)
  }

  return {
    version: TITLE_PREFIX_VERSION,
    enabled: bool(value.enabled, 'titlePrefixes.enabled'),
    showIcons: bool(value.showIcons, 'titlePrefixes.showIcons'),
    display: oneOf<TitleTagDisplay>(TITLE_TAG_DISPLAYS, value.display, 'titlePrefixes.display'),
    ...(value.size === undefined ? {} : { size: oneOf<BadgeSize>(BADGE_SIZES, value.size, 'titlePrefixes.size') }),
    detection: oneOf<PrefixDetection>(PREFIX_DETECTIONS, value.detection, 'titlePrefixes.detection'),
    format: value.format === undefined ? DEFAULT_TITLE_TAGS.format : parseFormat(value.format),
    groupNames: value.groupNames === undefined ? DEFAULT_TITLE_TAGS.groupNames : parseGroupNames(value.groupNames),
    regex,
    unknown: oneOf<UnknownPrefixMode>(UNKNOWN_PREFIX_MODES, value.unknown, 'titlePrefixes.unknown'),
    removePrefixes: bool(value.removePrefixes, 'titlePrefixes.removePrefixes'),
    rules,
  }
}
