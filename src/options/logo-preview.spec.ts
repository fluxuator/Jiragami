import { act, renderHook } from '@testing-library/preact'
import { useLogoPreview } from 'options/logo-preview'

const FRAME = 100
const shown = (logo: string): string => /(\d\d)\.png$/.exec(logo)?.[1] ?? 'still'

async function wait(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe(useLogoPreview, () => {
  it('folds the logo to gray and unfolds it again, 100 ms for each frame', async () => {
    const { result, unmount } = renderHook(() => useLogoPreview('blue', true))
    const seen: string[] = []

    await act(() => result.current.play())
    for (let index = 0; index < 31; index++) {
      seen.push(shown(result.current.logo))
      await wait(FRAME)
    }

    const unfold = Array.from({ length: 16 }, (_unused, frame) => String(frame).padStart(2, '0'))

    expect(seen).toEqual([...unfold.toReversed(), ...unfold.slice(1)])
    expect(shown(result.current.logo)).toBe('still')

    // Preact runs effect cleanups after paint. Without act they can run after jsdom is gone.
    await act(() => unmount())
  })
})
