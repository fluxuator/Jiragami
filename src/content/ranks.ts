import { JiraError, jiraIsAway, Request, sendChange, Wait } from 'content/jira-request'
import { planGather } from 'content/rank-plan'

export interface MoveResult {
  key: string
  ok: boolean
  error?: JiraError
}

const RANK_URL = '/rest/agile/1.0/issue/rank'

/**
 * Puts one ticket right after another in the board order (Jira's rank). Jira keeps the rank per ticket, so this
 * changes only the order, never the status or the column. Runs only after a user action.
 */
export const rankAfter = (key: string, anchor: string, request?: Request, wait?: Wait): Promise<void> =>
  sendChange(
    RANK_URL,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ issues: [key], rankAfterIssue: anchor }),
    },
    request,
    wait
  )

/**
 * Moves the subtasks right under their parent, one request each, in order. The chain goes on from the last subtask
 * that moved, so a failed one does not break the rest. When Jira answers no request, nothing else is sent.
 */
export async function gatherUnderParent(
  parentKey: string,
  keys: string[],
  request?: Request,
  wait?: Wait
): Promise<MoveResult[]> {
  const results: MoveResult[] = []
  let anchor = parentKey
  let away: JiraError | null = null

  for (const step of planGather(parentKey, keys)) {
    if (away) {
      results.push({ key: step.key, ok: false, error: away })
      continue
    }
    try {
      await rankAfter(step.key, anchor, request, wait)
      anchor = step.key
      results.push({ key: step.key, ok: true })
    } catch (caught) {
      const error =
        caught instanceof JiraError
          ? caught
          : new JiraError('server', 'Jira did not change the order. Try again later.')

      away = jiraIsAway(error) ? error : null
      results.push({ key: step.key, ok: false, error })
    }
  }

  return results
}
