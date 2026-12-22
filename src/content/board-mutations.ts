import { COLUMN } from 'content/adapters/types'

const BOARD = COLUMN
const CARD = '[role="listitem"]'
const LINK = 'a[data-board-card-link]'

/** Identify Jira card changes, excluding mutations owned by the extension. */
export function changedBoardKeys(records: MutationRecord[]): string[] {
  const keys = new Set<string>()
  const add = (element: Element): void => {
    const links = element.matches(LINK) ? [element] : [...element.querySelectorAll(LINK)]

    for (const link of links) {
      if (link.closest('[data-jiragami-own]')) {
        continue
      }

      const key = /\/browse\/([A-Z][A-Z0-9]+-\d+)/.exec(link.getAttribute('href') ?? '')?.[1]

      if (key) {
        keys.add(key)
      }
    }
  }

  for (const record of records) {
    const target = record.target instanceof Element ? record.target : record.target.parentElement

    if (!target?.closest(BOARD) || target.closest('[data-jiragami-own]')) {
      continue
    }

    const card = target.closest(CARD)

    if (card) {
      add(card)
    } else {
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node instanceof Element && !node.matches('[data-jiragami-own]')) {
          add(node)
        }
      }
    }
  }

  return [...keys]
}
