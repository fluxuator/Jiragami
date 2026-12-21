import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const src = (dir: string): string => resolve(import.meta.dirname, 'src', dir)

// The content script as one self-contained classic file (IIFE), written next to the main build.
export default defineConfig({
  publicDir: false,
  resolve: { alias: { shared: src('shared'), content: src('content') } },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome120',
    lib: { entry: resolve(import.meta.dirname, 'src/content/index.ts'), formats: ['iife'], name: 'jiragami' },
    rolldownOptions: { output: { entryFileNames: 'content.js', codeSplitting: false } },
  },
})
