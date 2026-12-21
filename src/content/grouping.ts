import { Category, ChildList, IssueInfo } from 'content/issues'
import { GroupingMode } from 'shared/settings'

/** The part of a board card that grouping needs. */
export interface CardPlace {
  key: string
  parentKey: string | null
  column: string | null
  lane: number | null
}

export interface GroupInput {
  /** Cards in Jira order. */
  cards: CardPlace[]
  info: (key: string) => IssueInfo | undefined
  children: (parent: string) => ChildList | undefined
  mode: GroupingMode
}

export interface GroupedChild {
  key: string
  /** 1 for a subtask of the parent, 2 for a subtask of that subtask. */
  depth: number
  /** True when the card is in the column and swimlane of the parent. Always true in "within column". */
  samePlace: boolean
}

export interface ParentGroup {
  key: string
  /** The cards that are hidden and shown inside the parent, in Jira order. */
  grouped: GroupedChild[]
  /** Direct subtasks that Jira or the board knows about. */
  total: number
  /** False when the total can be too small (Jira did not answer, or did not return the full list). */
  complete: boolean
  /** Counts by status category, or null when a category is unknown: then no progress is shown. */
  counts: Record<Category, number> | null
  /** Direct subtasks with a card in another column or swimlane, not grouped. */
  elsewhere: number
  /** Direct subtasks without a card on the board (filtered out, or not drawn yet by Jira). */
  offBoard: number
  /** Direct subtasks that are not grouped (other columns, swimlanes, or off the board), in Jira rank order. */
  others: string[]
}

export interface GroupResult {
  groups: Map<string, ParentGroup>
  /** Keys of the cards to hide: they are shown inside their parent. */
  hidden: Set<string>
  /** Subtask card key -> parent key, for a subtask that stays in its own place while its parent is on the board. */
  markers: Map<string, string>
}

const samePlace = (a: CardPlace, b: CardPlace): boolean =>
  a.column !== null && a.lane === b.lane && a.column === b.column

/**
 * Decides which cards go under which parent card. The place of a card comes only from the board markup. A card
 * with an unknown column is never grouped "within column". A status name never gives a column.
 * Only cards that are on the board are grouped, so a filtered-out ticket never appears.
 */
export function groupCards({ cards, info, children, mode }: GroupInput): GroupResult {
  const byKey = new Map(cards.map((card) => [card.key, card]))
  const kids = new Map<string, CardPlace[]>()

  for (const card of cards) {
    if (card.parentKey && card.parentKey !== card.key && byKey.has(card.parentKey)) {
      kids.set(card.parentKey, [...(kids.get(card.parentKey) ?? []), card])
    }
  }

  const groupable = (child: CardPlace, parent: CardPlace): boolean => mode === 'parent' || samePlace(child, parent)
  const hidden = new Set<string>()
  const markers = new Map<string, string>()
  const groups = new Map<string, ParentGroup>()

  // Broken data can make a loop (A is the parent of B, B of A). Nothing in a loop is hidden: no card may vanish.
  const inLoop = (card: CardPlace): boolean => {
    const seen = new Set([card.key])

    for (let key = card.parentKey; key !== null; key = byKey.get(key)?.parentKey ?? null) {
      if (seen.has(key)) {
        return true
      }
      seen.add(key)
    }

    return false
  }
  const isGrouped = (card: CardPlace): boolean => {
    const parent = card.parentKey ? byKey.get(card.parentKey) : undefined

    return parent !== undefined && groupable(card, parent) && !inLoop(card)
  }

  for (const card of cards) {
    if (isGrouped(card)) {
      hidden.add(card.key)
    } else if (card.parentKey && byKey.has(card.parentKey) && mode === 'column') {
      markers.set(card.key, card.parentKey)
    }
  }

  for (const root of cards) {
    if (hidden.has(root.key)) {
      continue
    }

    const grouped = collect({ root, kids, hidden, seen: new Set([root.key]) }, root, 1)
    const group = summarize(root, grouped, kids.get(root.key) ?? [], { info, list: children(root.key) })

    if (group.total > 0) {
      groups.set(root.key, group)
    }
  }

  return { groups, hidden, markers }
}

interface Walk {
  root: CardPlace
  kids: Map<string, CardPlace[]>
  hidden: Set<string>
  seen: Set<string>
}

function collect(walk: Walk, parent: CardPlace, depth: number): GroupedChild[] {
  const { root, kids, hidden, seen } = walk
  const result: GroupedChild[] = []

  for (const child of kids.get(parent.key) ?? []) {
    if (hidden.has(child.key) && !seen.has(child.key)) {
      seen.add(child.key)
      result.push({ key: child.key, depth, samePlace: samePlace(child, root) })
      result.push(...collect(walk, child, depth + 1))
    }
  }

  return result
}

function summarize(
  root: CardPlace,
  grouped: GroupedChild[],
  directCards: CardPlace[],
  { info, list }: { info: (key: string) => IssueInfo | undefined; list: ChildList | undefined }
): ParentGroup {
  const keys = new Set([...(list?.keys ?? []), ...directCards.map((card) => card.key)])
  const onBoard = new Set(directCards.map((card) => card.key))
  const groupedKeys = new Set(grouped.map((child) => child.key))
  const counts: Record<Category, number> = { todo: 0, progress: 0, done: 0 }
  let known = true

  for (const key of keys) {
    const category = info(key)?.category

    if (category) {
      counts[category] += 1
    } else {
      known = false
    }
  }

  return {
    key: root.key,
    grouped,
    total: keys.size,
    complete: list?.complete === true,
    counts: known ? counts : null,
    elsewhere: [...onBoard].filter((key) => !groupedKeys.has(key)).length,
    offBoard: [...keys].filter((key) => !onBoard.has(key)).length,
    others: [...keys].filter((key) => !groupedKeys.has(key)),
  }
}
