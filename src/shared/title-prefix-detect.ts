import { PrefixRule, TitlePrefixMatch, TitleTags, TitleTagSettings } from 'shared/title-prefix-types'
import { MAX_PREFIXES, MAX_SCAN_LENGTH, normalizePrefix, regexError } from 'shared/title-prefix-validation'

interface Candidate {
  start: number
  end: number
  value: string
}

const nextBracketStart = (summary: string, from: number): number => {
  let next = from

  while (next < summary.length && /[ \t]/.test(summary[next] ?? '')) {
    next += 1
  }

  return next < summary.length && summary[next] === '[' ? next : -1
}

function bracketCandidates(summary: string): Candidate[] {
  const candidates: Candidate[] = []
  let index = 0

  while (index < summary.length && candidates.length < MAX_PREFIXES && summary[index] === '[') {
    const close = summary.indexOf(']', index + 1)
    const value = close === -1 ? '' : summary.slice(index + 1, close).trim()

    if (close === -1 || value === '' || /[[\]\r\n]/.test(summary.slice(index + 1, close))) {
      break
    }
    candidates.push({ start: index, end: close + 1, value })
    index = nextBracketStart(summary, close + 1)
    if (index === -1) {
      break
    }
  }

  return candidates
}

function matchAtStart(regex: RegExp, text: string): { end: number; value: string } | null {
  const match = regex.exec(text)

  if (match?.index !== 0 || match[0].length === 0) {
    return null
  }

  const value = (match[1] ?? '').trim()

  return value === '' ? null : { end: match[0].length, value }
}

function nextRegexOffset(head: string, offset: number, regex: RegExp): number | null {
  const gap = /^\s*/.exec(head.slice(offset))?.[0] ?? ''

  if (gap === '') {
    return offset
  }

  const after = offset + gap.length

  return after < head.length && matchAtStart(regex, head.slice(after)) !== null ? after : null
}

function regexCandidates(summary: string, regex: RegExp): Candidate[] {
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

function leadingKnown(candidates: readonly Candidate[], rules: ReadonlyMap<string, PrefixRule>): number {
  const index = candidates.findIndex((candidate) => !rules.has(normalizePrefix(candidate.value)))

  return index === -1 ? candidates.length : index
}

export interface CompiledTitleTags {
  settings: TitleTagSettings
  rules: ReadonlyMap<string, PrefixRule>
  regex: RegExp | null
  extract(summary: string): TitleTags | null
}

const badgeOf = (candidate: Candidate, index: number, rules: ReadonlyMap<string, PrefixRule>): TitlePrefixMatch => {
  const rule = rules.get(normalizePrefix(candidate.value))

  return {
    id: rule?.id ?? `unknown-${index}-${normalizePrefix(candidate.value)}`,
    prefix: candidate.value,
    label: rule && rule.label !== '' ? rule.label : candidate.value,
    icon: rule?.icon ?? 'none',
    color: rule?.color ?? 'neutral',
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
  regex: RegExp | null
): TitleTags | null {
  if (!settings.enabled || (settings.detection === 'regex' && regex === null)) {
    return null
  }

  const candidates =
    settings.detection === 'brackets' ? bracketCandidates(summary) : regexCandidates(summary, regex as RegExp)

  if (candidates.length === 0) {
    return null
  }

  const kept = keptCandidates(candidates, settings, rules)

  if (!kept) {
    return null
  }

  const badges = kept.active.map((candidate, index) => badgeOf(candidate, index, rules))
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
    settings.detection === 'regex' && regexError(settings.regex) === null ? new RegExp(settings.regex, 'u') : null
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
