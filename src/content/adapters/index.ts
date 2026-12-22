import { board202612Adapter } from 'content/adapters/board-2026-12.adapter.ts'
import { genericLinksAdapter } from 'content/adapters/generic-links.adapter.ts'
import { BoardAdapter } from 'content/adapters/types'

/** The role-based adapter first: no test ids, no class names. A broad fallback last. */
export const ADAPTERS: readonly BoardAdapter[] = [board202612Adapter, genericLinksAdapter]

export interface Detected {
  adapter: BoardAdapter
  cards: HTMLElement[]
}

/** The first adapter that finds at least one card with a ticket key. null when none does. */
export function detectAdapter(
  root: ParentNode,
  adapters: readonly BoardAdapter[] = ADAPTERS,
  pathname: string = window.location.pathname
): Detected | null {
  for (const adapter of adapters) {
    if (adapter.onPath && !adapter.onPath(pathname)) {
      continue
    }

    const cards = adapter.cards(root).filter((card) => adapter.keyOf(card) !== null)

    if (cards.length > 0) {
      return { adapter, cards }
    }
  }

  return null
}
