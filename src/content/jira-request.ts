/** Requests to Jira with the session of the page, and what their failures mean for the user. */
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

export const MESSAGES: Record<FailureKind, string> = {
  session: 'Your Jira session expired. Sign in to Jira again, then try again.',
  permission: 'You do not have permission to change this ticket.',
  missing: 'Jira cannot find this ticket. Possibly a person moved or deleted it.',
  validation: 'Jira rejected the change.',
  'rate-limit': 'Jira gets too many requests now. Try again in a minute.',
  server: 'Jira did not make the change. Try again later.',
  network: 'Jira did not answer. Check the connection, then try again.',
}

export const defaultRequest: Request = (url, init) => fetch(url, init)

export const defaultWait: Wait = (ms) =>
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

const RETRY_LIMIT_MS = 5000

/** Sends a change. Jira counts requests: after "too many", this waits once and sends it again. */
export async function sendChange(
  url: string,
  init: RequestInit,
  request: Request = defaultRequest,
  wait: Wait = defaultWait
): Promise<void> {
  let response = await send(request, url, init)

  if (response.status === 429) {
    const seconds = Number(response.headers.get('Retry-After'))

    await wait(Math.min(Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 1000, RETRY_LIMIT_MS))
    response = await send(request, url, init)
  }
  if (!response.ok) {
    throw await failure(response)
  }
}

/** True when Jira answers no request now, so the next one would fail in the same way. */
export const jiraIsAway = (error: unknown): boolean =>
  error instanceof JiraError && ['session', 'rate-limit', 'network'].includes(error.kind)
