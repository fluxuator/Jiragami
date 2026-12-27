import { cardOf } from 'content/board-index'
import { LooseGroup } from 'content/gather-all'
import { GroupResult, ParentGroup } from 'content/grouping'
import { stackedKey } from 'content/indent'
import { Board } from 'content/jira-adapter'
import { ColumnPlace, gatherKeys } from 'content/render/overview'

type ColumnOf = (key: string) => ColumnPlace | undefined

/** The subtasks in the column of their parent, and the ones of them that do not stand in the block under it. */
export function columnSubtasks(group: ParentGroup, board: Board, columnOf: ColumnOf): LooseGroup {
  const column = cardOf(board, group.key)?.column ?? null
  const keys = gatherKeys(group, columnOf, column === null ? null : Number(column))

  return { parent: group.key, column, keys, loose: keys.filter((key) => !stackedKey(key, board)) }
}

/** Every parent on the page with a subtask in its column. */
export function columnGroups(result: GroupResult, board: Board, columnOf: ColumnOf): LooseGroup[] {
  return [...result.groups.values()]
    .map((group) => columnSubtasks(group, board, columnOf))
    .filter((group) => group.keys.length > 0)
}
