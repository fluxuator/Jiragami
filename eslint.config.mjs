import nodeConfig from 'eslint-config-fluxuator/node'
import nodeTypedConfig from 'eslint-config-fluxuator/node/typed'
import vitestConfig from 'eslint-config-fluxuator/vitest'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import checkFile from 'eslint-plugin-check-file'

export default [
  { ignores: ['dist/**', 'release/**', '**/junit.xml'] },
  ...nodeConfig,
  ...nodeTypedConfig,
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
    files: ['{src,scripts}/**/*.{ts,mjs}'],
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,mjs}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '{src,scripts}/**/': 'KEBAB_CASE' }],
    },
  },
]
