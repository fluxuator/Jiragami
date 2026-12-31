import { isListed, matchesSite, parseSite, readSite, storedEntry, toMatchPattern } from 'shared/domains'

describe(parseSite, () => {
  it.each([
    ['team.atlassian.net', 'team.atlassian.net', false],
    [' HTTPS://Team.Atlassian.net/browse/ABC-1?x=1 ', 'team.atlassian.net', false],
    ['*.Atlassian.net', '*.atlassian.net', true],
    ['https://*.atlassian.net/*', '*.atlassian.net', true],
    ['https://*.atlassian.net/jira', '*.atlassian.net', true],
  ])('reads %j as %j', (input, entry, broad) => {
    expect(parseSite(input)).toEqual({ entry, pattern: toMatchPattern(entry), broad })
  })

  it.each([
    ['', 'Enter a Jira site, for example your-team.atlassian.net.'],
    ['  ', 'Enter a Jira site, for example your-team.atlassian.net.'],
    ['team .atlassian.net', 'Remove the spaces from the site address.'],
    ['http://team.atlassian.net', 'Use https. Jira Cloud sites are https only.'],
    ['ftp://team.atlassian.net', 'Use https. Jira Cloud sites are https only.'],
    ['*', 'Do not use a wildcard for every site. Use *.your-domain.net, for example *.atlassian.net.'],
    ['*.net', 'Put a domain after the wildcard, for example *.atlassian.net.'],
    ['*.', 'Put a domain after the wildcard, for example *.atlassian.net.'],
    ['team.*.net', 'Put the wildcard first, for example *.atlassian.net.'],
    ['*.*.atlassian.net', 'Put the wildcard first, for example *.atlassian.net.'],
    ['team.atlassian.net:8443', 'Enter the host without a port.'],
    ['localhost', 'That is not a site address. Enter a host, for example your-team.atlassian.net.'],
    ['not a host', 'Remove the spaces from the site address.'],
    ['a..b.net', 'That is not a site address. Enter a host, for example your-team.atlassian.net.'],
  ])('rejects %j with a reason', (input, error) => {
    expect(parseSite(input)).toEqual({ error })
  })
})

describe(readSite, () => {
  it('rejects an exact host that a listed wildcard already covers', () => {
    expect(readSite('team.atlassian.net', ['*.atlassian.net'])).toEqual({
      error: '*.atlassian.net already includes this site.',
    })
  })

  it('rejects an entry that is already listed', () => {
    expect(readSite('team.atlassian.net', ['team.atlassian.net'])).toEqual({
      error: 'This site is already in the list.',
    })
    expect(readSite('*.atlassian.net', ['*.atlassian.net'])).toEqual({ error: 'This site is already in the list.' })
  })

  it('reads a new site', () => {
    expect(readSite('https://Team.atlassian.net/jira', ['*.example.com'])).toMatchObject({
      entry: 'team.atlassian.net',
      broad: false,
    })
  })
})

describe(matchesSite, () => {
  it('covers the hosts under a wildcard, but not the parent itself or a look-alike', () => {
    expect(matchesSite('*.atlassian.net', 'team.atlassian.net')).toBe(true)
    expect(matchesSite('*.atlassian.net', 'a.b.atlassian.net')).toBe(true)
    expect(matchesSite('*.atlassian.net', 'atlassian.net')).toBe(false)
    expect(matchesSite('*.atlassian.net', 'evilatlassian.net')).toBe(false)
    expect(matchesSite('*.atlassian.net', 'team.atlassian.net.evil.com')).toBe(false)
  })

  it('covers only the entry itself for a host, and a wildcard covers only itself', () => {
    expect(matchesSite('team.atlassian.net', 'team.atlassian.net')).toBe(true)
    expect(matchesSite('team.atlassian.net', 'other.atlassian.net')).toBe(false)
    expect(matchesSite('*.atlassian.net', '*.atlassian.net')).toBe(true)
    expect(matchesSite('*.atlassian.net', '*.evil.net')).toBe(false)
  })
})

describe(isListed, () => {
  it('lists a host when one entry covers it', () => {
    expect(isListed(['*.atlassian.net'], 'team.atlassian.net')).toBe(true)
    expect(isListed(['x.example.com'], 'team.atlassian.net')).toBe(false)
  })
})

describe(storedEntry, () => {
  it('keeps old values that still parse, in canonical form', () => {
    expect(storedEntry('Team.Atlassian.net')).toBe('team.atlassian.net')
    expect(storedEntry('https://*.atlassian.net/*')).toBe('*.atlassian.net')
  })

  it('drops values that no longer parse', () => {
    expect(storedEntry('*')).toBeNull()
    expect(storedEntry(42)).toBeNull()
    expect(storedEntry({ toString: 0 })).toBeNull()
  })
})
