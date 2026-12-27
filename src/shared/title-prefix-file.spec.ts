import { parseTitleTagFile, titleTagFile } from 'shared/title-prefix-file'
import { DEFAULT_TITLE_TAGS } from 'shared/title-prefixes'

const tags = {
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  rules: [{ id: 'api', prefix: 'API', label: 'API', icon: 'server', color: 'blue' } as const],
}

describe('title prefix rule file', () => {
  it('reads back what it writes', () => {
    const read = parseTitleTagFile(JSON.parse(titleTagFile(tags)))

    expect(read).toStrictEqual({ ...tags, rules: [{ ...tags.rules[0], id: 'rule-1' }] })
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
