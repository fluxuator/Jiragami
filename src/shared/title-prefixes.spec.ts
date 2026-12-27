import {
  compiledTitleTags,
  compileTitleTags,
  DEFAULT_TITLE_TAGS,
  newPrefixRuleId,
  parseTitleTagSettings,
  PREFIX_COLOR_LABELS,
  PREFIX_COLORS,
  prefixRuleError,
  regexError,
  TitleTagSettings,
} from 'shared/title-prefixes'

const enabled = (patch: Partial<TitleTagSettings> = {}): TitleTagSettings => ({
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  ...patch,
})

const rule = (prefix: string, patch: Partial<ReturnType<typeof parseTitleTagSettings>['rules'][number]> = {}) => ({
  id: `rule-${prefix}`,
  prefix,
  label: '',
  icon: 'none' as const,
  color: 'gray-2' as const,
  ...patch,
})

const parse = (summary: string, settings = enabled()): ReturnType<ReturnType<typeof compileTitleTags>['extract']> =>
  compileTitleTags(settings).extract(summary)

describe('title prefix settings', () => {
  it('offers ten hues in six steps, each with its own name', () => {
    expect(PREFIX_COLORS).toHaveLength(60)
    expect(new Set(PREFIX_COLORS).size).toBe(60)
    expect(PREFIX_COLOR_LABELS['blue-3']).toBe('Blue 3')
    expect(PREFIX_COLOR_LABELS['gray-2']).toBe('Gray 2')
  })

  it('is off with no rules and generic defaults', () => {
    expect(DEFAULT_TITLE_TAGS).toEqual({
      version: 2,
      enabled: false,
      showIcons: true,
      display: 'auto',
      detection: 'brackets',
      regex: '^\\[([^\\[\\]]+)\\]',
      unknown: 'neutral',
      removePrefixes: true,
      format: ['[]'],
      groupNames: ['Applications', 'Areas'],
      rules: [],
    })
    expect(parseTitleTagSettings(undefined)).toEqual(DEFAULT_TITLE_TAGS)
    expect(parseTitleTagSettings('x')).toEqual(DEFAULT_TITLE_TAGS)
  })

  it('reads valid values and drops bad ones', () => {
    const settings = parseTitleTagSettings({
      enabled: true,
      showIcons: false,
      display: 'compact',
      detection: 'regex',
      regex: '^#([a-z]+)',
      unknown: 'keep',
      removePrefixes: false,
      rules: [
        { id: 'r1', prefix: ' api ', label: ' Backend ', icon: 'server', color: 'blue-3' },
        { id: 'r2', prefix: 'API', label: 'Duplicate', icon: 'tag', color: 'red-3' },
        { id: 'r1', prefix: 'DB', label: 'Database', icon: 'database', color: 'yellow-3' },
        { prefix: '', icon: 'server', color: 'blue-3' },
        { prefix: 'BAD', icon: 'nope', color: 'nope' },
      ],
    })

    expect(settings).toMatchObject({
      enabled: true,
      showIcons: false,
      display: 'compact',
      detection: 'regex',
      regex: '^#([a-z]+)',
      unknown: 'keep',
      removePrefixes: false,
    })
    expect(settings.rules).toHaveLength(3)
    expect(settings.rules[0]).toEqual({ id: 'r1', prefix: 'api', label: 'Backend', icon: 'server', color: 'blue-3' })
    expect(settings.rules[1]).toMatchObject({
      prefix: 'DB',
      label: 'Database',
      icon: 'database',
      color: 'yellow-3',
    })
    expect(settings.rules[1]?.id).not.toBe('r1')
    expect(settings.rules[1]?.id).toMatch(/^rule-/)
    expect(settings.rules[2]).toMatchObject({ prefix: 'BAD', label: '', icon: 'none', color: 'gray-2' })
    expect(settings.rules[2]?.id).toMatch(/^rule-/)
    expect(new Set(settings.rules.map((item) => item.id)).size).toBe(settings.rules.length)
  })

  it('falls back from invalid values', () => {
    const settings = parseTitleTagSettings({
      display: 'wide',
      detection: 'custom',
      regex: '([',
      unknown: 'hide',
    })

    expect(settings).toMatchObject({
      display: 'auto',
      detection: 'brackets',
      regex: DEFAULT_TITLE_TAGS.regex,
      unknown: 'neutral',
    })
  })

  it('reads old title tag settings without bringing organization defaults back', () => {
    const settings = parseTitleTagSettings({
      enabled: true,
      showIcons: false,
      projectSeparator: ',',
      scopeSeparator: ':',
      scopes: [{ name: 'BE', icon: 'server', color: 'blue-3' }],
    })

    expect(settings).toEqual({ ...DEFAULT_TITLE_TAGS, enabled: true, showIcons: false, rules: [] })
  })

  it('checks a rule prefix without case or surrounding spaces', () => {
    const rules = [rule('API'), rule('Web')]

    expect(prefixRuleError(' api ', rules, -1)).toBe('Another rule already matches this prefix.')
    expect(prefixRuleError('api', rules, 0)).toBeNull()
    expect(prefixRuleError('', rules, -1)).toBe('Enter a prefix.')
    expect(prefixRuleError('A'.repeat(49), rules, -1)).toContain('under 48')
    expect(prefixRuleError('Backend', rules, -1)).toBeNull()
  })

  it('makes stable new rule ids that do not depend on the text', () => {
    const first = newPrefixRuleId([])
    const second = newPrefixRuleId([{ id: first, prefix: 'A', label: '', icon: 'none', color: 'gray-2' }])

    expect(first).not.toBe(second)
    expect(first).not.toContain('A')
    expect(second).toMatch(/^rule-/)
  })
})

