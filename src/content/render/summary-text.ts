import { ParentGroup } from 'content/grouping'

/** "2/5" with the done count, or "5" when the status categories are unknown. "+" says that more may exist. */
export function counterText(group: ParentGroup): string {
  const more = group.complete ? '' : '+'

  return group.counts ? `${group.counts.done}/${group.total}${more}` : `${group.total}${more}`
}

/** "3981" for "DEMO-3981" under a DEMO parent. Other projects keep the full key. */
export function shortKey(key: string, parentKey: string): string {
  const project = (value: string): string => value.slice(0, value.lastIndexOf('-'))

  return project(key) === project(parentKey) ? key.slice(key.lastIndexOf('-') + 1) : key
}
