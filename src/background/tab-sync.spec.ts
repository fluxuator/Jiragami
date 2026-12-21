import { createAnimator } from 'background/icon-animator'
import { TabRecord } from 'background/tab-state'
import { syncTabs } from 'background/tab-sync'
import { DEFAULT_SETTINGS } from 'shared/settings'

const settings = {
  ...DEFAULT_SETTINGS,
  domains: ['a.example.com', 'b.example.com'],
  disabledSites: ['b.example.com'],
}

const records = new Map<number, TabRecord>([
  [1, { host: 'a.example.com', found: true, reducedMotion: false }],
  [2, { host: 'a.example.com', found: false, reducedMotion: false }],
  [3, { host: 'b.example.com', found: true, reducedMotion: false }],
])

function setup(): { animator: ReturnType<typeof createAnimator>; painted: number[] } {
  const painted: number[] = []
  const animator = createAnimator({
    paint: (tabId) => {
      painted.push(tabId)

      return Promise.resolve()
    },
    decorate: () => Promise.resolve(),
    wait: () => Promise.resolve(),
  })

  animator.remember(1, 'active')
  animator.remember(2, 'inactive')
  animator.remember(3, 'disabled')

  return { animator, painted }
}

describe('syncTabs', () => {
  it('repaints only the active tabs for a new color, and keeps every state', async () => {
    const { animator, painted } = setup()

    await syncTabs(animator, records, settings, true)

    expect(painted).toEqual([1])
    expect([1, 2, 3].map((tabId) => animator.stateOf(tabId))).toEqual(['active', 'inactive', 'disabled'])
  })

  it('paints nothing when nothing changed', async () => {
    const { animator, painted } = setup()

    await syncTabs(animator, records, settings, false)

    expect(painted).toEqual([])
  })
})
