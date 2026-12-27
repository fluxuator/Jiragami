import { JIRA_TOKENS, missingTokens } from 'content/render/tokens'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const usedTokens = (file: string): string[] =>
  [...readFileSync(resolve(import.meta.dirname, file), 'utf8').matchAll(/--ds-[a-z][a-z0-9-]*/g)].map(
    (match) => match[0]
  )

const parts = readdirSync(resolve(import.meta.dirname, 'styles'))

describe('Jira token list', () => {
  it('lists every Jira token the stylesheets use, once', () => {
    const used = [
      ...new Set([
        ...parts.flatMap((file) => usedTokens(`./styles/${file}`)),
        ...usedTokens('./title-tags.module.scss'),
      ]),
    ].sort()

    expect([...JIRA_TOKENS].sort()).toEqual(used)
  })
})

describe(missingTokens, () => {
  it('returns the tokens that have no value', () => {
    const values: Record<string, string> = { '--ds-text': '#172b4d', '--ds-border': ' ' }

    expect(missingTokens((name) => values[name] ?? '', ['--ds-text', '--ds-border', '--ds-surface'])).toEqual([
      '--ds-border',
      '--ds-surface',
    ])
  })

  it('finds nothing when Jira defines every token', () => {
    expect(missingTokens(() => '#fff', ['--ds-text', '--ds-surface'])).toEqual([])
  })
})
