import * as fc from 'fast-check'
import { parseSettings } from 'shared/settings'
import { parseTitleTagFile, titleTagFile } from 'shared/title-prefix-file'
import { DEFAULT_TITLE_TAGS, parseTitleTagSettings, TitleTagSettings } from 'shared/title-prefixes'

/** Objects with the names that the parsers read, and anything as their values. */
const shaped = (keys: string[]): fc.Arbitrary<Record<string, unknown>> =>
  fc.dictionary(fc.constantFrom(...keys), fc.anything())

const rule = shaped(['id', 'prefix', 'label', 'icon', 'color', 'group'])
const tags = fc
  .tuple(shaped(Object.keys(DEFAULT_TITLE_TAGS).concat('size')), fc.array(rule))
  .map(([value, rules]) => ({ ...value, rules }))

/** A stored or imported value can be anything, so each parser gets both noise and near misses. */
const stored = fc.oneof(fc.anything(), tags)

/**
 * The rule file is an object keyed by prefix, and JavaScript puts number-like keys first. So an export can change the
 * order of the rules, and with it the ids that the import gives them. Nothing else may change.
 */
const unordered = ({ rules, ...options }: TitleTagSettings): unknown => ({
  ...options,
  rules: rules.map((entry) => JSON.stringify({ ...entry, id: '' })).sort((a, b) => a.localeCompare(b)),
})

type Attempt = { ok: true; value: TitleTagSettings } | { ok: false; error: unknown }

function attempt(read: () => TitleTagSettings): Attempt {
  try {
    return { ok: true, value: read() }
  } catch (error) {
    return { ok: false, error }
  }
}

describe(parseSettings, () => {
  it('reads any stored value, and reads its own result without a change', async () => {
    const keys = ['domains', 'disabledSites', 'iconTheme', 'hiddenColumns', 'autoGatherBoards', 'appearance']

    await fc.assert(
      fc.property(shaped(keys), stored, (raw, titleTags) => {
        const parsed = parseSettings({ ...raw, titleTags })

        expect(parseSettings({ ...parsed })).toEqual(parsed)
      })
    )
  })
})

describe(parseTitleTagSettings, () => {
  it('reads any stored value, and reads its own result without a change', async () => {
    await fc.assert(
      fc.property(stored, (raw) => {
        const parsed = parseTitleTagSettings(raw)

        expect(parseTitleTagSettings(parsed)).toEqual(parsed)
      })
    )
  })
})

describe(parseTitleTagFile, () => {
  const file = fc.oneof(
    fc.anything(),
    tags.map((value) => ({ titlePrefixes: value })),
    fc.array(fc.oneof(rule, fc.string())).map((prefixes) => ({ prefixes })),
    fc.dictionary(fc.string(), fc.oneof(fc.string(), rule)).map((prefixes) => ({ prefixes }))
  )

  it('answers with settings or with a reason, and reads its own export', async () => {
    await fc.assert(
      fc.property(file, (raw) => {
        const read = attempt(() => parseTitleTagFile(raw))
        // A reason for the user, never a crash of the parser itself. A good file reads back after an export.
        const actual = read.ok
          ? unordered(parseTitleTagFile(JSON.parse(titleTagFile(read.value))))
          : (read.error as Error).constructor.name
        const expected = read.ok ? unordered(read.value) : 'Error'

        expect(actual).toEqual(expected)
      })
    )
  })

  it('accepts its own export of any valid stored settings', async () => {
    await fc.assert(
      fc.property(tags, (raw) => {
        const settings = parseTitleTagSettings({ ...DEFAULT_TITLE_TAGS, ...raw })
        const exported = JSON.parse(titleTagFile(settings)) as unknown

        expect(() => parseTitleTagFile(exported)).not.toThrow()
      })
    )
  })
})
