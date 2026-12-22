/** One Jira rank change: put `key` right after `after` in the board order. */
export interface RankStep {
  key: string
  after: string
}

/**
 * The rank steps that put the subtasks right under their parent, in the order they already have. Each subtask goes
 * after the one before it (the first one after the parent), so the chain keeps their relative order. Pure: no DOM,
 * no requests.
 */
export function planGather(parentKey: string, keys: string[]): RankStep[] {
  const steps: RankStep[] = []
  const seen = new Set<string>([parentKey])
  let anchor = parentKey

  for (const key of keys) {
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    steps.push({ key, after: anchor })
    anchor = key
  }

  return steps
}
