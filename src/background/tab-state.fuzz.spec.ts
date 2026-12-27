import { parseTabRecords } from 'background/tab-state'
import * as fc from 'fast-check'
import { readFacts } from 'shared/jira-facts'

describe(parseTabRecords, () => {
  it('keeps only numbered tabs from any stored value', async () => {
    const stored = fc.oneof(fc.anything(), fc.dictionary(fc.oneof(fc.nat().map(String), fc.string()), fc.anything()))

    await fc.assert(
      fc.property(stored, (raw) => {
        for (const id of parseTabRecords(raw).keys()) {
          expect(Number.isInteger(id)).toBe(true)
        }
      })
    )
  })
})

describe(readFacts, () => {
  it('takes only short texts from any answer of a page', async () => {
    const answer = fc.record({
      build: fc.anything(),
      adapter: fc.string(),
      api: fc.string(),
      hosting: fc.string(),
      language: fc.string(),
      extra: fc.string(),
    })

    await fc.assert(
      fc.property(fc.oneof(fc.anything(), answer), (value) => {
        const facts = readFacts(value)

        expect(Object.values(facts ?? {}).every((text) => typeof text === 'string' && text.length <= 40)).toBe(true)
        expect(facts && 'extra' in facts).toBeFalsy()
      })
    )
  })
})
