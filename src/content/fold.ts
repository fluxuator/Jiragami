import { readRows } from 'content/jira-adapter'
import { placeRows } from 'content/tree'

const STYLE_ID = 'jiragami-style'
const CSS = `
[data-jiragami-hidden] { display: none !important; }
[data-jiragami-depth]:not([data-jiragami-depth="0"]) { font-size: 0.92em; }
[data-jiragami-depth]:not([data-jiragami-depth="0"]) .jiragami-key-cell {
  padding-inline-start: calc(var(--jiragami-depth) * 24px);
  position: relative;
}
[data-jiragami-depth]:not([data-jiragami-depth="0"]) .jiragami-key-cell::before {
  content: '';
  position: absolute;
  inset-inline-start: calc(var(--jiragami-depth) * 24px - 14px);
  top: 0;
  height: 50%;
  width: 10px;
  border-inline-start: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  opacity: 0.35;
}
.jiragami-toggle {
  all: unset; cursor: pointer; display: inline-flex; width: 18px; height: 18px; margin-inline-end: 4px;
  align-items: center; justify-content: center; border-radius: 3px; font-size: 10px;
}
.jiragami-toggle:hover { background: rgba(128, 128, 128, 0.25); }
.jiragami-toggle:focus-visible { outline: 2px solid #4688ec; }
`

export interface FoldOptions {
  collapseByDefault: boolean
}

/** Which parents the user opened or closed by hand. A parent that is not here follows `collapseByDefault`. */
const manual = new Map<string, boolean>()

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) {
    return
  }

  const style = document.createElement('style')

  style.id = STYLE_ID
  style.textContent = CSS
  document.head.append(style)
}

function makeToggle(key: string, collapsed: boolean, onToggle: () => void): HTMLButtonElement {
  const button = document.createElement('button')

  button.type = 'button'
  button.className = 'jiragami-toggle'
  button.setAttribute('aria-expanded', String(!collapsed))
  button.setAttribute('aria-label', `${collapsed ? 'Show' : 'Hide'} sub-tickets of ${key}`)
  button.textContent = collapsed ? '▸' : '▾'
  button.addEventListener('click', (event) => {
    event.preventDefault()
    event.stopPropagation()
    manual.set(key, !collapsed)
    onToggle()
  })

  return button
}

function reset(root: ParentNode): void {
  for (const element of root.querySelectorAll<HTMLElement>('[data-jiragami-depth]')) {
    element.removeAttribute('data-jiragami-depth')
    element.removeAttribute('data-jiragami-hidden')
    element.style.removeProperty('--jiragami-depth')
  }
  for (const element of root.querySelectorAll('.jiragami-key-cell')) {
    element.classList.remove('jiragami-key-cell')
  }
  for (const element of root.querySelectorAll('.jiragami-toggle')) {
    element.remove()
  }
}

export function unfold(root: ParentNode = document): void {
  reset(root)
  document.getElementById(STYLE_ID)?.remove()
}

/** Idempotent: it resets the rows it owns and sets them again, so it is safe to run on every DOM change. */
export function fold(options: FoldOptions, root: ParentNode = document): void {
  reset(root)
  ensureStyle()

  const collapsedKeys = new Set<string>()
  const placements = placeRows(readRows(root))
  const rerun = (): void => fold(options, root)

  for (const { row, hasChildren } of placements) {
    if (hasChildren && (manual.get(row.key) ?? options.collapseByDefault)) {
      collapsedKeys.add(row.key)
    }
  }

  for (const { row, depth, ancestors, hasChildren } of placements) {
    const { keyCell } = row

    if (depth === 0 && !hasChildren) {
      continue
    }
    row.element.setAttribute('data-jiragami-depth', String(depth))
    row.element.style.setProperty('--jiragami-depth', String(depth))
    keyCell.classList.add('jiragami-key-cell')
    if (ancestors.some((key) => collapsedKeys.has(key))) {
      row.element.setAttribute('data-jiragami-hidden', '')
    }
    if (hasChildren) {
      keyCell.prepend(makeToggle(row.key, collapsedKeys.has(row.key), rerun))
    }
  }
}
