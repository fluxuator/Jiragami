import { PrefixGlyph, prefixIcon } from 'content/render/icons'
import { mount } from 'content/render/mount'
import { createElement } from 'preact'
import { PREFIX_ICON_IDS, PREFIX_ICON_SVGS } from 'shared/prefix-icons'

describe('prefix icons', () => {
  it('loads every registry icon from its SVG file', () => {
    for (const name of PREFIX_ICON_IDS) {
      if (name === 'none') {
        continue
      }

      const markup = PREFIX_ICON_SVGS[name]

      expect(markup).toContain('<svg')
      expect(markup).toContain('viewBox="0 0 256 256"')
      expect(markup).toContain('fill="currentColor"')
      expect(markup).toMatch(/<(path|rect|circle|ellipse)\b/)
    }
  })

  it('renders the SVG children in a Preact glyph', () => {
    const svg = mount<SVGSVGElement>(createElement(PrefixGlyph, { name: 'database' }))

    expect(svg.tagName.toLowerCase()).toBe('svg')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('viewBox')).toBe('0 0 256 256')
    expect(svg.getAttribute('fill')).toBe('currentColor')
    expect(svg.querySelector('path')).not.toBeNull()
  })

  it('creates a sized SVG element and no element for none', () => {
    const svg = prefixIcon('server', 20)

    expect(svg?.getAttribute('width')).toBe('20')
    expect(svg?.getAttribute('class')).toBe('jiragami-icon')
    expect(svg?.getAttribute('viewBox')).toBe('0 0 256 256')
    expect(svg?.querySelectorAll('path')).toHaveLength(1)
    expect(prefixIcon('none')).toBeNull()
  })
})
