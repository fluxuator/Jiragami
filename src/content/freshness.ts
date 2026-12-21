/** Two triggers in a short time (focus and visibility, or a closed issue view and focus) ask Jira only once. */
export const MIN_GAP_MS = 5_000

export interface Freshness {
  /** The tab is visible again or the window has the focus again. */
  visible: () => void
  /** The address of the page, read on each run. A closed or changed Jira issue view means changed data. */
  url: (search: string) => void
}

interface FreshnessInput {
  refresh: () => void
  now?: () => number
}

/**
 * Decides when the data may have changed outside the board. No timer: the user changes tickets in the Jira issue
 * view or in another tab, and both end with an event that we can see.
 */
export function createFreshness({ refresh, now = Date.now }: FreshnessInput): Freshness {
  let last = -Infinity
  let selected: string | null = null

  const run = (): void => {
    last = now()
    refresh()
  }

  return {
    visible: () => {
      if (now() - last >= MIN_GAP_MS) {
        run()
      }
    },
    url: (search) => {
      const next = new URLSearchParams(search).get('selectedIssue')
      const changed = selected !== null && next !== selected

      selected = next
      if (changed) {
        run()
      }
    },
  }
}
