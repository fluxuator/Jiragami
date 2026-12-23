import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, Plugin } from 'vite'

import { loadDevProfile } from './scripts/dev-profile.ts'
import { isChromeVersion, nextDevVersion } from './scripts/dev-version.ts'

const root = import.meta.dirname
const src = (dir: string): string => resolve(root, 'src', dir)

const isDevelopmentBuild = (mode: string): boolean =>
  mode === 'development' || process.env.NODE_ENV === 'development' || process.env.DEV_BUILD === '1'

// Local test builds only. `pnpm build:dev` numbers each build <manifest version>.<n>. EXTENSION_VERSION=0.3.0.7 sets
// the version by hand. The committed manifest is never changed, and a release build sets neither variable.
const versionOverride: Plugin = {
  name: 'jiragami-version-override',
  apply: 'build',
  closeBundle() {
    const version = process.env.EXTENSION_VERSION ?? (process.env.DEV_BUILD === '1' ? nextDevVersion(root) : undefined)

    if (!version) {
      return
    }
    if (!isChromeVersion(version)) {
      throw new Error(`EXTENSION_VERSION "${version}" is not a Chrome version (up to four integers, each 0 to 65535)`)
    }

    const manifestPath = resolve(root, 'dist/manifest.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { version: string }

    manifest.version = version
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  },
}

// Vite mirrors the source tree for HTML entries (dist/src/options/options.html). Lift it so manifest paths stay short.
const liftHtmlEntries: Plugin = {
  name: 'jiragami-lift-html-entries',
  apply: 'build',
  closeBundle() {
    const nested = resolve(root, 'dist/src')

    if (!existsSync(nested)) {
      return
    }
    for (const entry of readdirSync(nested)) {
      renameSync(join(nested, entry), join(root, 'dist', entry))
    }
    rmSync(nested, { recursive: true, force: true })
  },
}

// The background worker and the options page. The content script has its own build (vite.content.config.ts): a content
// script is a classic script and cannot import chunks.
export default defineConfig(({ mode }) => {
  const dev = isDevelopmentBuild(mode)
  const profile = dev ? loadDevProfile(root) : null

  return {
    publicDir: 'public',
    plugins: [liftHtmlEntries, versionOverride],
    define: {
      JIRAGAMI_DEV_PROFILE: JSON.stringify(profile),
    },
    resolve: {
      alias: [
        // Production source imports these stubs instead of loading the development profile or its action.
        ...(dev
          ? []
          : [
              { find: /^shared\/dev-profile$/, replacement: resolve(root, 'src/shared/dev-profile.stub.ts') },
              { find: /^options\/dev-profile$/, replacement: resolve(root, 'src/options/dev-profile.stub.ts') },
            ]),
        { find: 'shared', replacement: src('shared') },
        { find: 'background', replacement: src('background') },
        { find: 'options', replacement: src('options') },
        // The settings page shows the title prefix badges with the renderer of the board.
        { find: 'content', replacement: src('content') },
      ],
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'chrome120',
      rolldownOptions: {
        input: {
          background: resolve(root, 'src/background/index.ts'),
          options: resolve(root, 'src/options/options.html'),
        },
        output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' },
      },
    },
  }
})
