import { KEY_PATTERN } from 'content/adapters/types'
import { ensureStyle, removeStyle } from 'content/render/stylesheet'
import { formatTitle, isTitleFormatted, restoreTitle } from 'content/render/title'
import { TitleTagSettings } from 'shared/title-prefixes'

const BROWSE = new RegExp(`/browse/(${KEY_PATTERN.source})(?:[/?#]|$)`)
const shown = new Set<HTMLElement>()

/** The key of the ticket in the first cell of a row of the subtask table, or null. */
function keyOfRow(row: HTMLElement): string | null {
  const link = row.querySelector('a[href*="/browse/"]')

  return BROWSE.exec(link?.getAttribute('href') ?? '')?.[1] ?? null
}

/**
 * The summary of a subtask row: the first text-only element of the first cell that is not the key and not a link or
 * a button. Jira keeps the summary in the same cell as the key.
 */
function summaryCellOf(row: HTMLElement, key: string): HTMLElement | null {
  const cell = row.querySelector('th, td')

  if (!cell) {
    return null
  }

  return (
    [...cell.querySelectorAll<HTMLElement>('div, span, p')].find(
      (element) =>
        // Our own formatting adds children, so an element we formatted is recognised by its mark.
        (isTitleFormatted(element) ||
          (element.childNodes.length === 1 && element.firstChild?.nodeType === Node.TEXT_NODE)) &&
        element.textContent.trim() !== key &&
        !element.closest('a, button')
    ) ?? null
  )
}

/**
 * Shows the tags of the ticket title (the heading) and of the subtask summaries in the subtask table of the issue
 * page, as the cards show them. Only the display changes: the text stays in the element.
 */
export function foldIssuePage(root: ParentNode, settings: TitleTagSettings): void {
  const next = new Set<HTMLElement>(root.querySelectorAll<HTMLElement>('h1'))

  for (const row of root.querySelectorAll<HTMLElement>('table tbody tr')) {
    const key = keyOfRow(row)
    const cell = key ? summaryCellOf(row, key) : null

    if (cell) {
      next.add(cell)
    }
  }
  for (const element of shown) {
    if (!next.has(element)) {
      restoreTitle(element)
      shown.delete(element)
    }
  }
  for (const element of next) {
    if (formatTitle(element, settings)) {
      shown.add(element)
    }
  }
  if (shown.size > 0) {
    ensureStyle()
  }
}

/** Puts back the exact text of every title that this module formatted. */
export function unfoldIssuePage(): void {
  for (const element of shown) {
    restoreTitle(element)
  }
  shown.clear()
  removeStyle()
}
