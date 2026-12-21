/** Vite inlines a `?inline` style sheet as a string: the content script adds it to the page itself. */
declare module '*.css?inline' {
  const css: string

  export default css
}
