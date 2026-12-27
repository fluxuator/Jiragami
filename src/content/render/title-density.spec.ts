import {
  attachTitleDensity,
  clearTitleDensityCache,
  densityFor,
  detachTitleDensity,
  measureIntrinsicWidths,
} from 'content/render/title-density'
import { showSegments } from 'content/render/title-overflow'
import { DEFAULT_TITLE_TAGS, TitleTagSettings } from 'shared/title-prefixes'

const settings = (display: TitleTagSettings['display']): TitleTagSettings => ({
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  display,
})

describe(densityFor, () => {
  const widths = { full: 200, compact: 120 }

  it('keeps individual badges full at every width', () => {
    expect(densityFor('individual', 10, widths)).toBe('full')
  })

  it('picks full, compact or overflow from the available width', () => {
    expect(densityFor('auto', 260, widths)).toBe('full')
    expect(densityFor('auto', 150, widths)).toBe('compact')
    expect(densityFor('auto', 90, widths)).toBe('overflow')
    expect(densityFor('compact', 260, widths)).toBe('compact')
    expect(densityFor('compact', 90, widths)).toBe('overflow')
  })

  it('keeps the pill on a narrow card, also when separate badges would fit', () => {
    const small = { full: 100, compact: 80 }

    expect(densityFor('auto', 166, small)).toBe('compact')
    expect(densityFor('auto', 246, small)).toBe('full')
  })

  it('accepts the width at the threshold', () => {
    expect(densityFor('auto', 200, widths)).toBe('full')
    expect(densityFor('auto', 120, widths)).toBe('compact')
  })
})

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  callback: ResizeObserverCallback
  observed: Element[] = []

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    FakeResizeObserver.instances.push(this)
  }

  observe(element: Element): void {
    this.observed.push(element)
  }

  disconnect(): void {
    this.observed = []
  }

  emit(width: number): void {
    this.callback([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver)
  }
}

function badgeRoot(): HTMLElement {
  const root = document.createElement('span')

  root.className = 'tags'
  root.innerHTML =
    '<span class="tag-track" data-jiragami-own="">' +
    '<span class="badge jiragami-color-blue" data-jiragami-text="API" data-jiragami-own=""></span>' +
    '<span class="badge jiragami-color-teal" data-jiragami-text="Backend" data-jiragami-own=""></span>' +
    '</span>'
  document.body.append(root)

  return root
}

describe(attachTitleDensity, () => {
  beforeEach(() => {
    clearTitleDensityCache()
    FakeResizeObserver.instances = []
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('measures badge rows for the width comparison', () => {
    const root = badgeRoot()

    Object.defineProperty(root, 'getBoundingClientRect', { value: () => ({ width: 300 }) as DOMRect })

    const cloneSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this.classList.contains('tag-track')) {
        return { width: this.closest('[data-density="compact"]') ? 120 : 200 } as DOMRect
      }

      return { width: 280 } as DOMRect
    })

    try {
      expect(measureIntrinsicWidths(root)).toEqual({ full: 200, compact: 120, segments: [280, 280] })
      expect(measureIntrinsicWidths(root)).toEqual({ full: 200, compact: 120, segments: [280, 280] })
    } finally {
      cloneSpy.mockRestore()
    }
  })

  it('updates density from the observer and stops cleanly', () => {
    const root = badgeRoot()

    Object.defineProperty(root, 'getBoundingClientRect', { value: () => ({ width: 300 }) as DOMRect })

    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      if (this === root) {
        return { width: 300 } as DOMRect
      }
      if (this.classList.contains('tag-track')) {
        return { width: this.closest('[data-density="compact"]') ? 120 : 200 } as DOMRect
      }

      return { width: 0 } as DOMRect
    })

    try {
      const cleanup = attachTitleDensity(root, settings('auto'))

      expect(root.dataset.density).toBe('full')

      const observer = FakeResizeObserver.instances[0]

      expect(observer?.observed).toContain(root)

      observer?.emit(150)
      expect(root.dataset.density).toBe('compact')

      observer?.emit(90)
      expect(root.dataset.density).toBe('overflow')

      cleanup()
      expect(observer?.observed).toEqual([])
      detachTitleDensity(root)
    } finally {
      rectSpy.mockRestore()
    }
  })

  it('uses compact when compact is chosen and measurement is unavailable', () => {
    const root = badgeRoot()

    Object.defineProperty(root, 'getBoundingClientRect', { value: () => ({ width: 0 }) as DOMRect })

    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 0 } as DOMRect)

    try {
      attachTitleDensity(root, settings('compact'))
      expect(root.dataset.density).toBe('compact')
    } finally {
      rectSpy.mockRestore()
    }
  })
})

describe(showSegments, () => {
  const root = (): HTMLElement => {
    const element = document.createElement('span')

    element.innerHTML = `${['WEB', 'API', 'IOS', 'BE']
      .map((value) => `<span data-jiragami-text="${value}"></span>`)
      .join('')}<span data-jiragami-more="" hidden></span><span data-jiragami-more-list=""></span>`

    return element
  }
  const shown = (element: HTMLElement): string[] =>
    [...element.querySelectorAll<HTMLElement>('[data-jiragami-text]:not([hidden])')].map(
      (badge) => badge.dataset.jiragamiText!
    )

  it('keeps what fits, counts the rest as "+N", and names them', () => {
    const element = root()
    const more = element.querySelector<HTMLElement>('[data-jiragami-more]')!

    showSegments(element, [30, 30, 30, 30], 90)
    expect(shown(element)).toEqual(['WEB', 'API'])
    expect([more.hidden, more.dataset.jiragamiMore, more.getAttribute('aria-label')]).toEqual([
      false,
      '+2',
      '2 more: IOS, BE',
    ])
    expect(element.querySelector('[data-jiragami-more-list]')?.getAttribute('data-jiragami-more-list')).toBe('IOS, BE')

    showSegments(element, [30, 30, 30, 30], 200)
    expect(shown(element)).toEqual(['WEB', 'API', 'IOS', 'BE'])
    expect(more.hidden).toBe(true)
  })

  it('cuts long labels before it hides one behind "+N"', () => {
    const element = root()
    const badges = [...element.querySelectorAll<HTMLElement>('[data-jiragami-text]')]
    const cuts = (): string[] => badges.map((badge) => badge.style.maxWidth)

    showSegments(element, [30, 100, 30, 30], 170)
    expect(shown(element)).toEqual(['WEB', 'API', 'IOS', 'BE'])
    expect(cuts()).toEqual(['', '80px', '', ''])
    expect(badges[1]!.title).toBe('API')

    showSegments(element, [100, 100, 100, 100], 150)
    expect(shown(element)).toEqual(['WEB', 'API'])
    expect(cuts()).toEqual(['61px', '61px', '', ''])

    showSegments(element, [30, 100, 30, 30], 300)
    expect(cuts()).toEqual(['', '', '', ''])
    expect(badges[1]!.title).toBe('')
  })

  it('shows only the count when not even one segment fits beside it', () => {
    const element = root()

    showSegments(element, [30, 30, 30, 30], 20)
    expect(shown(element)).toEqual([])
    expect(element.querySelector('[data-jiragami-more]')?.getAttribute('data-jiragami-more')).toBe('+4')
  })
})
