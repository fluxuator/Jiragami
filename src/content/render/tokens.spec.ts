import { JIRA_TOKENS, missingTokens } from 'content/render/tokens'
import { readFileSync } from 'node:fs'

const usedTokens = (file: string): string[] =>
  [...readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(/--ds-[a-z][a-z0-9-]*/g)].map((match) => match[0])

describe('JIRA_TOKENS', () => {
  it('lists every Jira token the stylesheets use, once', () => {
    const used = [...new Set([...usedTokens('./styles.css'), ...usedTokens('./title-tags.css')])].sort()

    expect([...JIRA_TOKENS].sort()).toEqual(used)
  })
})

describe('missingTokens', () => {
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
