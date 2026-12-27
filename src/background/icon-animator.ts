import { ACTIVE_FRAME, FRAME_DELAY_MS, INACTIVE_FRAME } from 'shared/icon-themes'

/**
 * What the toolbar of one tab says. Inactive: no Jira board here. Active: Jiragami works on this page. Disabled: the
 * user turned Jiragami off for this Jira site.
 */
export type IconState = 'inactive' | 'active' | 'disabled'

const FRAME: Record<IconState, number> = { inactive: INACTIVE_FRAME, active: ACTIVE_FRAME, disabled: 5 }

export interface AnimatorPorts {
  /** Sets the icon of one tab. Frame 15 is the active icon of the chosen theme. It rejects when the tab is gone. */
  paint: (tabId: number, frame: number) => Promise<void>
  /** Sets the tooltip of one tab, and the OFF badge when `badge` is true. */
  decorate: (tabId: number, state: IconState, badge: boolean) => Promise<void>
  wait: (ms: number) => Promise<void>
}

export interface Animator {
  /**
   * Shows the state of a tab. With `animate`, the origami frames play from the frame that the tab shows now to the
   * frame of the state, forward or in reverse. A call with the state that the tab already has does nothing: a page
   * that reports often never replays it, and a running animation goes on.
   */
  show(tabId: number, state: IconState, animate: boolean): Promise<void>
  /** Stops a running animation and forgets the tab (it is closed). */
  forget(tabId: number): void
  /** Records the state of a tab without painting, for a worker that restarts. */
  remember(tabId: number, state: IconState): void
  /** Paints the final state again, unless an animation runs. A worker that stopped during an animation needs this. */
  repaint(tabId: number): Promise<void>
  stateOf(tabId: number): IconState | undefined
}

interface TabIcon {
  state: IconState
  /** The frame on the toolbar now. A new animation starts here, so a reversal does not jump. */
  frame: number
  token: number
  animating: boolean
}

export function createAnimator({ paint, decorate, wait }: AnimatorPorts): Animator {
  const tabs = new Map<number, TabIcon>()
  // Every call gets a new token. A loop that sees a newer token stops, so two sequences never overlap and a late
  // callback never paints over a newer state.
  let tokens = 0
  const current = (tabId: number, token: number): boolean => tabs.get(tabId)?.token === token

  async function finish(tabId: number, tab: TabIcon): Promise<void> {
    const target = FRAME[tab.state]

    await paint(tabId, target)
    if (current(tabId, tab.token)) {
      tab.frame = target
      tab.animating = false
      // The badge comes last: it never shows during an animation.
      await decorate(tabId, tab.state, tab.state === 'disabled')
    }
  }

  async function play(tabId: number, tab: TabIcon): Promise<boolean> {
    const target = FRAME[tab.state]
    const first = tab.frame
    const count = Math.abs(target - first)
    const step = Math.sign(target - first)
    const start = Date.now()

    tab.animating = true
    // The clock picks the frame. When Chrome paints slowly, frames are skipped and the animation keeps its length.
    for (let shown = 0; shown < count;) {
      const due = (shown + 1) * FRAME_DELAY_MS

      await wait(Math.max(0, start + due - Date.now()))
      if (!current(tabId, tab.token)) {
        return false
      }
      shown = Math.max(shown + 1, Math.floor((Date.now() - start) / FRAME_DELAY_MS))
      if (shown < count) {
        await paint(tabId, first + step * shown)
        tab.frame = first + step * shown
      }
    }

    return current(tabId, tab.token)
  }

  async function guarded(tabId: number, run: () => Promise<void>): Promise<void> {
    try {
      await run()
    } catch {
      // The tab is gone. Its next state starts from scratch.
      tabs.delete(tabId)
    }
  }

  return {
    async show(tabId, state, animate) {
      const previous = tabs.get(tabId)

      if (previous?.state === state) {
        return
      }

      const target = FRAME[state]
      const tab: TabIcon = { state, frame: previous?.frame ?? target, token: ++tokens, animating: false }

      tabs.set(tabId, tab)
      await guarded(tabId, async () => {
        // The tooltip follows the state at once. The badge goes away at once and comes back only at the end.
        await decorate(tabId, state, false)
        if (animate && previous && tab.frame !== target && !(await play(tabId, tab))) {
          return
        }
        if (current(tabId, tab.token)) {
          await finish(tabId, tab)
        }
      })
    },
    forget(tabId) {
      tabs.delete(tabId)
    },
    remember(tabId, state) {
      tabs.set(tabId, { state, frame: FRAME[state], token: ++tokens, animating: false })
    },
    async repaint(tabId) {
      const tab = tabs.get(tabId)

      if (tab && !tab.animating) {
        await guarded(tabId, () => finish(tabId, tab))
      }
    },
    stateOf: (tabId) => tabs.get(tabId)?.state,
  }
}
