import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    dedupe: ['preact'],
    tsconfigPaths: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // The disk cache does not see edits to the SCSS partials of a module, so it serves old class maps.
    fsModuleCache: false,
    // Each spec file keeps its own jsdom. vmThreads and isolate: false save too little for their risks.
    experimental: {
      diagnostics: {
        environment: false,
        isolate: false,
      },
    },
    css: {
      include: [/\.module\.scss/],
      modules: {
        classNameStrategy: 'non-scoped',
      },
    },
    include: ['src/**/*.spec.{ts,tsx}', 'scripts/**/*.spec.ts'],
    server: {
      deps: { inline: ['@fluxuator/plugwright'] },
    },
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.spec.{ts,tsx}', 'src/testing/**', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'lcov'],
      thresholds: {
        statements: 87,
        branches: 81,
        functions: 85,
        lines: 87,
      },
    },
  },
})
