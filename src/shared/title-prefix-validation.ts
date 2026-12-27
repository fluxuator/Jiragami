import { PREFIX_ICON_IDS, PrefixIconId } from 'shared/prefix-icons'
import { MAX_RULE_PREFIX, PREFIX_COLORS, PrefixColor, PrefixRule } from 'shared/title-prefix-types'

export const MAX_PREFIXES = 8
export const MAX_SCAN_LENGTH = 512

export const normalizePrefix = (value: string): string => value.trim().toLowerCase()

const ICONS: ReadonlySet<string> = new Set(PREFIX_ICON_IDS)
const COLORS: ReadonlySet<string> = new Set(PREFIX_COLORS)

export const isIcon = (value: unknown): value is PrefixIconId => typeof value === 'string' && ICONS.has(value)
export const isColor = (value: unknown): value is PrefixColor => typeof value === 'string' && COLORS.has(value)

let idCounter = 0

/** A new stable id for a rule. It never depends on the prefix text. */
export function newPrefixRuleId(existing: readonly PrefixRule[] = []): string {
  const used = new Set(existing.map((rule) => rule.id))
  let id: string

  do {
    idCounter += 1
    id = `rule-${Date.now().toString(36)}-${idCounter.toString(36)}`
  } while (used.has(id))

  return id
}

/** Why a prefix cannot be the rule at `index`, or null when it can. Matching ignores case and surrounding spaces. */
export function prefixRuleError(
  prefix: string,
  rules: readonly Pick<PrefixRule, 'prefix'>[],
  index: number
): string | null {
  const trimmed = prefix.trim()

  if (trimmed === '') {
    return 'Enter a prefix.'
  }
  if (trimmed.length > MAX_RULE_PREFIX) {
    return `Keep the prefix under ${MAX_RULE_PREFIX} characters.`
  }

  const taken = rules.some(
    (rule, other) => other !== index && normalizePrefix(rule.prefix) === normalizePrefix(trimmed)
  )

  return taken ? 'Another rule already matches this prefix.' : null
}

export { MAX_REGEX_LENGTH, regexError } from 'shared/title-prefix-regex'
export { MAX_RULE_LABEL, MAX_RULE_PREFIX, MAX_RULES } from 'shared/title-prefix-types'
