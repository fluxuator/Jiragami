import { defineExtension } from '@fluxuator/plugwright/bundler'
import { resolve } from 'node:path'

import { loadDevProfile } from './scripts/dev-profile.ts'
import { manifest } from './src/manifest.ts'

const root = import.meta.dirname
const src = (dir: string): string => resolve(root, 'src', dir)

export default defineExtension({
  manifest,
  bundler: {
    // A flat dist/: the unpacked extension and the release archive come from this folder.
    outDirTemplate: '',
    publicDir: 'public',
    vite: ({ mode, command }) => {
      // Only `pw dev` and `pnpm build:dev` read the local profile.
      const dev = command === 'serve' || mode === 'development' || process.env.DEV_BUILD === '1'
      // Production source imports these stubs instead of loading the development profile or its action.
      const stubs = dev
        ? []
        : [
            { find: /^shared\/dev-profile$/, replacement: resolve(root, 'src/shared/dev-profile.stub.ts') },
            { find: /^options\/dev-profile$/, replacement: resolve(root, 'src/options/dev-profile.stub.ts') },
          ]

      return {
        define: { JIRAGAMI_DEV_PROFILE: JSON.stringify(dev ? loadDevProfile(root) : null) },
        resolve: {
          alias: [
            ...stubs,
            { find: 'shared', replacement: src('shared') },
            { find: 'background', replacement: src('background') },
            { find: 'options', replacement: src('options') },
            // The settings page shows the title prefix badges with the renderer of the board.
            { find: 'content', replacement: src('content') },
          ],
        },
      }
    },
  },
})
