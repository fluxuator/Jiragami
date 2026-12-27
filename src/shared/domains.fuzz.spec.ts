import * as fc from 'fast-check'
import { parseSite, readSite } from 'shared/domains'

/** Arbitrary text, and text close to a site address, so that the parser is also reached past its first checks. */
const address = fc.oneof(
  fc.string(),
  fc
    .tuple(
      fc.constantFrom('', 'https://', 'http://', 'HTTPS://'),
      fc.constantFrom('', '*.', '**.'),
      fc.domain(),
      fc.constantFrom('', '/', '/*', '/jira?a=1#b', ':443', '.', ' ')
    )
    .map((parts) => parts.join(''))
)

describe(parseSite, () => {
  it('returns an error or an entry that reads back as itself', async () => {
    await fc.assert(
      fc.property(address, (input) => {
        const parsed = parseSite(input)

        if ('error' in parsed) {
          return
        }
        expect(parsed.pattern).toBe(`https://${parsed.entry}/*`)
        expect(parseSite(parsed.entry)).toEqual(parsed)
      })
    )
  })
})

describe(readSite, () => {
  it('never adds an entry twice', async () => {
    await fc.assert(
      fc.property(address, fc.array(address), (input, entries) => {
        const read = readSite(input, entries)

        expect('entry' in read && entries.includes(read.entry)).toBe(false)
      })
    )
  })
})
