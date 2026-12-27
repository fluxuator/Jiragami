import { createAutoGather, QUIET_MS } from 'content/auto-gather'
import { LooseGroup } from 'content/gather-all'
import { RETRY_MS } from 'content/issues'
import { JiraError } from 'content/jira-request'

const group = (keys: string[], loose: string[], parent = 'P-1', column = '1'): LooseGroup => ({
  parent,
  column,
  keys,
  loose,
})

function setup(error?: JiraError) {
  let ready = true
  const gather = vi.fn<(groups: LooseGroup[]) => Promise<JiraError | undefined>>(() => Promise.resolve(error))
  const auto = createAutoGather({ gather, ready: () => ready })

  return {
    gather,
    auto,
    setReady: (value: boolean) => {
      ready = value
    },
    see: async (...groups: LooseGroup[]) => {
      auto.see(groups)
      await vi.advanceTimersByTimeAsync(QUIET_MS)
    },
  }
}

describe('createAutoGather', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('waits until the board is quiet, then gathers what it saw last', async () => {
    const { auto, gather } = setup()

    auto.see([group(['P-2'], ['P-2'])])
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1)
    auto.see([group(['P-2', 'P-3'], ['P-3'])])
    await vi.advanceTimersByTimeAsync(QUIET_MS - 1)
    expect(gather).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(gather.mock.calls).toEqual([[[group(['P-2', 'P-3'], ['P-3'])]]])
  })

  it('gathers cards that scroll into view, and never the same card twice', async () => {
    const { see, gather } = setup()

    await see(group(['P-2'], ['P-2']))
    // Jira still draws its old order, so the card looks loose again.
    await see(group(['P-2'], ['P-2']))
    expect(gather).toHaveBeenCalledTimes(1)
    await see(group(['P-2', 'P-3'], ['P-3']))
    expect(gather).toHaveBeenCalledTimes(2)
  })

  it('leaves a card alone that the user dragged away from its parent', async () => {
    const { see, gather } = setup()

    await see(group(['P-2', 'P-3'], []))
    await see(group(['P-2', 'P-3'], ['P-2']))
    expect(gather).not.toHaveBeenCalled()
    await see(group(['P-2', 'P-3', 'P-4'], ['P-2', 'P-4']))
    expect(gather).toHaveBeenLastCalledWith([group(['P-3', 'P-4'], ['P-4'])])
  })

  it('gathers a card again after it moved to another column', async () => {
    const { see, gather } = setup()

    await see(group(['P-2'], ['P-2']))
    await see(group(['P-2'], ['P-2'], 'P-1', '2'))
    expect(gather).toHaveBeenCalledTimes(2)
  })

  it('does nothing while the board is not ready, and goes on later', async () => {
    const { see, gather, setReady } = setup()

    setReady(false)
    await see(group(['P-2'], ['P-2']))
    expect(gather).not.toHaveBeenCalled()
    setReady(true)
    await see(group(['P-2'], ['P-2']))
    expect(gather).toHaveBeenCalledTimes(1)
  })

  it('pauses when Jira is away, then tries the same cards again', async () => {
    const { see, gather } = setup(new JiraError('rate-limit', 'Too many requests.'))

    await see(group(['P-2'], ['P-2']))
    await see(group(['P-2'], ['P-2']))
    expect(gather).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    await see(group(['P-2'], ['P-2']))
    expect(gather).toHaveBeenCalledTimes(2)
  })

  it('stops for good when the user may not change the order', async () => {
    const { see, gather } = setup(new JiraError('permission', 'Not allowed.'))

    await see(group(['P-2'], ['P-2']))
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    await see(group(['P-9'], ['P-9'], 'P-8'))
    expect(gather).toHaveBeenCalledTimes(1)
  })

  it('cancels the waiting run when it is turned off, and starts new when it is turned on', async () => {
    const { auto, see, gather } = setup()

    auto.see([group(['P-2'], ['P-2'])])
    auto.reset()
    await vi.advanceTimersByTimeAsync(QUIET_MS)
    expect(gather).not.toHaveBeenCalled()
    await see(group(['P-2'], ['P-2']))
    auto.reset()
    await see(group(['P-2'], ['P-2']))
    expect(gather).toHaveBeenCalledTimes(2)
  })
})
