import { LooseGroup } from 'content/gather-all'
import { RETRY_MS } from 'content/issues'
import { JiraError, jiraIsAway } from 'content/jira-request'

/** The board must stay the same for this time first: a scroll or a load of Jira brings the cards in small steps. */
export const QUIET_MS = 600

interface AutoGatherDeps {
  /** Gathers the groups and answers with the first failure. */
  gather: (groups: LooseGroup[]) => Promise<JiraError | undefined>
  /** False while the page cannot be trusted or must not change: data is missing, a drag, another gather. */
  ready: () => boolean
}

export interface AutoGather {
  /** The groups that the board shows now. Called on every draw. */
  see: (groups: LooseGroup[]) => void
  /** Forgets everything: the user turned it off, or opened another board. */
  reset: () => void
}

const placeOf = ({ parent, column }: LooseGroup, key: string): string => `${parent}|${key}|${column}`

/**
 * Gathers subtasks when their cards appear. Each card is handled once per column until the page reloads. So a card
 * that Jira still draws in its old place causes no second request, and a card that the user drags away stays there.
 */
export function createAutoGather({ gather, ready }: AutoGatherDeps): AutoGather {
  const handled = new Set<string>()
  let groups: LooseGroup[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let pausedUntil = 0

  /** The part of a group that is new. Loose cards that were handled before are left where they are. */
  function fresh(group: LooseGroup): LooseGroup {
    const loose = group.loose.filter((key) => !handled.has(placeOf(group, key)))

    return { ...group, keys: group.keys.filter((key) => !group.loose.includes(key) || loose.includes(key)), loose }
  }

  async function run(): Promise<void> {
    if (!ready() || Date.now() < pausedUntil) {
      return
    }

    const targets = groups.map(fresh).filter(({ loose }) => loose.length > 0)

    for (const group of groups) {
      group.keys.forEach((key) => handled.add(placeOf(group, key)))
    }
    if (targets.length === 0) {
      return
    }

    const error = await gather(targets)

    if (error?.kind === 'permission') {
      // The answer is the same for every ticket of the project.
      pausedUntil = Infinity
    } else if (jiraIsAway(error)) {
      pausedUntil = Date.now() + RETRY_MS
      for (const group of targets) {
        group.loose.forEach((key) => handled.delete(placeOf(group, key)))
      }
    }
  }

  return {
    see(next) {
      groups = next
      clearTimeout(timer)
      timer = setTimeout(() => void run(), QUIET_MS)
    },
    reset() {
      clearTimeout(timer)
      handled.clear()
      pausedUntil = 0
    },
  }
}
