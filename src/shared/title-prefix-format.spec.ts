import { parseTitleTagFile, titleTagFile } from 'shared/title-prefix-file'
import { compileRegex } from 'shared/title-prefix-regex'
import { compileTitleTags, DEFAULT_TITLE_TAGS, parseTitleTagSettings, TitleTagSettings } from 'shared/title-prefixes'

const rule = (id: string, prefix: string) => ({ id, prefix, label: '', icon: 'none', color: '#cbd5e1' }) as const

const tags = (patch: Partial<TitleTagSettings> = {}): TitleTagSettings => ({
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  rules: [rule('a', 'BE'), rule('b', 'tag improvements')],
  ...patch,
})

const read = (summary: string, patch: Partial<TitleTagSettings> = {}): [string[], string] | null => {
  const found = compileTitleTags(tags(patch)).extract(summary)

  return found && [found.badges.map((badge) => badge.prefix), found.rest]
}

describe('prefix formats', () => {
  it('reads only square brackets by default', () => {
    expect(read('[tag improvements] Fix')).toEqual([['tag improvements'], 'Fix'])
    expect(read('BE: Fix')).toBeNull()
  })

  it.each([
    [':', 'BE: Fix'],
    [':', 'be:  Fix'],
    ['-', 'BE - Fix'],
    ['|', 'BE | Fix'],
    [':', 'Tag Improvements: Fix'],
  ] as const)('reads a listed prefix before %s in "%s"', (mark, summary) => {
    expect(read(summary, { format: [mark] })?.[1]).toBe('Fix')
  })

  it('reads several in a row, with and without brackets', () => {
    expect(read('[BE] tag improvements: Fix', { format: ['[]', ':'] })).toEqual([['BE', 'tag improvements'], 'Fix'])
  })

  it('leaves the title alone without brackets for an unlisted prefix, a later one, or a mark without a space', () => {
    const format = ['[]', ':', '-', '|'] as const

    for (const summary of ['Fix: login', 'Fix BE: login', 'BE-12 login', 'BE:login', 'Login [BE]', 'BEST - login']) {
      expect(read(summary, { format: [...format] })).toBeNull()
    }
  })

  it('reads no brackets when the user turned them off', () => {
    expect(read('[BE] Fix', { format: [':'] })).toBeNull()
  })

  it('keeps only known formats in stored settings, and brackets when none is left', () => {
    expect(parseTitleTagSettings({ rules: [], format: [':', 'x', ':'] }).format).toEqual([':'])
    expect(parseTitleTagSettings({ rules: [], format: ['x'] }).format).toEqual(['[]'])
  })
})

/** Everything but the ids, which a short file does not hold. */
const content = (settings: TitleTagSettings): unknown => ({
  ...settings,
  rules: settings.rules.map(({ prefix, label, icon, color, group }) => ({ prefix, label, icon, color, group })),
})

describe('short rule file', () => {
  it('reads a list of prefixes and turns the feature on', () => {
    const read = parseTitleTagFile({ prefixes: ['BE', 'tag improvements'] })

    expect(content(read)).toEqual(content(tags()))
    expect(new Set(read.rules.map(({ id }) => id)).size).toBe(2)
  })

  it('writes no ids and nothing that is a default, and reads it back', () => {
    const settings = tags({
      format: ['[]', ':'],
      showIcons: false,
      rules: [{ ...rule('a', 'BE'), color: '#bfdbfe', icon: 'server' }, rule('b', 'QA')],
    })
    const file = JSON.parse(titleTagFile(settings)) as unknown

    expect(file).toEqual({
      prefixes: { BE: { icon: 'server', color: '#bfdbfe' }, QA: {} },
      showIcons: false,
      format: ['[]', ':'],
    })
    expect(content(parseTitleTagFile(file))).toEqual(content(settings))
  })

  it.each([
    ['no prefixes', {}, /prefixes/],
    ['an unknown option', { prefixes: [], colour: 'x' }, /colour/],
    ['an unknown rule field', { prefixes: { BE: { colour: 'blue' } } }, /colour/],
    ['a bad color', { prefixes: { BE: { color: 'gold' } } }, /color/],
    ['the same prefix twice', { prefixes: ['BE', 'be'] }, /unique/],
    ['a bad format', { prefixes: [], format: ['#'] }, /format/],
    ['an empty format', { prefixes: [], format: [] }, /format/],
    ['not an object', [], /prefixes/],
  ])('rejects %s', (_name, value, message) => {
    expect(() => parseTitleTagFile(value)).toThrow(message)
  })

  it('still reads a file in the old long form', () => {
    const old = { ...tags(), format: undefined }

    expect(parseTitleTagFile({ titlePrefixes: old })).toEqual(tags())
  })
})

describe('grouped brackets', () => {
  const settings: Partial<TitleTagSettings> = { rules: [rule('a', 'WEB'), rule('b', 'BE')] }

  it('splits commas and the colon into separate badges, and keeps the summary exact', () => {
    const summary = '[WEB,API, IOS:BE] Fix validation'
    const found = compileTitleTags(tags(settings)).extract(summary)!

    expect(found.badges.map((badge) => badge.prefix)).toEqual(['WEB', 'API', 'IOS', 'BE'])
    expect(found.rest).toBe('Fix validation')
    expect(found.prefix + found.rest).toBe(summary)
    expect(new Set(found.badges.map((badge) => badge.id)).size).toBe(4)
  })

  it('gives a value that repeats its own key', () => {
    const found = compileTitleTags(tags(settings)).extract('[WEB,WEB] Fix')!

    expect(new Set(found.badges.map((badge) => badge.id)).size).toBe(2)
  })

  it.each(['[WEB,] Fix', '[A:B:C] Fix', '[:BE] Fix'])('keeps "%s" as one badge', (summary) => {
    expect(compileTitleTags(tags(settings)).extract(summary)!.badges).toHaveLength(1)
  })

  it('keeps a text that has its own rule as one badge', () => {
    expect(read('[WEB:BE] Fix', { rules: [rule('a', 'WEB:BE')] })).toEqual([['WEB:BE'], 'Fix'])
  })

  it('leaves the whole bracket when unknown values stay in the summary', () => {
    expect(read('[WEB,API:BE] Fix', { ...settings, unknown: 'keep' })).toBeNull()
    expect(read('[BE][WEB,API] Fix', { ...settings, unknown: 'keep' })).toEqual([['BE'], '[WEB,API] Fix'])
  })
})

describe('badge groups', () => {
  it('keeps the group of a rule and the group names, in storage and in the file', () => {
    const settings = tags({
      groupNames: ['Products', 'Parts'],
      rules: [{ ...rule('a', 'WEB'), group: 'application' }, rule('b', 'BE')],
    })

    expect(parseTitleTagSettings(settings)).toStrictEqual(settings)
    expect(content(parseTitleTagFile(JSON.parse(titleTagFile(settings))))).toEqual(content(settings))
    expect(titleTagFile(settings)).toContain('"group": "application"')
  })

  it('reads old settings without groups as before', () => {
    const read = parseTitleTagSettings({ rules: [rule('a', 'BE')] })

    expect(read.rules).toStrictEqual([rule('a', 'BE')])
    expect(read.groupNames).toEqual(['Applications', 'Areas'])
    expect(parseTitleTagSettings({ rules: [], groupNames: [' ', 4] }).groupNames).toEqual(['Applications', 'Areas'])
  })
})

describe(compileRegex, () => {
  it('ignores the case of a title', () => {
    expect(compileRegex('([A-Z]+) - ').matcher('web - Fix').lookingAt()).toBe(true)
  })
})
