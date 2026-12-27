import { ParentGroup } from 'content/grouping'

/** "5 subtasks" or "1 subtask". */
export const subtaskCount = (count: number): string => `${count} subtask${count === 1 ? '' : 's'}`

/** The number of subtasks of a parent. "+" says that more may exist. */
export const countText = (group: ParentGroup): string =>
  group.complete ? subtaskCount(group.total) : `${group.total}+ subtasks`

/** "3981" for "DEMO-3981" under a DEMO parent. Other projects keep the full key. */
export function shortKey(key: string, parentKey: string): string {
  const project = (value: string): string => value.slice(0, value.lastIndexOf('-'))

  return project(key) === project(parentKey) ? key.slice(key.lastIndexOf('-') + 1) : key
}
