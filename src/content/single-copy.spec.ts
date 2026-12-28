import { createCopyGuard } from 'content/single-copy'

const root = document.documentElement
const warning = (): Element | null => document.querySelector('[data-jiragami-copy-warning]')

describe(createCopyGuard, () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', { runtime: { id: 'mine' } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete root.dataset.jiragamiOwner
    delete root.dataset.jiragamiAdapter
    document.body.innerHTML = ''
  })

  it('takes a free page and keeps it through its own marks', () => {
    const guard = createCopyGuard('mine', vi.fn())

    expect(guard.taken()).toBe(false)
    guard.mark('board')
    expect(guard.taken()).toBe(false)
    expect(root.dataset.jiragamiOwner).toBe('mine')
    expect(root.dataset.jiragamiAdapter).toBe('board')
    expect(warning()).toBeNull()
  })

  it.each([
    ['another copy with the mark', 'jiragamiOwner', 'other'],
    ['a released copy without the mark', 'jiragamiAdapter', 'board'],
  ])('gives way to %s and warns once', (_name, key, value) => {
    root.dataset[key] = value

    const guard = createCopyGuard('mine', vi.fn())

    expect(guard.taken()).toBe(true)
    expect(guard.taken()).toBe(true)
    expect(document.querySelectorAll('[data-jiragami-copy-warning]')).toHaveLength(1)
    expect(warning()?.getAttribute('role')).toBe('alert')
    expect(root.dataset.jiragamiOwner).not.toBe('mine')
  })

  it('reports a released copy that draws after this one, also with the same value', async () => {
    const found = vi.fn()
    const guard = createCopyGuard('mine', found)

    guard.taken()
    guard.mark('board')
    root.dataset.jiragamiAdapter = 'board'

    await vi.waitFor(() => expect(found).toHaveBeenCalled())
    expect(guard.taken()).toBe(true)
  })

  it('leaves the marks of the other copy alone', () => {
    root.dataset.jiragamiAdapter = 'board'

    const guard = createCopyGuard('mine', vi.fn())

    guard.taken()
    guard.release()

    expect(root.dataset.jiragamiAdapter).toBe('board')
  })

  it('frees the page for another copy when it is turned off', () => {
    const guard = createCopyGuard('mine', vi.fn())

    guard.taken()
    guard.mark('board')
    guard.release()

    expect(root.dataset.jiragamiOwner).toBeUndefined()
    expect(root.dataset.jiragamiAdapter).toBeUndefined()
  })

  it('stands down without a warning when the extension of this script was reloaded', () => {
    root.dataset.jiragamiOwner = 'other'
    vi.stubGlobal('chrome', { runtime: {} })

    const guard = createCopyGuard('mine', vi.fn())

    expect(guard.taken()).toBe(true)
    expect(warning()).toBeNull()
  })
})
