import { cardOf } from 'content/board-index'
import { previousHost } from 'content/board-order'
import { IssueInfo } from 'content/issue-info'
import { Board, BoardCard } from 'content/jira-adapter'
import { syncMarks } from 'content/marks'

const INDENTED = 'data-jiragami-indented'
const PARENT_HIDDEN = 'data-jiragami-parent-hidden'

const indented = new Set<HTMLElement>()
const hiddenParentFields = new Set<HTMLElement>()

/** True when `above` is the parent of `card`, or a subtask of it that is already in the block, in the same place. */
function continuesBlock(card: BoardCard, above: BoardCard, inBlock: Set<string>): boolean {
  const attached =
    card.parentKey !== null &&
    (above.key === card.parentKey || (inBlock.has(above.key) && above.parentKey === card.parentKey))

  return (
    attached &&
    above.element.closest('[data-board-column-index]') === card.element.closest('[data-board-column-index]') &&
    above.element.closest('[data-board-row]') === card.element.closest('[data-board-row]')
  )
}

/**
 * Indents a subtask that sits in the block right under its parent: the parent, then its subtasks one after another, in
 * one column and swimlane. Uses the order on the page, not the possibly optimistic placement used for grouping.
 */
export function indentAdjacentCards(board: Board): void {
  const byHost = new Map(board.cards.map((card) => [card.host, card]))
  const next = new Set<HTMLElement>()
  const inBlock = new Set<string>()

  for (const card of board.cards) {
    const previous = previousHost(card.host)
    const above = previous instanceof HTMLElement ? byHost.get(previous) : undefined

    if (above && continuesBlock(card, above, inBlock)) {
      next.add(card.element)
      inBlock.add(card.key)
    }
  }
  syncMarks(indented, next, INDENTED)
}

/** True when the card of `key` stands in the indented block under its parent. */
export function stackedKey(key: string, board: Board): boolean {
  const card = cardOf(board, key)

  return card !== undefined && indented.has(card.element)
}

/** The field of a card that shows the parent. Found by the parent key, because its name is in the language of the user. */
function parentField(card: HTMLElement, parentKey: string): HTMLElement | undefined {
  const key = new RegExp(`(^|[^A-Z0-9])${parentKey}(?!\\d)`)

  return [...card.querySelectorAll<HTMLElement>('[role="group"]')].find(
    (group) => !group.querySelector('a[data-board-card-link]') && key.test(group.textContent)
  )
}

/** Hides the Parent field of an indented subtask: the parent is right above it. */
export function hideParentFields(board: Board, info: (key: string) => IssueInfo | undefined): void {
  const next = new Set<HTMLElement>()

  for (const card of board.cards) {
    if (!indented.has(card.element) || !info(card.key)?.issueType?.subtask) {
      continue
    }

    const parent = card.parentKey ? parentField(card.element, card.parentKey) : undefined

    if (parent) {
      next.add(parent)
    }
  }
  syncMarks(hiddenParentFields, next, PARENT_HIDDEN)
}

export function clearIndents(): void {
  syncMarks(hiddenParentFields, new Set(), PARENT_HIDDEN)
  syncMarks(indented, new Set(), INDENTED)
}
