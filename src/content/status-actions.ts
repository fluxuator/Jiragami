import { columnStatuses } from 'content/board-config'
import { IssueInfo } from 'content/issue-info'
import { JiraError } from 'content/jira-request'
import { Destination, TransitionsOf } from 'content/move-plan'
import { PendingMoves } from 'content/pending-moves'
import { makeMoveContent, moveTitle } from 'content/render/move-popover'
import { closePopover, openAnchorId, openPopover, Popover } from 'content/render/popover'
import { subtaskCount } from 'content/render/summary-text'
import { showToast } from 'content/render/toast'
import { createRowActions, RowActionDeps, RowActions } from 'content/row-actions'
import { loadTransitions, moveAll, moveIssue, MoveResult, Transition } from 'content/transitions'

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

export interface StatusActions extends RowActions {
  transitions?: { load: (key: string) => Promise<Transition[]>; apply: (key: string, id: string) => Promise<void> }
  onMove: (anchor: HTMLElement, parent: ParentContext, keys: string[]) => void
}

export interface ActionDeps extends RowActionDeps {
  info: (key: string) => IssueInfo | undefined
  statusChanges: () => boolean
  pending: PendingMoves
  /** Asks Jira again for these tickets, and draws the board again. */
  refresh: (keys: string[]) => void
  boardId: () => string | null
}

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
    showToast(`${subtaskCount(moved.length)} moved to ${destination.name}.`)

    return true
  }

  const names = failed.map((result) => result.key).join(', ')

  showToast(
    moved.length === 0
      ? `No subtask moved. ${failed[0]?.error?.message ?? ''}`.trim()
      : `${moved.length} of ${subtaskCount(results.length)} moved. Jira did not update ${failed.length}: ${names}.`,
    moved.length === 0 ? 'error' : 'warning'
  )

  return false
}

/** Both badge and bulk actions fetch Jira transitions only after a user opens the control. */
export function createStatusActions(deps: ActionDeps): StatusActions {
  const applying = new Set<string>()
  const isOpen = (anchor: HTMLElement): boolean => {
    const open = openAnchorId() !== undefined && openAnchorId() === anchor.dataset.jiragamiAnchor

    if (open) {
      closePopover(anchor.dataset.jiragamiAnchor)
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
  }

  function openMove({ anchor, parent, keys, title }: MoveRequest): void {
    let popover: Popover | null = null
    const content = makeMoveContent({
      title,
      keys,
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
    transitions: {
      load: async (key) => {
        if (!deps.statusChanges()) {
          throw new Error('Status changes are disabled.')
        }

        return loadTransitions(key, deps.request)
      },
      apply: async (key, id) => {
        if (!deps.statusChanges()) {
          throw new Error('Status changes are disabled.')
        }
        if (applying.has(key)) {
          throw new Error('A status change is already in progress.')
        }
        applying.add(key)
        try {
          await moveIssue(key, id, deps.request)
          deps.refresh([key])
        } finally {
          applying.delete(key)
        }
      },
    },
    onMove(anchor, parent, keys) {
      if (!isOpen(anchor) && deps.statusChanges()) {
        openMove({ anchor, parent, keys, title: moveTitle(keys.length) })
      }
    },
    ...createRowActions(deps),
  }
}
