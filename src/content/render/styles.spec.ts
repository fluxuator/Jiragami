import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(import.meta.dirname, 'styles.css'), 'utf8')

const namesMatching = (pattern: RegExp): string[] => [
  ...new Set([...css.matchAll(pattern)].map((match) => match[1] ?? '')),
]

describe('styles.css', () => {
  it('declares in :root every --jiragami variable that the script sets', () => {
    const read = namesMatching(/var\((--jiragami-[a-z-]+)/g)
    const declared = namesMatching(/^\s*(--jiragami-[a-z-]+):/gm)

    expect(read.length).toBeGreaterThan(0)
    expect(declared.sort()).toEqual(read.sort())
  })
})
