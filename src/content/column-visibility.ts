import { COLUMN, columnHeadingOf } from 'content/adapters/types'

export interface BoardColumn {
  index: number
  name: string
  /** True when this column keeps gathered subtasks out of sight until the user shows them. */
  hidden: boolean
}

interface ColumnVisibilityDeps {
  /** The names of the columns that hide, as the user chose them for this board. Undefined: no choice yet. */
  stored: () => string[] | undefined
  save: (names: string[]) => void
}

export interface ColumnVisibility {
  /** Reads the columns from the page. The other functions use this answer. */
  read: (root: ParentNode) => void
  /** The columns in board order. */
  columns: () => BoardColumn[]
  /** The name in the heading of a column, or null when the page does not show one. */
  nameOf: (column: string | null) => string | null
  hides: (column: string | null) => boolean
  set: (names: string[], hidden: boolean) => void
}

/** Which board columns hide gathered subtasks. Without a choice of the user, only the last column does. */
export function createColumnVisibility({ stored, save }: ColumnVisibilityDeps): ColumnVisibility {
  let headings = new Map<number, string | null>()
  let names = new Map<number, string>()

  function hiding(): string[] {
    const last = names.get(Math.max(...names.keys()))

    return stored() ?? (last === undefined ? [] : [last])
  }

  return {
    read(root) {
      const found = new Map<number, string | null>()

      // Every open swimlane repeats the columns.
      for (const column of root.querySelectorAll<HTMLElement>(COLUMN)) {
        const index = Number(column.dataset.boardColumnIndex)

        if (!found.has(index)) {
          found.set(index, columnHeadingOf(column))
        }
      }
      headings = new Map([...found].sort(([a], [b]) => a - b))
      names = new Map([...headings].map(([index, name]) => [index, name ?? `Column ${index + 1}`]))
    },
    nameOf: (column) => (column === null ? null : (headings.get(Number(column)) ?? null)),
    columns() {
      const hidden = new Set(hiding())

      return [...names].map(([index, name]) => ({ index, name, hidden: hidden.has(name) }))
    },
    hides(column) {
      const name = column === null ? undefined : names.get(Number(column))

      return name !== undefined && hiding().includes(name)
    },
    set(changed, hidden) {
      const others = hiding().filter((other) => !changed.includes(other))

      save(hidden ? [...others, ...new Set(changed)] : others)
    },
  }
}
