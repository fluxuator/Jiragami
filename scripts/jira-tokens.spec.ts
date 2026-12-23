import { resolve } from 'node:path'

import { JIRA_TOKENS } from '../src/content/render/tokens.ts'

import { buildTokensCss, tokensCssFromPackage } from './jira-tokens.ts'

const root = resolve(import.meta.dirname, '..')

describe('buildTokensCss', () => {
  it('writes each token with the first value that a source gives, in lower case', () => {
    const sources = ['--ds-text: #172B4D;', '--ds-text: #000; --ds-surface: #FFFFFF;']

    expect(buildTokensCss(sources, ['--ds-text', '--ds-surface'], '1.0.0')).toContain(
      ':root {\n  --ds-text: #172b4d;\n  --ds-surface: #ffffff;\n}\n'
    )
  })

  it('does not match a token inside the name of another token', () => {
    const sources = ['--ds-text-subtle: #505258;']

    expect(() => buildTokensCss(sources, ['--ds-text'], '1.0.0')).toThrow('--ds-text has no value')
  })

  it('fails when a token has no value, so a removed token is seen at once', () => {
    expect(() => buildTokensCss(['--ds-text: #fff;'], ['--ds-text', '--ds-gone'], '1.0.0')).toThrow(
      '--ds-gone has no value in @atlaskit/tokens 1.0.0'
    )
  })
})

describe('tokensCssFromPackage', () => {
  it('gives a value for every Jira token from the installed @atlaskit/tokens', () => {
    const css = tokensCssFromPackage(root)

    for (const name of JIRA_TOKENS) {
      expect(css).toContain(`  ${name}: `)
    }
  })
})
