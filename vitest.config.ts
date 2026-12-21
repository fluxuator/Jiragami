import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

const src = (dir: string): string => resolve(import.meta.dirname, 'src', dir)

export default defineConfig({
  resolve: {
    alias: {
      shared: src('shared'),
      background: src('background'),
      content: src('content'),
      options: src('options'),
      testing: src('testing'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.spec.ts', 'scripts/**/*.spec.ts'],
  },
})
