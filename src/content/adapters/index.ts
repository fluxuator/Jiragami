import { board202612 } from 'content/adapters/board-2026-12'
import { boardRoles } from 'content/adapters/board-roles'
import { genericLinks } from 'content/adapters/generic-links'
import { BoardAdapter } from 'content/adapters/types'

/** Newest exact adapter first, the broad fallback last. */
export const ADAPTERS: readonly BoardAdapter[] = [boardRoles, board202612, genericLinks]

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
