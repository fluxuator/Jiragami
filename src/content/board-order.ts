import { BoardCard } from 'content/jira-adapter'

/**
 * Jira keeps the rank of gathered subtasks, but draws the board in the old order until a reload. This draws the new
 * order with CSS `order` on the list items. No node of Jira is moved.
 */
export interface BoardOrder {
  gathered: (parent: string, keys: string[]) => void
  /** Sets the order in the page and returns the cards as the page shows them. */
  apply: (cards: BoardCard[]) => BoardCard[]
  /** Removes every `order`, the gathered subtasks stay known. */
  reset: () => void
  /** Removes every `order` and forgets the gathered subtasks. */
  clear: () => void
}

/** The element that the page shows right before `host`. */
export function previousHost(host: HTMLElement): Element | null {
  if (host.style.order === '') {
    return host.previousElementSibling
  }

  const wanted = String(Number(host.style.order) - 1)

  return (
    [...(host.parentElement?.children ?? [])].find(
      (item) => item instanceof HTMLElement && item.style.order === wanted
    ) ?? null
  )
}

/** The children of one list with the gathered subtasks right after their parent. */
function arrange(list: Element, parents: [Element, Element[]][]): Element[] {
  let shown = [...list.children]

  for (const [parent, subtasks] of parents) {
    const moving = subtasks.filter((item) => list.contains(item))

    shown = shown.filter((item) => !moving.includes(item))
    shown.splice(shown.indexOf(parent) + 1, 0, ...moving)
  }

  return shown
}

/** True when the cards that both lists have stand in the same order. */
function sameOrder(before: string[], after: string[]): boolean {
  const common = after.filter((key) => before.includes(key))

  return before.filter((key) => after.includes(key)).every((key, index) => key === common[index])
}

export function createBoardOrder(): BoardOrder {
  // `drawn` is the order of Jira's nodes in the list of the parent, as it was at the first draw after the gather.
  const memory = new Map<string, { keys: string[]; drawn?: string[] }>()
  const ordered = new Set<HTMLElement>()

  /** The wanted `order` of every list child. A list that Jira already draws in that order needs none. */
  function wanted(cards: BoardCard[]): Map<HTMLElement, string> {
    const hosts = new Map(cards.map((card) => [card.key, card.host]))
    const lists = new Map<Element, [Element, Element[]][]>()

    for (const [parentKey, gather] of memory) {
      const parent = hosts.get(parentKey)
      const list = parent?.parentElement

      if (parent && list) {
        const drawn = cards.filter((card) => card.host.parentElement === list).map((card) => card.key)

        // Jira draws another order only after it loaded the board again, and then its order is the true one.
        if (gather.drawn && !sameOrder(gather.drawn, drawn)) {
          memory.delete(parentKey)
          continue
        }
        gather.drawn = drawn

        const subtasks = gather.keys
          .flatMap((key) => hosts.get(key) ?? [])
          .filter((host) => host.parentElement === list)

        lists.set(list, [...(lists.get(list) ?? []), [parent, subtasks]])
      }
    }

    const next = new Map<HTMLElement, string>()

    for (const [list, parents] of lists) {
      const shown = arrange(list, parents)

      if (shown.some((item, index) => item !== list.children[index])) {
        shown.forEach((item, index) => next.set(item as HTMLElement, String(index)))
      }
    }

    return next
  }

  function write(next: Map<HTMLElement, string>): void {
    for (const item of ordered) {
      if (!next.has(item)) {
        item.style.order = ''
        ordered.delete(item)
      }
    }
    for (const [item, order] of next) {
      if (item.style.order !== order) {
        item.style.order = order
      }
      ordered.add(item)
    }
  }

  const reset = (): void => write(new Map())

  return {
    gathered(parent, keys) {
      // A card from an earlier gather that did not move now keeps its rank, behind the ones that did.
      const earlier = memory.get(parent)?.keys.filter((key) => !keys.includes(key)) ?? []

      memory.set(parent, { keys: [...keys, ...earlier] })
    },
    apply(cards) {
      write(wanted(cards))

      // The cards of one list follow each other on the page, so a sort inside the list keeps the rest in place.
      return [...cards].sort((a, b) =>
        a.host.parentElement === b.host.parentElement ? Number(a.host.style.order) - Number(b.host.style.order) : 0
      )
    },
    reset,
    clear() {
      memory.clear()
      reset()
    },
  }
}
