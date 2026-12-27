// Zips dist/ into release/jiragami-<version>.zip, the file attached to the GitHub release.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'

const argument: string | undefined = process.argv[2]

if (!argument) {
  throw new Error('package-extension: a version argument is required')
}

// A content script is a classic script. A module statement in it would break it without any error here.
if (/^\s*(import|export)\b/m.test(readFileSync('dist/jira.js', 'utf8'))) {
  throw new Error('package-extension: dist/jira.js must be a classic script without import or export')
}

const archive = `release/jiragami-${argument}.zip`

mkdirSync('release', { recursive: true })
rmSync(archive, { force: true })
execFileSync('zip', ['-qr', `../${archive}`, '.'], { cwd: 'dist', stdio: 'inherit' })
