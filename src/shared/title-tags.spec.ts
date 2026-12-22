import {
  DEFAULT_TITLE_TAGS,
  parseTitleTags,
  parseTitleTagSettings,
  scopeNameError,
  scopeStyle,
} from 'shared/title-tags'

const parse = (summary: string): ReturnType<typeof parseTitleTags> => parseTitleTags(summary, DEFAULT_TITLE_TAGS)

describe('parseTitleTags', () => {
  it.each([
    ['[CLI] Fix', ['CLI'], []],
    ['[CLI:BE] Fix', ['CLI'], ['BE']],
    ['[BR:FE]: Fix', ['BR'], ['FE']],
    ['[WEB,API:FE] Fix', ['WEB', 'API'], ['FE']],
    ['[APP:INFRA] Fix', ['APP'], ['INFRA']],
    ['[CLI:BE,FE] Fix', ['CLI'], ['BE', 'FE']],
    ['[WEB,API,APP,CLI:BE] Replace the tracing library', ['WEB', 'API', 'APP', 'CLI'], ['BE']],
    ['[Cross-Project:Infra] Standardize', ['Cross-Project'], ['Infra']],
    ['[WEB, API : BE] Spaces around separators', ['WEB', 'API'], ['BE']],
  ])('reads %j', (summary, projects, scopes) => {
    expect(parse(summary)).toMatchObject({ projects, scopes })
  })

  it('keeps the exact prefix and the rest of the summary', () => {
    expect(parse('[WEB,API:BE]  Two  spaces')).toEqual({
      prefix: '[WEB,API:BE]  ',
      projects: ['WEB', 'API'],
      scopes: ['BE'],
      rest: 'Two  spaces',
    })
  })

  it.each([
    'No prefix',
    '[Draft] Lower case without a scope',
    '[wip] lower case',
    'Text [CLI:BE] in the middle',
    '[CLI:BE]',
    '[CLI:BE]NoSpace',
    '[A:B:C] Two scope separators',
    '[CLI,] Empty project',
    '[CLI:] Empty scope',
    '[ ] Blank',
    '[CLI BE] A space is not a separator',
    '[see https://x.y] Link',
    '[[CLI]] Nested',
    `[${'A'.repeat(70)}] Too long`,
  ])('leaves %j alone', (summary) => {
    expect(parse(summary)).toBeNull()
  })

  it('uses the configured separators', () => {
    const settings = { ...DEFAULT_TITLE_TAGS, projectSeparator: '/', scopeSeparator: '|' }

    expect(parseTitleTags('[WEB/API|BE] Fix', settings)).toMatchObject({ projects: ['WEB', 'API'], scopes: ['BE'] })
    expect(parseTitleTags('[WEB,API:BE] Fix', settings)).toBeNull()
  })
})

describe('scopeStyle', () => {
  it('matches without case and falls back to gray', () => {
    expect(scopeStyle('Infra', DEFAULT_TITLE_TAGS)).toMatchObject({ icon: 'cloud', color: 'teal' })
    expect(scopeStyle('ML', DEFAULT_TITLE_TAGS)).toEqual({ name: 'ML', icon: 'tag', color: 'gray' })
  })
})

describe('parseTitleTagSettings', () => {
  it('uses the default separators when both are the same character', () => {
    const settings = parseTitleTagSettings({ projectSeparator: ':', scopeSeparator: ':' })

    expect([settings.projectSeparator, settings.scopeSeparator]).toEqual([',', ':'])
  })

  it('returns the defaults for garbage', () => {
    expect(parseTitleTagSettings(undefined)).toEqual(DEFAULT_TITLE_TAGS)
    expect(parseTitleTagSettings('x')).toEqual(DEFAULT_TITLE_TAGS)
  })

  it('drops invalid scopes and separators', () => {
    const parsed = parseTitleTagSettings({
      enabled: false,
      projectSeparator: '  ',
      scopeSeparator: ']',
      showIcons: false,
      scopes: [{ name: 'BE', icon: 'server', color: 'blue' }, { name: 'BAD NAME', icon: 'x', color: 'pink' }, 5],
    })

    expect(parsed).toEqual({
      enabled: false,
      projectSeparator: ',',
      scopeSeparator: ':',
      showIcons: false,
      scopes: [{ name: 'BE', icon: 'server', color: 'blue' }],
    })
  })
})

describe('scopeNameError', () => {
  const scopes = DEFAULT_TITLE_TAGS.scopes

  it('accepts a new short word', () => {
    expect(scopeNameError('OPS', scopes, -1)).toBeNull()
    expect(scopeNameError('BE', scopes, 0)).toBeNull()
  })

  it('says why a name cannot be a scope', () => {
    expect(scopeNameError('', scopes, -1)).toBe('Enter a scope name.')
    expect(scopeNameError('1X', scopes, -1)).toBe('Start with a letter. Use letters, digits, - or _ (up to 24).')
    expect(scopeNameError('b e', scopes, -1)).toBe('Start with a letter. Use letters, digits, - or _ (up to 24).')
    expect(scopeNameError('be', scopes, 1)).toBe('This scope is already in the list.')
  })
})
