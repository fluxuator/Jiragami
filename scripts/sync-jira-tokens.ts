// Writes src/content/render/jira-tokens.dev.css from the installed @atlaskit/tokens. It runs on `pnpm install`.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { tokensCssFromPackage } from './jira-tokens.ts'

const root = resolve(import.meta.dirname, '..')

writeFileSync(resolve(root, 'src/content/render/jira-tokens.dev.css'), tokensCssFromPackage(root))
