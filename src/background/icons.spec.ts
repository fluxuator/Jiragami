import { FRAME_DELAY_MS } from 'background/icon-animator'
import * as Icons from 'background/icons'

type Path = Record<number, string>

const painted: Path[] = []
const badges: string[] = []

beforeEach(() => {
  painted.length = 0
  badges.length = 0
  vi.useFakeTimers()
  vi.stubGlobal('chrome', {
    action: {
      setIcon: ({ path }: { path: Path }) => {
        painted.push(path)

        return Promise.resolve()
      },
      setTitle: () => Promise.resolve(),
      setBadgeBackgroundColor: () => Promise.resolve(),
      setBadgeTextColor: () => Promise.resolve(),
      setBadgeText: ({ text }: { text: string }) => {
        badges.push(text)

        return Promise.resolve()
      },
    },
  })
  vi.resetModules()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const load = async (): Promise<typeof Icons> => import('background/icons')
const first = (path: Path | undefined): string => path?.[16] ?? ''

describe('toolbar icon colors', () => {
  it('plays the frames of the chosen color, from gray to color', async () => {
    const { animator, setIconTheme } = await load()

    setIconTheme('ember')
    animator.remember(1, 'inactive')

    const done = animator.show(1, 'active', true)

    await vi.advanceTimersByTimeAsync(20 * FRAME_DELAY_MS)
    await done

    expect(painted.map(first)).toEqual([
      ...Array.from({ length: 14 }, (_unused, index) => `icons/ember/16/${String(index + 1).padStart(2, '0')}.png`),
      'icons/ember/16/15.png',
    ])
  })

  it('goes on in the new color when the color changes during an animation, and never shows blue', async () => {
    const { animator, setIconTheme } = await load()

    setIconTheme('iris')
    animator.remember(1, 'inactive')

    const done = animator.show(1, 'active', true)

    await vi.advanceTimersByTimeAsync(5 * FRAME_DELAY_MS + 1)
    setIconTheme('honey')
    await vi.advanceTimersByTimeAsync(20 * FRAME_DELAY_MS)
    await done

    const paths = painted.map(first)

    expect(paths.some((path) => path.includes('/blue/'))).toBe(false)
    expect(paths.slice(0, 4).every((path) => path.includes('/iris/'))).toBe(true)
    expect(paths.at(-1)).toBe('icons/honey/16/15.png')
  })

  it('plays the reverse in the same color to the shared gray frame, then shows the OFF badge', async () => {
    const { animator, setIconTheme } = await load()

    setIconTheme('glacier')
    animator.remember(1, 'active')

    const done = animator.show(1, 'disabled', true)

    await vi.advanceTimersByTimeAsync(20 * FRAME_DELAY_MS)
    await done

    const paths = painted.map(first)

    expect(paths[0]).toBe('icons/glacier/16/14.png')
    expect(paths.slice(0, -1).every((path) => path.includes('/glacier/'))).toBe(true)
    expect(paths.at(-1)).toBe('icons/frames/16/00.png')
    expect(badges.at(-1)).toBe('OFF')
  })
})
