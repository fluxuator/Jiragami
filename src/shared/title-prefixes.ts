import {
  BADGE_SIZES,
  BadgeSize,
  DEFAULT_TITLE_TAGS,
  NEUTRAL_COLOR,
  PREFIX_DETECTIONS,
  PREFIX_SEPARATORS,
  PrefixDetection,
  PrefixRule,
  TITLE_PREFIX_VERSION,
  TITLE_TAG_DISPLAYS,
  TitleTagDisplay,
  TitleTagSettings,
  UNKNOWN_PREFIX_MODES,
  UnknownPrefixMode,
} from 'shared/title-prefix-types'
import {
  isColor,
  isIcon,
  MAX_RULE_LABEL,
  MAX_RULE_PREFIX,
  MAX_RULES,
  newPrefixRuleId,
  normalizePrefix,
  regexError,
} from 'shared/title-prefix-validation'

export type {
  PrefixSeparator,
  PrefixColor,
  PrefixHue,
  PrefixShade,
  PrefixRule,
  RuleIconId,
  TitlePrefixMatch,
  TitleTagDisplay,
  TitleTags,
  TitleTagSettings,
  PrefixDetection,
  UnknownPrefixMode,
} from 'shared/title-prefix-types'
export {
  NEUTRAL_COLOR,
  DEFAULT_AREA_COLOR,
  DEFAULT_PREFIX_REGEX,
  DEFAULT_TITLE_TAGS,
  PREFIX_COLORS,
  PREFIX_COLOR_LABELS,
  PREFIX_DETECTIONS,
  PREFIX_HUES,
  PREFIX_SHADES,
  PREFIX_SEPARATORS,
  SHORT_PREFIX,
  TITLE_PREFIX_VERSION,
  TITLE_TAG_DISPLAYS,
  UNKNOWN_PREFIX_MODES,
  RULE_ICON_IDS,
} from 'shared/title-prefix-types'
export type { PrefixIconId } from 'shared/title-prefix-types'
export { normalizePrefix, newPrefixRuleId, prefixRuleError, regexError } from 'shared/title-prefix-validation'
export { compiledTitleTags, compileTitleTags } from 'shared/title-prefix-detect'
export type { CompiledTitleTags } from 'shared/title-prefix-detect'

function ruleFrom(value: unknown): PrefixRule | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  const rule = value as Record<string, unknown>
  const prefix = typeof rule.prefix === 'string' ? rule.prefix.trim() : ''

  if (prefix === '' || prefix.length > MAX_RULE_PREFIX) {
    return null
  }

  const label = typeof rule.label === 'string' ? rule.label.trim().slice(0, MAX_RULE_LABEL) : ''

  return {
    id: typeof rule.id === 'string' && rule.id.trim() !== '' ? rule.id : newPrefixRuleId(),
    prefix,
    label,
    icon: isIcon(rule.icon) ? rule.icon : 'none',
    color: isColor(rule.color) ? rule.color : NEUTRAL_COLOR,
    ...(rule.group === 'application' ? { group: rule.group } : {}),
  }
}

function rulesFrom(raw: unknown): PrefixRule[] {
  if (!Array.isArray(raw)) {
    return []
  }

  const rules: PrefixRule[] = []
  const ids = new Set<string>()
  const prefixes = new Set<string>()

  for (const value of raw.slice(0, MAX_RULES)) {
    const rule = ruleFrom(value)

    if (!rule) {
      continue
    }
    if (ids.has(rule.id)) {
      rule.id = newPrefixRuleId(rules)
    }

    const key = normalizePrefix(rule.prefix)

    if (prefixes.has(key)) {
      continue
    }
    ids.add(rule.id)
    prefixes.add(key)
    rules.push(rule)
  }

  return rules
}

function formatFrom(raw: unknown): TitleTagSettings['format'] {
  const format = PREFIX_SEPARATORS.filter((mark) => Array.isArray(raw) && raw.includes(mark))

  return format.length > 0 ? format : DEFAULT_TITLE_TAGS.format
}

function groupNamesFrom(raw: unknown): TitleTagSettings['groupNames'] {
  const name = (index: 0 | 1): string => {
    const value: unknown = Array.isArray(raw) ? raw[index] : undefined
    const text = typeof value === 'string' ? value.trim().slice(0, MAX_RULE_LABEL) : ''

    return text === '' ? DEFAULT_TITLE_TAGS.groupNames[index] : text
  }

  return [name(0), name(1)]
}

/** No entry while the user has not chosen a size. */
const sizeFrom = (raw: unknown): Pick<TitleTagSettings, 'size'> =>
  BADGE_SIZES.includes(raw as BadgeSize) ? { size: raw as BadgeSize } : {}

/** Reads old title tag settings without bringing old organization defaults into production. */
function migrateLegacy(old: Record<string, unknown>): TitleTagSettings {
  return {
    ...DEFAULT_TITLE_TAGS,
    enabled: old.enabled === true,
    showIcons: typeof old.showIcons === 'boolean' ? old.showIcons : DEFAULT_TITLE_TAGS.showIcons,
  }
}

export function parseTitleTagSettings(raw: unknown): TitleTagSettings {
  if (typeof raw !== 'object' || raw === null) {
    return DEFAULT_TITLE_TAGS
  }

  const value = raw as Record<string, unknown>

  if (!('rules' in value) && ('scopes' in value || 'projectSeparator' in value || 'scopeSeparator' in value)) {
    return migrateLegacy(value)
  }

  return {
    version: TITLE_PREFIX_VERSION,
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_TITLE_TAGS.enabled,
    showIcons: typeof value.showIcons === 'boolean' ? value.showIcons : DEFAULT_TITLE_TAGS.showIcons,
    display: TITLE_TAG_DISPLAYS.includes(value.display as TitleTagDisplay)
      ? (value.display as TitleTagDisplay)
      : DEFAULT_TITLE_TAGS.display,
    ...sizeFrom(value.size),
    detection: PREFIX_DETECTIONS.includes(value.detection as PrefixDetection)
      ? (value.detection as PrefixDetection)
      : DEFAULT_TITLE_TAGS.detection,
    format: formatFrom(value.format),
    groupNames: groupNamesFrom(value.groupNames),
    regex: typeof value.regex === 'string' && regexError(value.regex) === null ? value.regex : DEFAULT_TITLE_TAGS.regex,
    unknown: UNKNOWN_PREFIX_MODES.includes(value.unknown as UnknownPrefixMode)
      ? (value.unknown as UnknownPrefixMode)
      : DEFAULT_TITLE_TAGS.unknown,
    removePrefixes:
      typeof value.removePrefixes === 'boolean' ? value.removePrefixes : DEFAULT_TITLE_TAGS.removePrefixes,
    rules: rulesFrom(value.rules),
  }
}
