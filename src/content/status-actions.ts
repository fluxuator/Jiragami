import { columnStatuses } from 'content/board-config'
import { IssueInfo } from 'content/issues'
import { Destination, TransitionsOf } from 'content/move-plan'
import { PendingMoves } from 'content/pending-moves'
import { gatherUnderParent } from 'content/ranks'
import { makeMoveContent, moveTitle } from 'content/render/move-popover'
import { closePopover, openAnchorId, openPopover, Popover } from 'content/render/popover'
import { makeStatusList } from 'content/render/status-list'
import { showToast } from 'content/render/toast'
import { StatusGroup } from 'content/status-groups'
import { JiraError, loadTransitions, moveAll, MoveResult, Request } from 'content/transitions'

/** What the actions need to know about the parent card. */
export interface ParentContext {
  key: string
  statusId: string | null
  column: string | null
  lane: number | null
  /** The column name as the board shows it, for the board configuration. */
  columnName: string | null
  /** The statuses of the parent and of its grouped subtasks: the column statuses when Jira does not say them. */
  nearStatuses: string[]
}

export interface StatusActions {
  onBadge: (anchor: HTMLElement, parent: ParentContext, group: StatusGroup) => void
  onMove: (anchor: HTMLElement, parent: ParentContext, keys: string[]) => void
  onGather: (parent: ParentContext, keys: string[]) => void
}

export interface ActionDeps {
  info: (key: string) => IssueInfo | undefined
  statusChanges: () => boolean
  pending: PendingMoves
  /** Asks Jira again for these tickets, and draws the board again. */
  refresh: (keys: string[]) => void
  boardId: () => string | null
  request?: Request
}

const subtasks = (count: number): string => `${count} subtask${count === 1 ? '' : 's'}`
const LIMIT = 3

async function eachLimited<T>(keys: string[], load: (key: string) => Promise<T>): Promise<Map<string, T | JiraError>> {
  const results = new Map<string, T | JiraError>()
  const queue = [...keys]

  async function worker(): Promise<void> {
    for (let key = queue.shift(); key; key = queue.shift()) {
      try {
        results.set(key, await load(key))
      } catch (error) {
        results.set(
          key,
          error instanceof JiraError ? error : new JiraError('server', 'Jira did not give the transitions.')
        )
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(LIMIT, keys.length) }, worker))

  return results
}

function report(results: MoveResult[], destination: Destination): boolean {
  const moved = results.filter((result) => result.ok)
  const failed = results.filter((result) => !result.ok)

  if (failed.length === 0) {
    showToast(`${subtasks(moved.length)} moved to ${destination.name}.`)

    return true
  }

  const names = failed.map((result) => result.key).join(', ')

  showToast(
    moved.length === 0
      ? `No subtask moved. ${failed[0]?.error?.message ?? ''}`.trim()
      : `${moved.length} of ${subtasks(results.length)} moved. ${failed.length} could not be updated: ${names}.`,
    moved.length === 0 ? 'error' : 'warning'
  )

  return false
}

/**
 * The badge and "Move here" actions of the "Other columns" row. Without the status change setting, a badge only
 * lists its subtasks. With it, the popovers ask Jira for the transitions when they open, never before.
 */
export function createStatusActions(deps: ActionDeps): StatusActions {
  const isOpen = (anchor: HTMLElement): boolean => {
    const open = openAnchorId() !== undefined && openAnchorId() === anchor.dataset.jiragamiAnchor

    if (open) {
      closePopover()
    }

    return open
  }

  async function load(
    keys: string[],
    parent: ParentContext
  ): Promise<{
    transitions: Map<string, TransitionsOf>
    columnStatuses: Set<string> | null
  }> {
    const transitions = eachLimited(keys, (key) => loadTransitions(key, deps.request))
    const boardId = deps.boardId()
    const column = boardId && parent.columnName ? await columnStatuses(boardId, parent.columnName, deps.request) : null

    return { transitions: await transitions, columnStatuses: column ?? new Set(parent.nearStatuses) }
  }

  function done(results: MoveResult[], destination: Destination, parent: ParentContext, popover: Popover): void {
    const moved = results.filter((result) => result.ok).map((result) => result.key)

    if (moved.length > 0) {
      if (destination.inColumn) {
        // Jira can keep the old card until the board refreshes: group it under its parent at once.
        deps.pending.add(moved, { column: parent.column, lane: parent.lane })
      }
      deps.refresh([...moved, parent.key])
    }
    if (report(results, destination)) {
      popover.close()
    }
  }

  interface MoveRequest {
    anchor: HTMLElement
    parent: ParentContext
    keys: string[]
    title: string
    limitTo?: string[]
  }

  function openMove({ anchor, parent, keys, title, limitTo }: MoveRequest): void {
    let popover: Popover | null = null
    const content = makeMoveContent({
      title,
      keys,
      limitTo,
      parentKey: parent.key,
      parentStatusId: parent.statusId,
      info: deps.info,
      load: () => load(keys, parent),
      submit: (items) => moveAll(items, deps.request),
      onDone: (results, destination) => popover && done(results, destination, parent, popover),
      onCancel: () => popover?.close(),
      setBusy: (busy) => {
        if (popover) {
          popover.busy = busy
        }
      },
    })

    popover = openPopover({ anchor, label: title, content })
  }

  return {
    onBadge(anchor, parent, group) {
      if (isOpen(anchor)) {
        return
      }

      const title = `${subtasks(group.keys.length)} in ${group.name}`

      if (deps.statusChanges()) {
        openMove({
          anchor,
          parent,
          keys: group.keys,
          title: `Move ${subtasks(group.keys.length)} from ${group.name}`,
          limitTo: group.keys,
        })
      } else {
        openPopover({
          anchor,
          label: title,
          content: makeStatusList({ title, keys: group.keys, parentKey: parent.key, info: deps.info }),
        })
      }
    },
    onMove(anchor, parent, keys) {
      if (!isOpen(anchor) && deps.statusChanges()) {
        openMove({ anchor, parent, keys, title: moveTitle(keys.length) })
      }
    },
    onGather(parent, keys) {
      void gatherUnderParent(parent.key, keys, deps.request).then((results) => {
        const moved = results.filter((result) => result.ok).length
        const failed = results.filter((result) => !result.ok)

        // Jira keeps the order on the server; the board shows it after it is drawn again.
        showToast(
          failed.length === 0
            ? `${subtasks(moved)} moved under ${parent.key}. Reload the board to see the order.`
            : `${moved} of ${subtasks(results.length)} moved under ${parent.key}. ${failed.length} could not be moved: ${failed.map((result) => result.key).join(', ')}.`,
          failed.length === 0 ? 'success' : 'warning'
        )
      })
    },
  }
}
