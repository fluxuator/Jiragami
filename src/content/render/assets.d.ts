/** Vite inlines a `?inline` style sheet as a string: the content script adds it to the page itself. */
declare module '*.scss?inline' {
  const css: string

  export default css
}

declare module '*.module.scss' {
  const classes: Record<string, string>

  export default classes
}
