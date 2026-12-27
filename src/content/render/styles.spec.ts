import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PARTS = resolve(import.meta.dirname, 'styles')
const parts = readdirSync(PARTS)
const css = parts.map((file) => readFileSync(resolve(PARTS, file), 'utf8')).join('\n')

const namesMatching = (pattern: RegExp): string[] => [
  ...new Set([...css.matchAll(pattern)].map((match) => match[1] ?? '')),
]

describe('styles.module.scss', () => {
  it('uses every part in styles/', () => {
    const module = readFileSync(resolve(import.meta.dirname, 'styles.module.scss'), 'utf8')
    const used = [...module.matchAll(/@use 'styles\/([a-z-]+)'/g)].map((match) => `_${match[1]}.scss`)

    expect(used.sort()).toEqual([...parts].sort())
  })

  it('declares in :root every --jiragami variable that the script sets', () => {
    const read = namesMatching(/var\((--jiragami-[a-z-]+)/g)
    const declared = namesMatching(/^\s*(--jiragami-[a-z-]+):/gm)

    expect(read.length).toBeGreaterThan(0)
    expect(declared.sort()).toEqual(read.sort())
  })
})

describe('class names in the SCSS modules', () => {
  it('have no old prefix, which the module class map would not match', () => {
    const tags = readFileSync(resolve(import.meta.dirname, 'title-tags.module.scss'), 'utf8')

    expect(`${css}\n${tags}`.match(/\.jiragami-[a-z-]+/g)).toBeNull()
  })
})

describe('options.module.scss', () => {
  it('keeps the theme class of the page global, so the module does not rename it', () => {
    const options = readFileSync(resolve(import.meta.dirname, '../../options/options.module.scss'), 'utf8')

    expect(options.replaceAll(':global(.dark)', '')).not.toMatch(/\.dark(?![\w-])/)
  })
})
