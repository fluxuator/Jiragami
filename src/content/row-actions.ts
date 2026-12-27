import { Request } from 'content/jira-request'
import { gatherUnderParent } from 'content/ranks'
import { subtaskCount } from 'content/render/summary-text'
import { showToast } from 'content/render/toast'
import { MoveResult } from 'content/transitions'

/** The actions of the summary row of a parent card: gather its subtasks, then hide and show their cards. */
export interface RowActions {
  /** True while Jira ranks the subtasks of this parent. */
  gathering: (parent: string) => boolean
  /** Why the last gather of this parent did not move every subtask. */
  gatherError: (parent: string) => string | undefined
  /** True while the gathered cards of this parent are out of sight. Without a click, the column decides. */
  hidden: (parent: string, column: string | null) => boolean
  onToggleHidden: (parent: string, column: string | null) => void
  /** Forgets what the user clicked in this column, so its default counts again. */
  resetHidden: (column: string | null) => void
  /**
   * Moves the subtasks under the parent. With `loose`, the ones at the start that stand there already get no request.
   * The answer is empty when a gather of this parent runs already.
   */
  gather: (parent: string, keys: string[], loose?: string[]) => Promise<MoveResult[]>
  onGather: (parent: { key: string }, keys: string[]) => void
}

export interface RowActionDeps {
  /** Jira ranked these subtasks after the parent: the board shows the new order. */
  gathered: (parent: string, keys: string[]) => void
  /** Draws the board again, after a change that only the extension knows. */
  redraw: () => void
  /** True when gathered cards of this column are out of sight by default. */
  hidesColumn: (column: string | null) => boolean
  request?: Request
}

export function createRowActions(deps: RowActionDeps): RowActions {
  const gathers = new Set<string>()
  /** The parents where the user turned the default of the column around, with the column where that was. */
  const flipped = new Map<string, string | null>()
  const gatherErrors = new Map<string, string>()

  const hidden = (parent: string, column: string | null): boolean =>
    deps.hidesColumn(column) !== (flipped.has(parent) && flipped.get(parent) === column)

  async function gather(parent: string, keys: string[], loose: string[] = keys): Promise<MoveResult[]> {
    if (gathers.has(parent)) {
      return []
    }
    gathers.add(parent)
    gatherErrors.delete(parent)
    flipped.delete(parent)
    deps.redraw()

    const first = keys.findIndex((key) => loose.includes(key))
    const placed = keys.slice(0, Math.max(first, 0))
    const results = await gatherUnderParent(placed.at(-1) ?? parent, keys.slice(placed.length), deps.request)
    const moved = results.filter((result) => result.ok).map((result) => result.key)
    const failed = results.filter((result) => !result.ok).map((result) => result.key)

    gathers.delete(parent)
    if (failed.length > 0) {
      gatherErrors.set(
        parent,
        `${moved.length} of ${subtaskCount(results.length)} moved under ${parent}. Jira did not move ${failed.length}: ${failed.join(', ')}.`
      )
    }
    if (moved.length > 0) {
      deps.gathered(parent, [...placed, ...moved])
    }
    deps.redraw()

    return results
  }

  return {
    hidden,
    onToggleHidden(parent, column) {
      if (flipped.get(parent) === column && flipped.has(parent)) {
        flipped.delete(parent)
      } else {
        flipped.set(parent, column)
      }
      deps.redraw()
    },
    resetHidden(column) {
      for (const [parent, place] of flipped) {
        if (place === column) {
          flipped.delete(parent)
        }
      }
    },
    gathering: (parent) => gathers.has(parent),
    gatherError: (parent) => gatherErrors.get(parent),
    gather,
    onGather(parent, keys) {
      void gather(parent.key, keys).then((results) => {
        if (results.length > 0 && results.every((result) => result.ok)) {
          showToast(`${subtaskCount(results.length)} moved under ${parent.key}.`, 'success')
        }
      })
    },
  }
}