describe('regex validation', () => {
  it.each([
    ['', 'Enter a regular expression.'],
    ['([', 'The pattern is not valid.'],
    ['^\\[[^\\]]+\\]', 'Add a capture group'],
    ['(a*)', 'must not match an empty string'],
    ['(a)\\1', 'Do not use backreferences, lookaheads or lookbehinds.'],
    ['(?<=a)(b)', 'Do not use backreferences, lookaheads or lookbehinds.'],
    ['^([A-Z]+)(?=:)', 'Do not use backreferences, lookaheads or lookbehinds.'],
    ['x'.repeat(201), 'under 200'],
  ])('rejects %j', (source, message) => {
    expect(regexError(source)).toContain(message)
  })

  it.each(['^\\[([^\\[\\]]+)\\]', '^#([\\p{L}\\p{N}_-]+)\\s*', '^\\{([^}]+)\\}\\s*'])('accepts %j', (source) => {
    expect(regexError(source)).toBeNull()
  })
})

describe('title prefix extraction', () => {
  it('reads consecutive bracket prefixes, including spaces and Unicode', () => {
    expect(parse('[API][Backend] Fix the form')).toEqual({
      prefix: '[API][Backend] ',
      rest: 'Fix the form',
      badges: [
        { id: 'unknown-0-api', prefix: 'API', label: 'API', icon: 'none', color: 'gray-2' },
        { id: 'unknown-1-backend', prefix: 'Backend', label: 'Backend', icon: 'none', color: 'gray-2' },
      ],
    })
    expect(parse('[данные] [API v2]  Fix')?.badges.map((badge) => badge.label)).toEqual(['данные', 'API v2'])
  })

  it('uses rules without case or surrounding spaces', () => {
    const settings = enabled({
      rules: [
        rule(' api ', { id: 'r-api', label: 'Backend', icon: 'server', color: 'blue-3' }),
        rule('DB', { id: 'r-db', color: 'yellow-3' }),
      ],
    })

    expect(parse('[API][db] Fix', settings)?.badges).toEqual([
      { id: 'r-api', prefix: 'API', label: 'Backend', icon: 'server', color: 'blue-3' },
      { id: 'r-db', prefix: 'db', label: 'db', icon: 'none', color: 'yellow-3' },
    ])
  })

  it('shows unknown prefixes as neutral badges or keeps them in the summary', () => {
    const settings = enabled({ rules: [rule('API')] })

    expect(parse('[API][Mystery] Fix', settings)?.badges.map((badge) => badge.color)).toEqual(['gray-2', 'gray-2'])
    expect(parse('[API][Mystery] Fix', { ...settings, unknown: 'keep' })).toEqual({
      prefix: '[API]',
      rest: '[Mystery] Fix',
      badges: [{ id: 'rule-API', prefix: 'API', label: 'API', icon: 'none', color: 'gray-2' }],
    })
    expect(parse('[Mystery][API] Fix', { ...settings, unknown: 'keep' })).toBeNull()
  })

  it('accepts a colon after the last bracket prefix, as older versions did', () => {
    expect(parse('[API]: Fix the form')).toEqual({
      prefix: '[API]: ',
      rest: 'Fix the form',
      badges: [{ id: 'unknown-0-api', prefix: 'API', label: 'API', icon: 'none', color: 'gray-2' }],
    })
  })

  it('does nothing when off or without a leading prefix', () => {
    expect(parse('[API] Fix', { ...enabled(), enabled: false })).toBeNull()
    expect(parse('Fix [API] later')).toBeNull()
    expect(parse('Plain summary')).toBeNull()
    expect(parse('[API]')).toMatchObject({ badges: [{ label: 'API' }], rest: '' })
  })

  it('reads a custom regex and its capture group', () => {
    const settings = enabled({ detection: 'regex', regex: '^#([\\p{L}\\p{N}_-]+)\\s*' })

    expect(parse('#API #Backend Fix', settings)).toEqual({
      prefix: '#API #Backend ',
      rest: 'Fix',
      badges: [
        { id: 'unknown-0-api', prefix: 'API', label: 'API', icon: 'none', color: 'gray-2' },
        { id: 'unknown-1-backend', prefix: 'Backend', label: 'Backend', icon: 'none', color: 'gray-2' },
      ],
    })
    expect(parse('#данные Fix', settings)?.badges[0]?.label).toBe('данные')
  })

  it('compiles once per settings object', () => {
    const settings = enabled()
    const first = compiledTitleTags(settings)

    expect(compileTitleTags(settings)).toBe(first)
    expect(compiledTitleTags(enabled())).not.toBe(first)
  })
})

