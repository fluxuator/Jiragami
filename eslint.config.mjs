import a11yConfig from '@fluxuator/eslint-config/a11y'
import reactConfig from '@fluxuator/eslint-config/react'
import reactTypedConfig from '@fluxuator/eslint-config/react/typed'
import reactTestingLibraryConfig from '@fluxuator/eslint-config/react-testing-library'
import vitestConfig from '@fluxuator/eslint-config/vitest'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import checkFile from 'eslint-plugin-check-file'

export default [
  { ignores: ['dist/**', 'release/**', '**/junit.xml'] },
  ...reactConfig,
  ...reactTypedConfig,
  ...reactTestingLibraryConfig,
  ...a11yConfig,
  ...vitestConfig,
  {
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver()],
    },
    rules: {
      'import/no-cycle': 'error',
      'import/no-useless-path-segments': 'error',
      'import/no-self-import': 'error',
      'import/no-relative-packages': 'error',
    },
  },
  {
    files: ['{src,scripts}/**/*.{ts,mjs}'],
    rules: {
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 4],
      'no-console': ['error', { allow: ['warn'] }],
    },
  },
  {
    files: ['{src,scripts}/**/*.{ts,mjs}'],
    ignores: ['**/*.spec.ts', 'src/testing/**'],
    rules: {
      'max-lines': ['error', { max: 350, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['{src,scripts}/**/*.{ts,tsx,mjs}'],
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx,mjs}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '{src,scripts}/**/': 'KEBAB_CASE' }],
    },
  },
  {
    // Preact sets SVG presentation attributes only under their kebab-case names (stroke-width), not camelCase, and it
    // also expects spellcheck in lowercase. The React rule expects the camelCase names, so it is off for the source.
    files: ['src/**/*.tsx'],
    rules: { 'react/dom-no-unknown-property': 'off' },
  },
  {
    // The content script changes the Jira page, so these tests also check the markup itself.
    files: ['src/content/**/*.spec.{ts,tsx}'],
    rules: { 'testing-library/no-node-access': 'off' },
  },
]
