import { IssueInfo } from 'content/issues'
import {
  defaultDestination,
  Destination,
  destinations,
  initialSelection,
  planFor,
  TransitionsOf,
} from 'content/move-plan'
import { MoveResult } from 'content/transitions'

/** What the move popover is about: its subtasks and the parent they move under. */
export interface MoveScope {
  keys: string[]
  info: (key: string) => IssueInfo | undefined
  /** Only these are checked at the start (the subtasks of the badge that opened the popover). */
  limitTo?: string[]
  parentStatusId: string | null
}

export interface MoveState {
  transitions: Map<string, TransitionsOf> | null
  list: Destination[]
  destinationId: string | null
  selected: Set<string>
  results: Map<string, MoveResult>
  busy: boolean
  failed: boolean
}

export const initialMoveState: MoveState = {
  transitions: null,
  list: [],
  destinationId: null,
  selected: new Set(),
  results: new Map(),
  busy: false,
  failed: false,
}

export interface RowView {
  key: string
  checked: boolean
  disabled: boolean
  reason: string
  failed: boolean
}

function rowReason(
  key: string,
  scope: MoveScope,
  state: MoveState,
  destination: Destination | null
): { enabled: boolean; reason: string; failed: boolean } {
  const result = state.results.get(key)

  if (result?.ok) {
    return { enabled: false, reason: `Moved to ${destination?.name ?? 'the new status'}.`, failed: false }
  }
  if (!state.transitions || !destination) {
    return { enabled: false, reason: '', failed: false }
  }

  const plan = planFor(scope.info(key), state.transitions.get(key), destination.id)
  const enabled = 'transitionId' in plan

  if (result?.error) {
    return { enabled, reason: result.error.message, failed: true }
  }

  return { enabled, reason: 'reason' in plan ? plan.reason : '', failed: false }
}

/** The state of each subtask row: whether it can move, is checked, and what to tell the user about it. */
export function rowViews(state: MoveState, scope: MoveScope): RowView[] {
  const destination = state.list.find((item) => item.id === state.destinationId) ?? null

  return scope.keys.map((key) => {
    const { enabled, reason, failed } = rowReason(key, scope, state, destination)

    return {
      key,
      checked: enabled && state.selected.has(key),
      disabled: !enabled || state.busy,
      reason,
      failed,
    }
  })
}

function selectionFor(
  scope: MoveScope,
  transitions: Map<string, TransitionsOf>,
  destinationId: string,
  results: Map<string, MoveResult>
): Set<string> {
  return initialSelection(
    scope.keys.filter((key) => !results.get(key)?.ok),
    scope.info,
    transitions,
    { destinationId, limitTo: scope.limitTo }
  )
}

/** Chooses a destination: keeps the subtasks that moved, and checks the ones that can go there. */
export function chooseDestination(state: MoveState, scope: MoveScope, id: string | null): MoveState {
  const destination = state.list.find((item) => item.id === id) ?? null
  const results = new Map([...state.results].filter(([, result]) => result.ok))

  return {
    ...state,
    destinationId: destination?.id ?? null,
    results,
    selected:
      state.transitions && destination ? selectionFor(scope, state.transitions, destination.id, results) : new Set(),
  }
}

/** The state once Jira has answered with the transitions: the parent's status is chosen when it is offered. */
export function loadedState(
  state: MoveState,
  scope: MoveScope,
  transitions: Map<string, TransitionsOf>,
  columnStatuses: Set<string> | null
): MoveState {
  const list = destinations(transitions, columnStatuses)

  return chooseDestination({ ...state, transitions, list }, scope, defaultDestination(list, scope.parentStatusId))
}

/** Checks or unchecks some subtasks. */
export function withChecked(selected: Set<string>, keys: string[], checked: boolean): Set<string> {
  const next = new Set(selected)

  for (const key of keys) {
    if (checked) {
      next.add(key)
    } else {
      next.delete(key)
    }
  }

  return next
}

/** Merges the results that Jira gave. A subtask that moved is no longer checked. */
export function settled(state: MoveState, results: MoveResult[]): MoveState {
  const merged = new Map(state.results)
  const moved = results.filter((result) => result.ok).map((result) => result.key)

  for (const result of results) {
    merged.set(result.key, result)
  }

  return {
    ...state,
    results: merged,
    selected: withChecked(state.selected, moved, false),
  }
}

/** The transition of each checked subtask to the destination. A subtask without one is left out. */
export function transitionItems(
  keys: string[],
  scope: MoveScope,
  state: MoveState,
  destinationId: string
): { key: string; transitionId: string }[] {
  return keys.flatMap((key) => {
    const plan = planFor(scope.info(key), state.transitions?.get(key), destinationId)

    return 'transitionId' in plan ? [{ key, transitionId: plan.transitionId }] : []
  })
}
