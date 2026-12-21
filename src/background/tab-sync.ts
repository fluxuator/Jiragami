import { Animator } from 'background/icon-animator'
import { iconState, TabRecord } from 'background/tab-state'
import { Settings } from 'shared/settings'

/**
 * Brings every known tab to the state of the settings, without animation. The tab where the user clicked already
 * has its new state (and maybe a running animation): for it this does nothing. A new color repaints only the active
 * tabs: inactive and disabled tabs show the gray frame, which is the same in all colors. A color never changes the
 * state of a tab.
 */
export async function syncTabs(
  animator: Animator,
  records: ReadonlyMap<number, TabRecord>,
  settings: Settings,
  newColor: boolean
): Promise<void> {
  await Promise.all(
    [...records].map(async ([tabId, record]) => {
      const state = iconState(settings, record)

      await animator.show(tabId, state, false)
      if (newColor && state === 'active') {
        await animator.repaint(tabId)
      }
    })
  )
}
