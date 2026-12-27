import { Category, IssueInfo } from 'content/issue-info'
import { JiraError } from 'content/jira-request'
import { Transition } from 'content/transitions'

/** A status that the subtasks can move to. */
export interface Destination {
  id: string
  name: string
  category: Category | null
  /** The status belongs to the column of the parent card. */
  inColumn: boolean
  /** How many of the listed tickets can move there now. */
  reachable: number
}

/** Undefined: still loading. A JiraError: Jira did not give the transitions. */
export type TransitionsOf = Transition[] | JiraError | undefined

const ORDER: Record<Category, number> = { todo: 0, progress: 1, done: 2 }

const usable = (transition: Transition): boolean => transition.available && transition.requiredFields.length === 0

/** Every status that any listed ticket has a transition to. The statuses of the parent column come first. */
export function destinations(all: Map<string, TransitionsOf>, columnStatuses: Set<string> | null): Destination[] {
  const found = new Map<string, Destination>()

  for (const transitions of all.values()) {
    if (!Array.isArray(transitions)) {
      continue
    }

    const counted = new Set<string>()

    for (const transition of transitions) {
      if (!transition.to?.id) {
        continue
      }

      const { id, name, category } = transition.to
      const destination = found.get(id) ?? {
        id,
        name,
        category,
        inColumn: columnStatuses?.has(id) ?? false,
        reachable: 0,
      }

      if (usable(transition) && !counted.has(id)) {
        destination.reachable++
        counted.add(id)
      }
      found.set(id, destination)
    }
  }

  const rank = (destination: Destination): number =>
    (destination.inColumn ? 0 : 10) + (destination.category ? ORDER[destination.category] : 3)

  return [...found.values()].sort((a, b) => rank(a) - rank(b))
}

/** The status of the parent when the subtasks can go there, else the first reachable status of its column. */
export function defaultDestination(list: Destination[], parentStatusId: string | null): string | null {
  const reachable = list.filter((destination) => destination.reachable > 0)

  return (
    reachable.find((destination) => destination.id === parentStatusId)?.id ??
    reachable.find((destination) => destination.inColumn)?.id ??
    null
  )
}

/** The transition of this ticket to the destination, or the reason why it cannot move there. */
export function planFor(
  info: IssueInfo | undefined,
  transitions: TransitionsOf,
  destinationId: string
): { transitionId: string } | { reason: string } {
  if (info?.statusId === destinationId) {
    return { reason: `Already in ${info.status}.` }
  }
  if (transitions === undefined) {
    return { reason: 'Jiragami gets the transitions now.' }
  }
  if (transitions instanceof JiraError) {
    return { reason: transitions.message }
  }

  const routes = transitions.filter((candidate) => candidate.to?.id === destinationId)
  const transition = routes.find(usable) ?? routes[0]

  if (!transition) {
    return { reason: `The workflow of this ticket has no move from ${info?.status ?? 'its status'} to this status.` }
  }
  if (!transition.available) {
    return { reason: 'A Jira workflow condition blocks this move.' }
  }
  if (transition.requiredFields.length > 0) {
    return { reason: `Jira needs more fields (${transition.requiredFields.join(', ')}). Open the ticket to move it.` }
  }

  return { transitionId: transition.id }
}

function categoryOf(all: Map<string, TransitionsOf>, destinationId: string): Category | null {
  for (const transitions of all.values()) {
    const match = Array.isArray(transitions) ? transitions.find((item) => item.to?.id === destinationId) : undefined

    if (match?.to) {
      return match.to.category
    }
  }

  return null
}

/**
 * The tickets that are checked when the popover opens: those that can move. A done ticket is not checked for a move
 * back to an open status.
 */
export function initialSelection(
  keys: string[],
  info: (key: string) => IssueInfo | undefined,
  all: Map<string, TransitionsOf>,
  destinationId: string
): Set<string> {
  const reopen = categoryOf(all, destinationId) !== 'done'

  return new Set(
    keys.filter(
      (key) =>
        !(reopen && info(key)?.category === 'done') && 'transitionId' in planFor(info(key), all.get(key), destinationId)
    )
  )
}
