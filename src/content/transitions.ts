import { Category } from 'content/issues'

/**
 * Jira workflow transitions, with the session of the page. A board column is not a status, and the subtasks of one
 * parent can use other workflows than the parent: so every ticket gets its own transitions, and the move uses the
 * transition id of that ticket. The status field is never written. The requests run only after a user action.
 */
export interface Transition {
  id: string
  to: { id: string; name: string; category: Category | null; color: string | null }
  /** False when a workflow condition blocks it for this user now. */
  available: boolean
  /** Fields that the transition screen requires and that have no default value. The extension cannot fill them. */
  requiredFields: string[]
}

export type FailureKind = 'session' | 'permission' | 'missing' | 'validation' | 'rate-limit' | 'server' | 'network'

export class JiraError extends Error {
  constructor(
    readonly kind: FailureKind,
    message: string
  ) {
    super(message)
  }
}

export type Request = (url: string, init?: RequestInit) => Promise<Response>
export type Wait = (ms: number) => Promise<void>

const MESSAGES: Record<FailureKind, string> = {
  session: 'Your Jira session has expired. Sign in to Jira again, then try again.',
  permission: 'You do not have permission to change this ticket.',
  missing: 'Jira cannot find this ticket. Somebody may have moved or deleted it.',
  validation: 'Jira rejected the change.',
  'rate-limit': 'Jira gets too many requests now. Try again in a minute.',
  server: 'Jira could not do the change. Try again later.',
  network: 'Jira did not answer. Check the connection, then try again.',
}

const CATEGORY: Record<string, Category> = { new: 'todo', indeterminate: 'progress', done: 'done' }

export const defaultRequest: Request = (url, init) => fetch(url, init)

const defaultWait: Wait = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

async function messagesOf(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { errorMessages?: string[]; errors?: Record<string, string> }

    return [...(body.errorMessages ?? []), ...Object.values(body.errors ?? {})].join(' ')
  } catch {
    return ''
  }
}

export async function failure(response: Response): Promise<JiraError> {
  const kinds: Record<number, FailureKind> = { 401: 'session', 403: 'permission', 404: 'missing', 429: 'rate-limit' }
  const kind = kinds[response.status] ?? (response.status < 500 ? 'validation' : 'server')
  const details = kind === 'validation' ? await messagesOf(response) : ''

  return new JiraError(kind, details || MESSAGES[kind])
}

export async function send(request: Request, url: string, init?: RequestInit): Promise<Response> {
  try {
    return await request(url, { credentials: 'same-origin', ...init })
  } catch {
    throw new JiraError('network', MESSAGES.network)
  }
}

interface ApiTransition {
  id?: string
  isAvailable?: boolean
  to?: { id?: string; name?: string; statusCategory?: { key?: string; colorName?: string } }
  fields?: Record<string, { required?: boolean; hasDefaultValue?: boolean; name?: string }>
}

function toTransition(raw: ApiTransition): Transition | null {
  if (!raw.id || !raw.to?.id) {
    return null
  }

  const required = Object.entries(raw.fields ?? {})
    .filter(([, field]) => field.required === true && field.hasDefaultValue !== true)
    .map(([id, field]) => field.name ?? id)

  return {
    id: raw.id,
    to: {
      id: raw.to.id,
      name: raw.to.name ?? raw.to.id,
      category: CATEGORY[raw.to.statusCategory?.key ?? ''] ?? null,
      color: raw.to.statusCategory?.colorName ?? null,
    },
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

const RETRY_LIMIT_MS = 5000

/** Runs one transition. Jira answers 204 when it is done: only then this resolves. */
export async function moveIssue(
  key: string,
  transitionId: string,
  request: Request = defaultRequest,
  wait: Wait = defaultWait
): Promise<void> {
  const post = (): Promise<Response> =>
    send(request, `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ transition: { id: transitionId } }),
    })
  let response = await post()

  if (response.status === 429) {
    const seconds = Number(response.headers.get('Retry-After'))

    await wait(Math.min(Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 1000, RETRY_LIMIT_MS))
    response = await post()
  }
  if (!response.ok) {
    throw await failure(response)
  }
}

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
