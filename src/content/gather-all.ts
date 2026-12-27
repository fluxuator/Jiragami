import { JiraError, jiraIsAway } from 'content/jira-request'
import { subtaskCount } from 'content/render/summary-text'
import { showToast } from 'content/render/toast'
import { MoveResult } from 'content/transitions'

/** A parent, and its subtasks in the same column. */
export interface LooseGroup {
  parent: string
  /** The board column of the parent. */
  column: string | null
  /** All subtasks of the parent's column, in the order that they get under the parent. */
  keys: string[]
  /** The ones that do not stand under the parent yet. */
  loose: string[]
}

export interface GatherProgress {
  /** The parent that Jira works on now, counted from 1. */
  current: number
  total: number
}

interface GatherAllDeps {
  gather: (parent: string, keys: string[], loose: string[]) => Promise<MoveResult[]>
  redraw: () => void
}

export interface GatherAll {
  progress: () => GatherProgress | null
  /** Answers with the first failure. `quiet`: no message after a success, for a gather that nobody clicked. */
  start: (groups: LooseGroup[], options?: { quiet?: boolean }) => Promise<JiraError | undefined>
}

export const looseCount = (groups: LooseGroup[]): number => groups.reduce((sum, { loose }) => sum + loose.length, 0)

function report(moved: number, groups: LooseGroup[], error: JiraError | undefined): void {
  const total = looseCount(groups)

  if (moved === total && !error) {
    showToast(`${subtaskCount(moved)} moved under ${groups.length} parent${groups.length === 1 ? '' : 's'}.`, 'success')
  } else {
    showToast(
      `${moved} of ${subtaskCount(total)} moved. ${error?.message ?? ''}`.trim(),
      moved === 0 ? 'error' : 'warning'
    )
  }
}

/** Gathers the subtasks of many parents, one parent after the other. It ends when Jira answers no request. */
export function createGatherAll({ gather, redraw }: GatherAllDeps): GatherAll {
  let progress: GatherProgress | null = null

  return {
    progress: () => progress,
    async start(groups, { quiet = false } = {}) {
      if (progress || groups.length === 0) {
        return undefined
      }

      let moved = 0
      let error: JiraError | undefined

      for (const [index, { parent, keys, loose }] of groups.entries()) {
        progress = { current: index + 1, total: groups.length }
        redraw()

        const results = await gather(parent, keys, loose)

        moved += results.filter((result) => result.ok && loose.includes(result.key)).length
        error ??= results.find((result) => result.error)?.error
        if (results.some((result) => jiraIsAway(result.error))) {
          break
        }
      }
      progress = null
      if (!quiet || error) {
        report(moved, groups, error)
      }
      redraw()

      return error
    },
  }
}
