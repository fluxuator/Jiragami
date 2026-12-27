import { createAnimator, IconState } from 'background/icon-animator'
import { FRAME_DELAY_MS } from 'shared/icon-themes'

type Event = ['frame', number] | ['badge', boolean] | ['title', IconState]

function setup(failOn?: number): { animator: ReturnType<typeof createAnimator>; log: Map<number, Event[]> } {
  const log = new Map<number, Event[]>()
  const push = (tabId: number, event: Event): void => {
    log.set(tabId, [...(log.get(tabId) ?? []), event])
  }
  const animator = createAnimator({
    paint: (tabId, frame) => {
      if (frame === failOn) {
        return Promise.reject(new Error('No tab with id'))
      }
      push(tabId, ['frame', frame])

      return Promise.resolve()
    },
    decorate: (tabId, state, badge) => {
      push(tabId, ['title', state])
      push(tabId, ['badge', badge])

      return Promise.resolve()
    },
    wait: (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms)
      }),
  })

  return { animator, log }
}

const frames = (log: Map<number, Event[]>, tabId = 1): number[] =>
  (log.get(tabId) ?? []).filter((event) => event[0] === 'frame').map(([, value]) => value)
const range = (from: number, to: number): number[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + Math.sign(to - from) * index)

/** Runs the timers until the call has finished. */
async function run(call: Promise<void>, ms = 20 * FRAME_DELAY_MS): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms)
  await call
}

describe('createAnimator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('skips frames when Chrome paints slowly, so the animation does not get longer', async () => {
    const painted: number[] = []
    const wait = (ms: number): Promise<void> =>
      new Promise((resolve) => {
        setTimeout(resolve, ms)
      })
    const animator = createAnimator({
      paint: async (_tabId, frame) => {
        await wait(40)
        painted.push(frame)
      },
      decorate: () => Promise.resolve(),
      wait,
    })

    animator.remember(1, 'inactive')
    void animator.show(1, 'active', true)
    await vi.advanceTimersByTimeAsync(15 * FRAME_DELAY_MS + 2 * 40)

    expect(painted.at(-1)).toBe(15)
    expect(painted.length).toBeGreaterThan(3)
    expect(painted).toEqual([...new Set(painted)].sort((a, b) => a - b))
  })

  it('plays frames 01 to 15 once on activation, in 225 ms', async () => {
    const { animator, log } = setup()

    await animator.show(1, 'inactive', false)
    log.clear()

    const start = Date.now()

    await run(animator.show(1, 'active', true))

    expect(frames(log)).toEqual(range(1, 15))
    expect(Date.now() - start).toBeGreaterThanOrEqual(15 * FRAME_DELAY_MS)
    expect(15 * FRAME_DELAY_MS).toBe(225)
    expect(log.get(1)?.slice(0, 2)).toEqual([
      ['title', 'active'],
      ['badge', false],
    ])
  })

  it('plays the frames in reverse on deactivation and shows the badge only after the last frame', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'active')
    await run(animator.show(1, 'disabled', true))

    const events = log.get(1) ?? []

    expect(frames(log)).toEqual(range(14, 5))
    expect(events.at(-1)).toEqual(['badge', true])
    expect(events.at(-3)).toEqual(['frame', 5])
    expect(events.slice(0, -1).filter(([kind, value]) => kind === 'badge' && value)).toEqual([])
  })

  it('removes the badge at once when the user enables it again', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'disabled')
    await run(animator.show(1, 'active', true))

    expect(log.get(1)?.[1]).toEqual(['badge', false])
    expect(frames(log)).toEqual(range(6, 15))
  })

  it('reverses from the frame that it shows now, without a jump', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'inactive')

    const forward = animator.show(1, 'active', true)

    await vi.advanceTimersByTimeAsync(7 * FRAME_DELAY_MS)

    const back = animator.show(1, 'disabled', true)

    await run(Promise.all([forward, back]).then(() => undefined))

    expect(frames(log)).toEqual([...range(1, 7), ...range(6, 5)])
    expect(log.get(1)?.at(-1)).toEqual(['badge', true])
  })

  it('ends in the state of the last call after rapid clicks', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'active')

    const calls: Promise<void>[] = []

    for (const state of ['disabled', 'active', 'disabled', 'active', 'disabled'] as const) {
      calls.push(animator.show(1, state, true))
      await vi.advanceTimersByTimeAsync(FRAME_DELAY_MS / 2)
    }
    await run(Promise.all(calls).then(() => undefined))

    expect(frames(log).at(-1)).toBe(5)
    expect(log.get(1)?.at(-1)).toEqual(['badge', true])
    expect(animator.stateOf(1)).toBe('disabled')
  })

  it('does not replay when the page reports the same state again', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'active')
    await run(animator.show(1, 'active', true))

    expect(log.get(1)).toBeUndefined()
  })

  it('keeps a running animation when the same state comes again', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'inactive')

    const first = animator.show(1, 'active', true)

    await vi.advanceTimersByTimeAsync(3 * FRAME_DELAY_MS)
    await run(Promise.all([first, animator.show(1, 'active', true)]).then(() => undefined))

    expect(frames(log)).toEqual(range(1, 15))
  })

  it('shows the final icon and badge at once without animation', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'active')
    await animator.show(1, 'disabled', false)

    expect(log.get(1)).toEqual([
      ['title', 'disabled'],
      ['badge', false],
      ['frame', 5],
      ['title', 'disabled'],
      ['badge', true],
    ])
  })

  it('does not animate a tab that it sees for the first time', async () => {
    const { animator, log } = setup()

    await animator.show(1, 'active', true)

    expect(frames(log)).toEqual([15])
  })

  it('folds the gray icon when an inactive site is disabled', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'inactive')
    await run(animator.show(1, 'disabled', true))

    expect(frames(log)).toEqual(range(1, 5))
  })

  it('does not paint again after the tab is forgotten', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'inactive')

    const playing = animator.show(1, 'active', true)

    await vi.advanceTimersByTimeAsync(3 * FRAME_DELAY_MS)
    animator.forget(1)
    await run(playing)

    expect(frames(log)).toEqual(range(1, 3))
    expect(animator.stateOf(1)).toBeUndefined()
  })

  it('keeps tabs apart', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'inactive')
    animator.remember(2, 'active')
    await run(
      Promise.all([animator.show(1, 'active', true), animator.show(2, 'disabled', false)]).then(() => undefined)
    )

    expect(frames(log, 1)).toEqual(range(1, 15))
    expect(frames(log, 2)).toEqual([5])
  })

  it('forgets a tab whose icon cannot be set', async () => {
    const { animator } = setup(3)

    animator.remember(1, 'inactive')
    await run(animator.show(1, 'active', true))

    expect(animator.stateOf(1)).toBeUndefined()
  })

  it('paints the final state again after a restart, so no frame of a cut animation stays', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'disabled')
    await animator.repaint(1)

    expect(log.get(1)).toEqual([
      ['frame', 5],
      ['title', 'disabled'],
      ['badge', true],
    ])
  })

  it('does not repaint a tab while it animates', async () => {
    const { animator, log } = setup()

    animator.remember(1, 'inactive')

    const playing = animator.show(1, 'active', true)

    await vi.advanceTimersByTimeAsync(2 * FRAME_DELAY_MS)
    await animator.repaint(1)
    await run(playing)

    expect(frames(log)).toEqual(range(1, 15))
  })
})
