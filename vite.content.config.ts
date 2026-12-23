import { resolve } from 'node:path'
import { defineConfig } from 'vite'

import { loadDevProfile } from './scripts/dev-profile.ts'

const root = import.meta.dirname
const src = (dir: string): string => resolve(root, 'src', dir)

const isDevelopmentBuild = (mode: string): boolean =>
  mode === 'development' || process.env.NODE_ENV === 'development' || process.env.DEV_BUILD === '1'

// The content script as one self-contained classic file (IIFE), written next to the main build.
export default defineConfig(({ mode }) => {
  const dev = isDevelopmentBuild(mode)
  const profile = dev ? loadDevProfile(root) : null

  return {
    publicDir: false,
    oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
    define: {
      JIRAGAMI_DEV_PROFILE: JSON.stringify(profile),
    },
    resolve: {
      alias: [
        ...(dev
          ? []
          : [{ find: /^shared\/dev-profile$/, replacement: resolve(root, 'src/shared/dev-profile.stub.ts') }]),
        { find: 'shared', replacement: src('shared') },
        { find: 'content', replacement: src('content') },
      ],
    },
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      target: 'chrome120',
      lib: { entry: resolve(root, 'src/content/index.ts'), formats: ['iife'], name: 'jiragami' },
      rolldownOptions: { output: { entryFileNames: 'content.js', codeSplitting: false } },
    },
  }
})
