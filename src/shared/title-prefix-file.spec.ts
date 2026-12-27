import { parseTitleTagFile, titleTagFile } from 'shared/title-prefix-file'
import { DEFAULT_TITLE_TAGS, parseTitleTagSettings } from 'shared/title-prefixes'

const tags = {
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  rules: [{ id: 'api', prefix: 'API', label: 'API', icon: 'server', color: '#bfdbfe' } as const],
}

describe('title prefix rule file', () => {
  it('reads back what it writes', () => {
    const read = parseTitleTagFile(JSON.parse(titleTagFile(tags)))

    expect(read).toStrictEqual({ ...tags, rules: [{ ...tags.rules[0], id: 'rule-1' }] })
  })

  it('keeps the chosen badge size, and no size while none is chosen', () => {
    const read = (value: object): unknown => parseTitleTagFile(JSON.parse(titleTagFile({ ...tags, ...value }))).size

    expect(read({ size: 'small' })).toBe('small')
    expect(read({})).toBeUndefined()
    expect(parseTitleTagSettings({ ...tags, size: 'normal' }).size).toBe('normal')
    expect(parseTitleTagSettings({ ...tags, size: 'huge' })).not.toHaveProperty('size')
    expect(parseTitleTagSettings(tags)).not.toHaveProperty('size')
  })

  it.each([
    ['no prefixes', {}, /prefixes/],
    ['a wrong version', { titlePrefixes: { ...tags, version: 1 } }, /version/],
    ['a bad rule', { titlePrefixes: { ...tags, rules: [{ id: 'x' }] } }, /rules\[0\]/],
    ['not an object', [], /prefixes/],
  ])('rejects %s', (_name, value, message) => {
    expect(() => parseTitleTagFile(value)).toThrow(message)
  })
})
