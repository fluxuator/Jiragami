/** The title prefix icons are plain SVG files. Vite inlines them at build time, so the content script stays one file. */
declare module '*.svg?raw' {
  const markup: string

  export default markup
}

/** The local development profile, injected by Vite only in development builds. */
declare const JIRAGAMI_DEV_PROFILE: { titlePrefixes?: unknown } | null
