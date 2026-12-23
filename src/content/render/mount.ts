import { JSX, render } from 'preact'

/** Renders a Preact tree into a detached element and returns its root, for code that still works with nodes. */
export function mount<T extends Element = HTMLElement>(tree: JSX.Element): T {
  const host = document.createElement('div')

  render(tree, host)

  return host.firstElementChild as T
}
