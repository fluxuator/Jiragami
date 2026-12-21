import { normalizeDomain, toMatchPattern } from 'shared/domains'

describe('normalizeDomain', () => {
  it('keeps a bare host', () => {
    expect(normalizeDomain('your-team.atlassian.net')).toBe('your-team.atlassian.net')
  })

  it('strips scheme, path, query and case', () => {
    expect(normalizeDomain(' HTTPS://your-team.atlassian.net/browse/ABC-1?x=1 ')).toBe('your-team.atlassian.net')
  })

  it.each(['', '  ', 'localhost', 'not a host', 'a..b'])('rejects %j', (input) => {
    expect(normalizeDomain(input)).toBeNull()
  })
})

describe('toMatchPattern', () => {
  it('builds a Chrome match pattern', () => {
    expect(toMatchPattern('a.example.com')).toBe('https://a.example.com/*')
  })
})
