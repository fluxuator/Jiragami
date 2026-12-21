import { createFreshness, MIN_GAP_MS } from 'content/freshness'

const setup = (): {
  stale: ReturnType<typeof vi.fn>
  freshness: ReturnType<typeof createFreshness>
  tick: (ms: number) => void
} => {
  let time = 100_000
  const stale = vi.fn()
  const freshness = createFreshness({ refresh: stale, now: () => time })

  return { stale, freshness, tick: (ms) => (time += ms) }
}

describe('createFreshness', () => {
  it('asks again when the Jira issue view closes', () => {
    const { stale, freshness } = setup()

    freshness.url('?filter=x')
    freshness.url('?filter=x&selectedIssue=AB-1')
    expect(stale).not.toHaveBeenCalled()

    freshness.url('?filter=x')
    expect(stale).toHaveBeenCalledTimes(1)
  })

  it('asks again when the issue view shows another ticket', () => {
    const { stale, freshness } = setup()

    freshness.url('?selectedIssue=AB-1')
    freshness.url('?selectedIssue=AB-2')

    expect(stale).toHaveBeenCalledTimes(1)
  })

  it('does nothing when the address stays the same', () => {
    const { stale, freshness } = setup()

    freshness.url('?selectedIssue=AB-1')
    freshness.url('?selectedIssue=AB-1')
    freshness.url('')
    freshness.url('')

    expect(stale).toHaveBeenCalledTimes(1)
  })

  it('asks again when the tab comes back, but not more often than the minimum gap', () => {
    const { stale, freshness, tick } = setup()

    freshness.visible()
    tick(MIN_GAP_MS - 1)
    freshness.visible()
    expect(stale).toHaveBeenCalledTimes(1)

    tick(1)
    freshness.visible()
    expect(stale).toHaveBeenCalledTimes(2)
  })

  it('counts a closed issue view in the gap, so focus and close do not ask twice', () => {
    const { stale, freshness } = setup()

    freshness.url('?selectedIssue=AB-1')
    freshness.url('')
    freshness.visible()

    expect(stale).toHaveBeenCalledTimes(1)
  })
})
