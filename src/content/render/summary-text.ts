import { ParentGroup } from 'content/grouping'

/** "5 subtasks" or "1 subtask". "+" says that more may exist. */
export function countText(group: ParentGroup): string {
  const more = group.complete ? '' : '+'

  return `${group.total}${more} subtask${group.total === 1 && group.complete ? '' : 's'}`
}

/** "3981" for "DEMO-3981" under a DEMO parent. Other projects keep the full key. */
export function shortKey(key: string, parentKey: string): string {
  const project = (value: string): string => value.slice(0, value.lastIndexOf('-'))

  return project(key) === project(parentKey) ? key.slice(key.lastIndexOf('-') + 1) : key
}
