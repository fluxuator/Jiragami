import { cardOf } from 'content/board-index'
import { columnSubtasks } from 'content/gatherable'
import { GroupResult } from 'content/grouping'
import { stackedKey } from 'content/indent'
import { Board } from 'content/jira-adapter'
import { ColumnPlace } from 'content/render/overview'

const GAP_PROPERTY = '--jiragami-list-gap'

const hiddenCards = new Set<HTMLElement>()

interface HideInput {
  /** True while the cards of this parent, which stands in this column, are out of sight. */
  hidden: (parent: string, column: string | null) => boolean
  columnOf: (key: string) => ColumnPlace | undefined
}

/**
 * Keeps the cards under a parent out of sight while the user wants that. The cards stay where they are. While a
 * subtask of the column stands away, everything shows: the button then offers to gather it.
 */
export function hideCards(board: Board, result: GroupResult, { hidden, columnOf }: HideInput): void {
  const out = new Set<HTMLElement>()

  for (const group of result.groups.values()) {
    if (!hidden(group.key, cardOf(board, group.key)?.column ?? null)) {
      continue
    }

    const { keys, loose } = columnSubtasks(group, board, columnOf)

    if (keys.length === 0 || loose.length > 0) {
      continue
    }
    for (const { key } of group.grouped) {
      const card = cardOf(board, key)

      if (card && stackedKey(key, board)) {
        out.add(card.host)
      }
    }
  }
  showCards(out)

  // The space between two cards of the list goes away with the card. All gaps are read before the first write.
  const added = [...out].filter((host) => !hiddenCards.has(host))
  const gaps = added.map((host) => getComputedStyle(host.parentElement!).rowGap || '0px')

  added.forEach((host, index) => {
    host.style.setProperty(GAP_PROPERTY, gaps[index]!)
    host.setAttribute('data-jiragami-hidden', '')
    hiddenCards.add(host)
  })
}

/** Shows the hidden cards again, all of them or the ones that are not in `keep`. A drag needs every card. */
export function showCards(keep: ReadonlySet<HTMLElement> = new Set()): void {
  for (const host of hiddenCards) {
    if (!keep.has(host)) {
      host.removeAttribute('data-jiragami-hidden')
      host.style.removeProperty(GAP_PROPERTY)
      hiddenCards.delete(host)
    }
  }
}
