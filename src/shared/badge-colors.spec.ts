import {
  BADGE_COLORS,
  BADGE_HUES,
  BADGE_INTENSITIES,
  badgeColorLabel,
  badgeColorStyle,
  normalizeColor,
} from 'shared/badge-colors'

/* The backgrounds of the light theme, exactly as requested: pastel, balanced, vivid. */
const REQUESTED = [
  ['#eff6ff', '#bfdbfe', '#60a5fa'],
  ['#eef2ff', '#c7d2fe', '#818cf8'],
  ['#f5f3ff', '#ddd6fe', '#a78bfa'],
  ['#fae8ff', '#f0abfc', '#e879f9'],
  ['#fce7f3', '#f9a8d4', '#f472b6'],
  ['#ffe4e6', '#fda4af', '#fb7185'],
  ['#fee2e2', '#fca5a5', '#f87171'],
  ['#ffedd5', '#fdba74', '#fb923c'],
  ['#fef3c7', '#fcd34d', '#fbbf24'],
  ['#ecfccb', '#bef264', '#a3e635'],
  ['#dcfce7', '#86efac', '#4ade80'],
  ['#ccfbf1', '#5eead4', '#2dd4bf'],
  ['#cffafe', '#67e8f9', '#22d3ee'],
  ['#f1f5f9', '#cbd5e1', '#94a3b8'],
]

/** The order of the picker: one row per intensity. */
const ROWS = [0, 1, 2].flatMap((row) => REQUESTED.map((hue) => hue[row]!))

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255

    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

const contrast = (a: string, b: string): number => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)

  return (high! + 0.05) / (low! + 0.05)
}

describe(badgeColorStyle, () => {
  it('has one dark border of its own hue for the three intensities on the light theme', () => {
    const borders = BADGE_COLORS.map((color) => badgeColorStyle(color)['--badge-light-border'])
    const byHue = '1e40af 3730a3 5b21b6 86198f 9d174d 9f1239 991b1b 9a3412 92400e 3f6212 166534 115e59 155e75 334155'
      .split(' ')
      .map((code) => `#${code}`)

    expect(borders).toEqual([...byHue, ...byHue, ...byHue])
  })

  it('has 14 hues in 3 intensities, each saved as its own hex code', () => {
    expect(BADGE_HUES).toHaveLength(14)
    expect(BADGE_INTENSITIES).toEqual(['pastel', 'balanced', 'vivid'])
    expect(BADGE_COLORS).toEqual(ROWS)
    expect(BADGE_COLORS.map((color) => badgeColorStyle(color)['--badge-light-bg'])).toEqual(ROWS)
    expect(new Set(BADGE_COLORS).size).toBe(42)
    expect(BADGE_COLORS.every((color) => /^#[0-9a-f]{6}$/.test(color))).toBe(true)
  })

  it.each(['light', 'dark'])('keeps text and icon readable on the %s theme, with distinct backgrounds', (theme) => {
    const styles = BADGE_COLORS.map((color) => badgeColorStyle(color))

    for (const style of styles) {
      const background = style[`--badge-${theme}-bg`]!

      expect(contrast(style[`--badge-${theme}-fg`]!, background)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(style[`--badge-${theme}-icon`]!, background)).toBeGreaterThanOrEqual(3)
    }
    expect(new Set(styles.map((style) => style[`--badge-${theme}-bg`])).size).toBe(42)
  })
})

describe(normalizeColor, () => {
  it('keeps a palette hex code in any case', () => {
    expect(normalizeColor('#BFDBFE')).toBe('#bfdbfe')
    expect(badgeColorLabel('#bfdbfe')).toBe('Blue, balanced')
  })

  it('reads the ids that older versions saved', () => {
    expect(badgeColorLabel(normalizeColor('blue-1')!)).toBe('Blue, pastel')
    expect(badgeColorLabel(normalizeColor('blue-3')!)).toBe('Blue, balanced')
    expect(badgeColorLabel(normalizeColor('magenta-6')!)).toBe('Pink, vivid')
    expect(badgeColorLabel(normalizeColor('yellow-4')!)).toBe('Amber, balanced')
    expect(badgeColorLabel(normalizeColor('gray-2')!)).toBe('Gray, balanced')
    expect(badgeColorLabel(normalizeColor('teal')!)).toBe('Teal, balanced')
  })

  it('reads the hex codes of the first palette', () => {
    expect(badgeColorLabel(normalizeColor('#93c5fd')!)).toBe('Blue, balanced')
    expect(badgeColorLabel(normalizeColor('#dbeafe')!)).toBe('Blue, pastel')
    expect(badgeColorLabel(normalizeColor('#f59e0b')!)).toBe('Amber, vivid')
    expect(badgeColorLabel(normalizeColor('#d1d5db')!)).toBe('Gray, balanced')
  })

  it('refuses anything else', () => {
    expect(['#123456', 'blue-7', 'crimson', 3, undefined].map(normalizeColor)).toEqual(Array(5).fill(undefined))
  })
})
