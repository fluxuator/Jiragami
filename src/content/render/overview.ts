import { ParentGroup } from 'content/grouping'
import { StatusGroup } from 'content/status-groups'

/** Where a subtask sits on the board: the column index (the order of the columns) and the column name, if known. */
export interface ColumnPlace {
  index: number
  name: string | null
}

/** All direct subtasks: the grouped ones and the others. The summary and its popover count them all. */
export function directKeys(group: ParentGroup): string[] {
  return [
    ...new Set([...group.grouped.filter((child) => child.depth === 1).map((child) => child.key), ...group.others]),
  ]
}

/** The overview groups: the board columns in board order, or the statuses when a subtask has no known column. */
export function overviewGroups(
  keys: string[],
  columnOf: ((key: string) => ColumnPlace | undefined) | undefined,
  parentColumn: number | null | undefined
): { groups: StatusGroup[]; currentId?: string } {
  const byIndex = new Map<number, StatusGroup>()

  for (const key of keys) {
    const place = columnOf?.(key)
    const index = place?.index ?? Number.MAX_SAFE_INTEGER
    const group = byIndex.get(index) ?? {
      id: `col:${index}`,
      name: place?.name ?? (place ? `Column ${index + 1}` : 'Other'),
      category: null,
      tone: 'neutral' as const,
      keys: [],
    }

    group.keys.push(key)
    byIndex.set(index, group)
  }

  const groups = [...byIndex.entries()].sort(([a], [b]) => a - b).map(([, group]) => group)
  const currentId = parentColumn === null || parentColumn === undefined ? undefined : `col:${parentColumn}`

  return { groups, currentId }
}

/** The subtasks of the parent's column that are grouped under it: the ones "Gather subtasks" can move. */
export function gatherKeys(
  group: ParentGroup,
  columnOf: ((key: string) => ColumnPlace | undefined) | undefined,
  parentColumn: number | null | undefined
): string[] {
  const overview = overviewGroups(directKeys(group), columnOf, parentColumn)
  const column = overview.groups.find((item) => item.id === overview.currentId)
  const grouped = new Set(group.grouped.filter((child) => child.depth === 1).map((child) => child.key))

  return column?.keys.filter((key) => grouped.has(key)) ?? []
}
