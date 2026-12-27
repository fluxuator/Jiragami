import { COLUMN } from 'content/adapters/types'

/** The board filters. Jira needs these names for its own form, and they do not depend on the language of the user. */
const FILTER = 'input[name="search"], input[name="assignee"]'

/** Fields that are not board filters: the site search in the page header, and fields inside the board. */
const ELSEWHERE = 'header, [role="banner"], [data-board-row]'

const isIconBar = (element: Element): boolean =>
  element instanceof HTMLDivElement &&
  element.querySelectorAll('button').length > 1 &&
  element.querySelector('input') === null

/**
 * The group of icon buttons at the end of the board filters. The search starts at the board and goes up to the first
 * element that also holds the filters, so a search field in the site header is never used. From the filter it goes up
 * again, until a group of buttons without a field stands behind it.
 */
export function findToolbar(root: ParentNode): HTMLElement | null {
  let page: Element | null = root.querySelector(COLUMN)
  let filter: Element | undefined

  while (page && !filter) {
    page = page.parentElement
    filter = [...(page?.querySelectorAll(FILTER) ?? [])].find((input) => !input.closest(ELSEWHERE))
  }
  for (
    let node = filter;
    node && node !== page && !node.querySelector(COLUMN);
    node = node.parentElement ?? undefined
  ) {
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
      if (isIconBar(next) && !next.querySelector(COLUMN)) {
        return next as HTMLElement
      }
    }
  }

  return null
}
