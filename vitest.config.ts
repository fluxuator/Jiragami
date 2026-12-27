import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

const src = (dir: string): string => resolve(import.meta.dirname, 'src', dir)

export default defineConfig({
  resolve: {
    // One Preact copy for the page and the shared parts.
    dedupe: ['preact'],
    alias: {
      shared: src('shared'),
      background: src('background'),
      content: src('content'),
      options: src('options'),
      popup: src('popup'),
      assets: resolve(import.meta.dirname, 'assets'),
      testing: src('testing'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // Class maps keep the names from the source, so a spec can select by them.
    css: { include: [/\.module\.scss/], modules: { classNameStrategy: 'non-scoped' } },
    include: ['src/**/*.spec.{ts,tsx}', 'scripts/**/*.spec.ts'],
    server: { deps: { inline: ['@fluxuator/plugwright'] } },
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.spec.{ts,tsx}', 'src/testing/**', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'lcov'],
      // A little under the measured coverage, so that a real drop fails the build.
      thresholds: { statements: 87, branches: 81, functions: 85, lines: 87 },
    },
  },
})
