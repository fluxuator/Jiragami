import { RE2JS } from 're2js'
import { compileRegex } from 'shared/title-prefix-regex'
import {
  NEUTRAL_COLOR,
  PrefixRule,
  PrefixSeparator,
  TitlePrefixMatch,
  TitleTags,
  TitleTagSettings,
} from 'shared/title-prefix-types'
import { MAX_PREFIXES, MAX_SCAN_LENGTH, normalizePrefix, regexError } from 'shared/title-prefix-validation'

interface Candidate {
  start: number
  end: number
  value: string
}

function bracketAt(summary: string, start: number): Candidate | null {
  const close = summary[start] === '[' ? summary.indexOf(']', start + 1) : -1
  const inner = close === -1 ? '' : summary.slice(start + 1, close)

  return inner.trim() === '' || /[[\]\r\n]/.test(inner) ? null : { start, end: close + 1, value: inner.trim() }
}

/** The mark after a prefix without brackets. It needs space around it, so "BE-12" and "BE:x" stay as they are. */
const MARKS: Record<Exclude<PrefixSeparator, '[]'>, RegExp> = {
  ':': /^\s*:(?:\s+|$)/,
  '-': /^\s+-(?:\s+|$)/,
  '|': /^\s+\|(?:\s+|$)/,
}

/** A prefix that has a rule, followed by one of the marks. The longest one wins. */
function separatedAt(
  summary: string,
  start: number,
  format: readonly PrefixSeparator[],
  rules: ReadonlyMap<string, PrefixRule>
): Candidate | null {
  const marks = format.flatMap((mark) => (mark === '[]' ? [] : [MARKS[mark]]))
  let found: Candidate | null = null

  if (marks.length === 0) {
    return null
  }
  for (const prefix of rules.keys()) {
    const stop = start + prefix.length
    const value = summary.slice(start, stop)

    if (value.toLowerCase() !== prefix || stop <= (found?.end ?? 0)) {
      continue
    }

    const after = summary.slice(stop)
    const mark = marks.map((pattern) => pattern.exec(after)?.[0]).find((match) => match !== undefined)

    if (mark !== undefined) {
      found = { start, end: stop + mark.length, value }
    }
  }

  return found
}

/** The prefixes in a row at the start of the summary. Text further on is never read. */
function listedCandidates(
  summary: string,
  format: readonly PrefixSeparator[],
  rules: ReadonlyMap<string, PrefixRule>
): Candidate[] {
  const candidates: Candidate[] = []
  let index = 0

  while (index < summary.length && candidates.length < MAX_PREFIXES) {
    const bracket = format.includes('[]') ? bracketAt(summary, index) : null
    const found = bracket ?? separatedAt(summary, index, format, rules)

    if (!found) {
      break
    }
    candidates.push(found)
    index = found.end + (/^\s*/.exec(summary.slice(found.end))?.[0].length ?? 0)
  }

  return candidates
}

function matchAtStart(regex: RE2JS, text: string): { end: number; value: string } | null {
  const match = regex.matcher(text)

  if (!match.lookingAt() || match.end() === 0) {
    return null
  }

  const value = (match.group(1) ?? '').trim()

  return value === '' ? null : { end: match.end(), value }
}

function nextRegexOffset(head: string, offset: number, regex: RE2JS): number | null {
  const gap = /^\s*/.exec(head.slice(offset))?.[0] ?? ''

  if (gap === '') {
    return offset
  }

  const after = offset + gap.length

  return after < head.length && matchAtStart(regex, head.slice(after)) !== null ? after : null
}

function regexCandidates(summary: string, regex: RE2JS): Candidate[] {
  const head = summary.slice(0, MAX_SCAN_LENGTH)
  const candidates: Candidate[] = []
  let offset = 0

  while (offset < head.length && candidates.length < MAX_PREFIXES) {
    const match = matchAtStart(regex, head.slice(offset))

    if (!match) {
      break
    }
    candidates.push({ start: offset, end: offset + match.end, value: match.value })
    offset += match.end

    const next = nextRegexOffset(head, offset, regex)

    if (next === null) {
      break
    }
    offset = next
  }

  return candidates
}

/**
 * The values in one segment: in "[A,B:C]" commas separate values and one colon separates the two groups. A text with
 * its own rule, and a text that does not fit this shape, is one value.
 */
