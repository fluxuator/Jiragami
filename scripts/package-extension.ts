// Zips dist/ into release/jiragami-<version>.zip, the file attached to the GitLab release.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const argument: string | undefined = process.argv[2]

if (!argument) {
  throw new Error('package-extension: a version argument is required')
}

// Chrome accepts up to four integers and no prerelease suffix, so "1.2.3-beta.1" becomes "1.2.3". "local" keeps the
// manifest version.
const version = argument.split('-')[0] ?? argument

// A content script is a classic script. A module statement in it would break it without any error here.
if (/^\s*(import|export)\b/m.test(readFileSync('dist/content.js', 'utf8'))) {
  throw new Error('package-extension: dist/content.js must be a classic script without import or export')
}

if (version !== 'local') {
  const manifestPath = 'dist/manifest.json'
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { version: string }

  manifest.version = version
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
}

const archive = `release/jiragami-${version}.zip`

mkdirSync('release', { recursive: true })
rmSync(archive, { force: true })
execFileSync('zip', ['-qr', `../${archive}`, '.'], { cwd: 'dist', stdio: 'inherit' })
