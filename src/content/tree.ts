export interface Row<T = HTMLElement> {
  element: T
  key: string
  parentKey: string | null
}

export interface Placement<R extends Row<unknown> = Row> {
  row: R
  /** 0 for a top-level ticket, 1 for a sub-ticket, 2 for a sub-sub-ticket. */
  depth: number
  /** Keys of every ticket above this one, nearest first. */
  ancestors: string[]
  hasChildren: boolean
}

/**
 * Works out the nesting of the rows that are on the page now. A row whose parent is not on the page stays top-level:
 * the page may be virtualized or filtered, and a ticket must never vanish because its parent is out of view.
 */
export function placeRows<R extends Row<unknown>>(rows: R[]): Placement<R>[] {
  const byKey = new Map(rows.map((row) => [row.key, row]))
  const withChildren = new Set(rows.map((row) => row.parentKey).filter((key) => key !== null && byKey.has(key)))

  return rows.map((row) => {
    const ancestors: string[] = []
    let parent = row.parentKey === null ? undefined : byKey.get(row.parentKey)

    // The length guard stops a cycle in broken data from looping forever.
    while (parent && ancestors.length < rows.length) {
      ancestors.push(parent.key)
      parent = parent.parentKey === null ? undefined : byKey.get(parent.parentKey)
    }

    return { row, depth: ancestors.length, ancestors, hasChildren: withChildren.has(row.key) }
  })
}
