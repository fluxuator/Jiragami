/** Line icons that a scope badge can show. The paths are in `content/icons.ts`. */
export const SCOPE_ICONS = ['server', 'monitor', 'cloud', 'database', 'flask', 'tag', 'none'] as const
export type ScopeIcon = (typeof SCOPE_ICONS)[number]

/** Tints of a scope badge. They map to Jira accent tokens, so they follow the light and the dark theme. */
export const SCOPE_COLORS = ['blue', 'purple', 'teal', 'yellow', 'green', 'red', 'gray'] as const
export type ScopeColor = (typeof SCOPE_COLORS)[number]

export interface ScopeStyle {
  name: string
  icon: ScopeIcon
  color: ScopeColor
}

export interface TitleTagSettings {
  enabled: boolean
  /** Between projects, and between scopes: "WEB,API". */
  projectSeparator: string
  /** Between the projects and the scopes: "WEB,API:BE". */
  scopeSeparator: string
  showIcons: boolean
  scopes: ScopeStyle[]
}

export const DEFAULT_TITLE_TAGS: TitleTagSettings = {
  enabled: true,
  projectSeparator: ',',
  scopeSeparator: ':',
  showIcons: true,
  scopes: [
    { name: 'BE', icon: 'server', color: 'blue' },
    { name: 'FE', icon: 'monitor', color: 'purple' },
    { name: 'INFRA', icon: 'cloud', color: 'teal' },
    { name: 'DB', icon: 'database', color: 'yellow' },
    { name: 'QA', icon: 'flask', color: 'green' },
  ],
}

export interface TitleTags {
  /** The exact prefix, brackets and the space after them included. */
  prefix: string
  projects: string[]
  scopes: string[]
  /** The summary without the prefix. */
  rest: string
}

const TOKEN = /^[A-Za-z][A-Za-z0-9_-]{0,23}$/
const MAX_PREFIX = 64

function tokens(text: string, separator: string): string[] | null {
  const parts = text.split(separator).map((part) => part.trim())

  return parts.length > 0 && parts.every((part) => TOKEN.test(part)) ? parts : null
}

const NAME_RULE = 'Start with a letter. Use letters, digits, - or _ (up to 24).'

/**
 * Why a name cannot be the scope at `index` of the list (use -1 for a new scope), or null when it can. The match of
 * other names ignores case, as `scopeStyle` does.
 */
export function scopeNameError(name: string, scopes: readonly ScopeStyle[], index: number): string | null {
  if (name.trim() === '') {
    return 'Enter a scope name.'
  }
  if (!TOKEN.test(name)) {
    return NAME_RULE
  }

  const taken = scopes.some((scope, other) => other !== index && scope.name.toLowerCase() === name.toLowerCase())

  return taken ? 'This scope is already in the list.' : null
}

/**
 * Reads "[WEB,API,APP,CLI:BE] Replace ..." (or "[BR:FE]: Replace ...") as projects WEB, API, APP, CLI with the scope BE. It is conservative: anything
 * that is not a short list of plain words in brackets at the very start, followed by text, is left alone. A prefix
 * without a scope must be in capitals ("[CLI]"), so that "[Draft] ..." or "[wip] ..." stay plain text.
 */
export function parseTitleTags(summary: string, settings: TitleTagSettings): TitleTags | null {
  const match = /^\[([^[\]]+)\](:?)(\s+)(\S.*)$/s.exec(summary)
  const [, inner = '', colon = '', space = '', rest = ''] = match ?? []

  if (!match || inner.length + 2 > MAX_PREFIX) {
    return null
  }

  const parts = splitPrefix(inner, settings)

  return parts ? { prefix: `[${inner}]${colon}${space}`, ...parts, rest } : null
}

function splitPrefix(inner: string, settings: TitleTagSettings): { projects: string[]; scopes: string[] } | null {
  const sections = settings.projectSeparator && settings.scopeSeparator ? inner.split(settings.scopeSeparator) : []

  if (sections.length === 0 || sections.length > 2) {
    return null
  }

  const projects = tokens(sections[0] ?? '', settings.projectSeparator)
  const scopes = sections.length === 2 ? tokens(sections[1] ?? '', settings.projectSeparator) : []
  const plainWord = scopes?.length === 0 && !projects?.every((project) => project === project.toUpperCase())

  return projects && scopes && !plainWord ? { projects, scopes } : null
}

/** The style of a scope. The match ignores case: "Infra" uses the style of "INFRA". Unknown scopes are gray. */
export function scopeStyle(scope: string, settings: TitleTagSettings): ScopeStyle {
  return (
    settings.scopes.find((style) => style.name.toLowerCase() === scope.toLowerCase()) ?? {
      name: scope,
      icon: 'tag',
      color: 'gray',
    }
  )
}

export function parseTitleTagSettings(raw: unknown): TitleTagSettings {
  if (typeof raw !== 'object' || raw === null) {
    return DEFAULT_TITLE_TAGS
  }

  const value = raw as Record<string, unknown>
  const text = (field: unknown, fallback: string): string =>
    typeof field === 'string' && field.length === 1 && !/[\s[\]]/.test(field) ? field : fallback
  const scopes = Array.isArray(value.scopes)
    ? value.scopes.filter(
        (scope): scope is ScopeStyle =>
          typeof scope === 'object' &&
          scope !== null &&
          typeof (scope as ScopeStyle).name === 'string' &&
          TOKEN.test((scope as ScopeStyle).name) &&
          SCOPE_ICONS.includes((scope as ScopeStyle).icon) &&
          SCOPE_COLORS.includes((scope as ScopeStyle).color)
      )
    : DEFAULT_TITLE_TAGS.scopes

  const projectSeparator = text(value.projectSeparator, DEFAULT_TITLE_TAGS.projectSeparator)
  const scopeSeparator = text(value.scopeSeparator, DEFAULT_TITLE_TAGS.scopeSeparator)
  // One character cannot split both levels: then the prefix cannot be read, so use the defaults.
  const same = projectSeparator === scopeSeparator

  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_TITLE_TAGS.enabled,
    projectSeparator: same ? DEFAULT_TITLE_TAGS.projectSeparator : projectSeparator,
    scopeSeparator: same ? DEFAULT_TITLE_TAGS.scopeSeparator : scopeSeparator,
    showIcons: typeof value.showIcons === 'boolean' ? value.showIcons : DEFAULT_TITLE_TAGS.showIcons,
    scopes,
  }
}