function valuesOf(text: string, rules: ReadonlyMap<string, PrefixRule>): string[] {
  const groups = text.split(':')

  if (rules.has(normalizePrefix(text)) || groups.length > 2) {
    return [text]
  }

  const values = groups.flatMap((group) => group.split(',')).map((value) => value.trim())

  return values.length > MAX_PREFIXES || values.includes('') ? [text] : values
}

function leadingKnown(candidates: readonly Candidate[], rules: ReadonlyMap<string, PrefixRule>): number {
  const index = candidates.findIndex(
    (candidate) => !valuesOf(candidate.value, rules).every((value) => rules.has(normalizePrefix(value)))
  )

  return index === -1 ? candidates.length : index
}

export interface CompiledTitleTags {
  settings: TitleTagSettings
  rules: ReadonlyMap<string, PrefixRule>
  regex: RE2JS | null
  extract(summary: string): TitleTags | null
}

const badgeOf = (value: string, index: number, rules: ReadonlyMap<string, PrefixRule>): TitlePrefixMatch => {
  const rule = rules.get(normalizePrefix(value))

  return {
    id: rule?.id ?? `unknown-${index}-${normalizePrefix(value)}`,
    prefix: value,
    label: rule && rule.label !== '' ? rule.label : value,
    icon: rule?.icon ?? 'none',
    color: rule?.color ?? NEUTRAL_COLOR,
  }
}

function keptCandidates(
  candidates: readonly Candidate[],
  settings: TitleTagSettings,
  rules: ReadonlyMap<string, PrefixRule>
): { active: readonly Candidate[]; restStart: number; leftUnknown: boolean } | null {
  if (settings.unknown !== 'keep') {
    return {
      active: candidates,
      restStart: (candidates[candidates.length - 1] as Candidate).end,
      leftUnknown: false,
    }
  }

  const known = leadingKnown(candidates, rules)

  if (known === 0) {
    return null
  }

  return {
    active: candidates.slice(0, known),
    restStart:
      known < candidates.length ? (candidates[known] as Candidate).start : (candidates[known - 1] as Candidate).end,
    leftUnknown: known < candidates.length,
  }
}

function extractTitleTags(
  summary: string,
  settings: TitleTagSettings,
  rules: ReadonlyMap<string, PrefixRule>,
  regex: RE2JS | null
): TitleTags | null {
  if (!settings.enabled || (settings.detection === 'regex' && regex === null)) {
    return null
  }

  const candidates =
    settings.detection === 'brackets'
      ? listedCandidates(summary, settings.format, rules)
      : regexCandidates(summary, regex as RE2JS)

  if (candidates.length === 0) {
    return null
  }

  const kept = keptCandidates(candidates, settings, rules)

  if (!kept) {
    return null
  }

  // A custom pattern says itself what one value is.
  const values = kept.active.flatMap(({ value }) =>
    settings.detection === 'brackets' ? valuesOf(value, rules) : [value]
  )
  // The id is the key of the badge, so a rule that matches twice gets its position.
  const badges = values.map((value, index) => {
    const badge = badgeOf(value, index, rules)

    return values.indexOf(value) === index ? badge : { ...badge, id: `${badge.id}-${index}` }
  })
  const tail =
    kept.leftUnknown || settings.detection !== 'brackets'
      ? ''
      : (/^:?\s*/.exec(summary.slice(kept.restStart))?.[0] ?? '')
  const contentStart = kept.restStart + tail.length

  return { prefix: summary.slice(0, contentStart), rest: summary.slice(contentStart), badges }
}

const compiledCache = new WeakMap<TitleTagSettings, CompiledTitleTags>()

/** Compiles the pattern and the rule index once per settings object, not once per card. */
export function compileTitleTags(settings: TitleTagSettings): CompiledTitleTags {
  const known = compiledCache.get(settings)

  if (known) {
    return known
  }

  const rules = new Map<string, PrefixRule>()

  for (const rule of settings.rules) {
    rules.set(normalizePrefix(rule.prefix), rule)
  }

  const regex =
    settings.detection === 'regex' && regexError(settings.regex) === null ? compileRegex(settings.regex) : null
  const compiled: CompiledTitleTags = {
    settings,
    rules,
    regex,
    extract: (summary) => extractTitleTags(summary, settings, rules, regex),
  }

  compiledCache.set(settings, compiled)

  return compiled
}

/** The compiled configuration of these settings. Cards share the cached compile. */
export const compiledTitleTags = (settings: TitleTagSettings): CompiledTitleTags => compileTitleTags(settings)
