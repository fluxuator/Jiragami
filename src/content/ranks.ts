import { planGather } from 'content/rank-plan'
import { defaultRequest, failure, JiraError, MoveResult, Request, send } from 'content/transitions'

const RANK_URL = '/rest/agile/1.0/issue/rank'

/**
 * Puts one ticket right after another in the board order (Jira's rank). Jira keeps the rank per ticket, so this
 * changes only the order, never the status or the column. Runs only after a user action.
 */
export async function rankAfter(key: string, anchor: string, request: Request = defaultRequest): Promise<void> {
  const response = await send(request, RANK_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ issues: [key], rankAfterIssue: anchor }),
  })

  if (!response.ok) {
    throw await failure(response)
  }
}

/**
 * Moves the subtasks right under their parent, one request each, in order. The chain goes on from the last subtask
 * that moved, so a failed one does not break the rest. After an expired session, nothing else is sent.
 */
export async function gatherUnderParent(
  parentKey: string,
  keys: string[],
  request: Request = defaultRequest
): Promise<MoveResult[]> {
  const results: MoveResult[] = []
  let anchor = parentKey
  let expired: JiraError | null = null

  for (const step of planGather(parentKey, keys)) {
    if (expired) {
      results.push({ key: step.key, ok: false, error: expired })
      continue
    }
    try {
      await rankAfter(step.key, anchor, request)
      anchor = step.key
      results.push({ key: step.key, ok: true })
    } catch (caught) {
      const error =
        caught instanceof JiraError
          ? caught
          : new JiraError('server', 'Jira could not change the order. Try again later.')

      expired = error.kind === 'session' ? error : null
      results.push({ key: step.key, ok: false, error })
    }
  }

  return results
}
