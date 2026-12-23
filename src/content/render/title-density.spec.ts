import {
  attachTitleDensity,
  clearTitleDensityCache,
  densityFor,
  detachTitleDensity,
  measureIntrinsicWidths,
} from 'content/render/title-density'
import { DEFAULT_TITLE_TAGS, TitleTagSettings } from 'shared/title-prefixes'

const settings = (display: TitleTagSettings['display']): TitleTagSettings => ({
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  display,
})

describe('densityFor', () => {
  const widths = { full: 200, compact: 120 }

  it('keeps individual badges full at every width', () => {
    expect(densityFor('individual', 10, widths)).toBe('full')
  })

  it('picks full, compact or wrapped from the available width', () => {
    expect(densityFor('auto', 260, widths)).toBe('full')
    expect(densityFor('auto', 150, widths)).toBe('compact')
    expect(densityFor('auto', 90, widths)).toBe('wrapped')
    expect(densityFor('compact', 260, widths)).toBe('compact')
    expect(densityFor('compact', 90, widths)).toBe('wrapped')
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

  root.className = 'jiragami-tags'
  root.innerHTML =
    '<span class="jiragami-tag-track" data-jiragami-own="">' +
    '<span class="jiragami-badge jiragami-color-blue" data-jiragami-text="API" data-jiragami-own=""></span>' +
    '<span class="jiragami-badge jiragami-color-teal" data-jiragami-text="Backend" data-jiragami-own=""></span>' +
    '</span>'
  document.body.append(root)

  return root
}

describe('attachTitleDensity', () => {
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
      if (this.classList.contains('jiragami-tag-track')) {
        return { width: this.closest('[data-density="compact"]') ? 120 : 200 } as DOMRect
      }

      return { width: 280 } as DOMRect
    })

    try {
      expect(measureIntrinsicWidths(root)).toEqual({ full: 200, compact: 120 })
      expect(measureIntrinsicWidths(root)).toEqual({ full: 200, compact: 120 })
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
      if (this.classList.contains('jiragami-tag-track')) {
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
      expect(root.dataset.density).toBe('wrapped')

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
