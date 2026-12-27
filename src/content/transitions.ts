import { CATEGORY, Category } from 'content/issue-info'
import {
  defaultRequest,
  defaultWait,
  failure,
  JiraError,
  MESSAGES,
  Request,
  send,
  sendChange,
  Wait,
} from 'content/jira-request'

/**
 * Jira workflow transitions, with the session of the page. A board column is not a status, and the subtasks of one
 * parent can use other workflows than the parent: so every ticket gets its own transitions, and the move uses the
 * transition id of that ticket. The status field is never written. The requests run only after a user action.
 */
export interface Transition {
  id: string
  name?: string
  to: { id: string | null; name: string; category: Category | null; color: string | null } | null
  /** False when a workflow condition blocks it for this user now. */
  available: boolean
  /** Fields that the transition screen requires and that have no default value. The extension cannot fill them. */
  requiredFields: string[]
}

interface ApiTransition {
  id?: string
  name?: string
  isAvailable?: boolean
  to?: { id?: string; name?: string; statusCategory?: { key?: string; colorName?: string } }
  fields?: Record<string, { required?: boolean; hasDefaultValue?: boolean; name?: string }>
}

function destinationOf(to: ApiTransition['to']): Transition['to'] {
  const name = to?.name ?? to?.id

  if (!name || !to) {
    return null
  }

  return {
    id: to.id ?? null,
    name,
    category: CATEGORY[to.statusCategory?.key ?? ''] ?? null,
    color: to.statusCategory?.colorName ?? null,
  }
}

function toTransition(raw: ApiTransition): Transition | null {
  const to = destinationOf(raw.to)

  if (!raw.id || (!raw.name && !to)) {
    return null
  }

  const required = Object.entries(raw.fields ?? {})
    .filter(([, field]) => field.required === true && field.hasDefaultValue !== true)
    .map(([id, field]) => field.name ?? id)

  return {
    id: raw.id,
    ...(raw.name ? { name: raw.name } : {}),
    to,
    available: raw.isAvailable !== false,
    requiredFields: required,
  }
}

/** The transitions of one ticket, the blocked ones included, so that the popover can say why a move is not possible. */
export async function loadTransitions(key: string, request: Request = defaultRequest): Promise<Transition[]> {
  const url = `/rest/api/3/issue/${encodeURIComponent(key)}/transitions?expand=transitions.fields&includeUnavailableTransitions=true`
  const response = await send(request, url, { headers: { Accept: 'application/json' } })

  if (!response.ok) {
    throw await failure(response)
  }

  const body = (await response.json()) as { transitions?: ApiTransition[] }

  return (body.transitions ?? []).map(toTransition).filter((transition) => transition !== null)
}

/** Runs one transition. Jira answers 204 when it is done: only then this resolves. */
export const moveIssue = (key: string, transitionId: string, request?: Request, wait?: Wait): Promise<void> =>
  sendChange(
    `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ transition: { id: transitionId } }),
    },
    request,
    wait
  )

export interface MoveResult {
  key: string
  ok: boolean
  error?: JiraError
}

const CONCURRENCY = 3

/**
 * Moves the tickets, a few at a time, and reports each result. Jira has a bulk transition API, but it needs the
 * global "Make bulk changes" permission and reports results later, as a task: one request per ticket gives each
 * ticket its own answer at once. After an expired session, the rest is not sent.
 */
export async function moveAll(
  items: { key: string; transitionId: string }[],
  request: Request = defaultRequest,
  wait: Wait = defaultWait
): Promise<MoveResult[]> {
  const results = new Map<string, MoveResult>()
  const queue = [...items]
  let expired: JiraError | null = null

  async function worker(): Promise<void> {
    for (let item = queue.shift(); item; item = queue.shift()) {
      if (expired) {
        results.set(item.key, { key: item.key, ok: false, error: expired })
        continue
      }
      try {
        await moveIssue(item.key, item.transitionId, request, wait)
        results.set(item.key, { key: item.key, ok: true })
      } catch (caught) {
        const error = caught instanceof JiraError ? caught : new JiraError('server', MESSAGES.server)

        expired = error.kind === 'session' ? error : expired
        results.set(item.key, { key: item.key, ok: false, error })
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker))

  return items.map(({ key }) => results.get(key) ?? { key, ok: false, error: new JiraError('server', MESSAGES.server) })
}