describe('custom patterns run in linear time', () => {
  it.each([
    '^\\[([^\\]]+)\\]',
    '^(\\p{Lu}{2,8}):\\s*',
    '^(?:\\[|\\()([A-Z]+)(?:\\]|\\))',
    '^([A-Z+*|]+) -',
    '^([A-Z]+)\\s*:\\s*',
    '^\\s*\\[([^\\]]+)\\]\\s*',
    '^([A-Z]+(?:-[A-Z]+)*):',
    '^(\\w{2,20}):',
    '^(WEB|API|APP|CLI|DB|OPS):',
    '^\\(([^)]+)\\)\\s*-?\\s*',
  ])('accepts %s', (pattern) => {
    expect(regexError(pattern)).toBeNull()
  })

  it.each(['^(a+)+$', '^(a|a)*b', '^((?:a?){20}a{20})b', '^(a*a*a*a*a*a*a*a*)b'])(
    'reads a long title fast with %s, which freezes a backtracking engine',
    (regex) => {
      const tags = compiledTitleTags(enabled({ detection: 'regex', regex }))
      const start = performance.now()

      tags.extract(`${'a'.repeat(511)}!`)
      expect(performance.now() - start).toBeLessThan(500)
    }
  )

  it('rejects a short pattern that grows very large', () => {
    expect(regexError('^((a?){30}){30}(b)')).toMatch(/too complex/)
  })

  it('does not match later in the title, also without an anchor', () => {
    const tags = compiledTitleTags(enabled({ detection: 'regex', regex: '([A-Z]+):' }))

    expect(tags.extract('fix API: a')).toBeNull()
    expect(tags.extract('API: a')).toMatchObject({ prefix: 'API:', rest: ' a' })
  })

  it('keeps the positions right after characters outside the basic plane', () => {
    const tags = compiledTitleTags(enabled({ detection: 'regex', regex: '^<([^>]+)>\\s*' }))

    expect(tags.extract('<\u{1F600}A> Fix')).toMatchObject({ prefix: '<\u{1F600}A> ', rest: 'Fix' })
  })
})
