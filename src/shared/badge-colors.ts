/*
 * The badge colors. A rule saves the hex code of the light background of its variant. The other colors of the variant,
 * for both themes, are written out below: nothing is mixed or computed.
 */
export const BADGE_INTENSITIES = ['pastel', 'balanced', 'vivid'] as const
export type BadgeIntensity = (typeof BADGE_INTENSITIES)[number]

/* Per theme: background, border, text and icon. The light background is the saved code. */
const PALETTE = {
  blue: {
    pastel: { light: 'eff6ff 1e40af 1e40af 1d4ed8', dark: '1e3a8a 1d4ed8 dbeafe bfdbfe' },
    balanced: { light: 'bfdbfe 1e40af 1e3a8a 1e40af', dark: '1d4ed8 3b82f6 ffffff ffffff' },
    vivid: { light: '60a5fa 1e40af 172554 172554', dark: '60a5fa 93c5fd 172554 172554' },
  },
  indigo: {
    pastel: { light: 'eef2ff 3730a3 3730a3 4338ca', dark: '312e81 4338ca e0e7ff c7d2fe' },
    balanced: { light: 'c7d2fe 3730a3 312e81 3730a3', dark: '4338ca 6366f1 ffffff ffffff' },
    vivid: { light: '818cf8 3730a3 1e1b4b 1e1b4b', dark: '818cf8 a5b4fc 1e1b4b 1e1b4b' },
  },
  violet: {
    pastel: { light: 'f5f3ff 5b21b6 5b21b6 6d28d9', dark: '4c1d95 6d28d9 ede9fe ddd6fe' },
    balanced: { light: 'ddd6fe 5b21b6 4c1d95 5b21b6', dark: '6d28d9 8b5cf6 ffffff ffffff' },
    vivid: { light: 'a78bfa 5b21b6 2e1065 2e1065', dark: 'a78bfa c4b5fd 2e1065 2e1065' },
  },
  purple: {
    pastel: { light: 'fae8ff 86198f 86198f a21caf', dark: '701a75 a21caf fae8ff f5d0fe' },
    balanced: { light: 'f0abfc 86198f 701a75 86198f', dark: 'a21caf d946ef ffffff ffffff' },
    vivid: { light: 'e879f9 86198f 4a044e 4a044e', dark: 'e879f9 f0abfc 4a044e 4a044e' },
  },
  pink: {
    pastel: { light: 'fce7f3 9d174d 9d174d be185d', dark: '831843 be185d fce7f3 fbcfe8' },
    balanced: { light: 'f9a8d4 9d174d 831843 9d174d', dark: 'be185d ec4899 ffffff ffffff' },
    vivid: { light: 'f472b6 9d174d 500724 500724', dark: 'f472b6 f9a8d4 500724 500724' },
  },
  rose: {
    pastel: { light: 'ffe4e6 9f1239 9f1239 be123c', dark: '881337 be123c ffe4e6 fecdd3' },
    balanced: { light: 'fda4af 9f1239 881337 9f1239', dark: 'be123c f43f5e ffffff ffffff' },
    vivid: { light: 'fb7185 9f1239 4c0519 4c0519', dark: 'fb7185 fda4af 4c0519 4c0519' },
  },
  red: {
    pastel: { light: 'fee2e2 991b1b 991b1b b91c1c', dark: '7f1d1d b91c1c fee2e2 fecaca' },
    balanced: { light: 'fca5a5 991b1b 7f1d1d 991b1b', dark: 'b91c1c ef4444 ffffff ffffff' },
    vivid: { light: 'f87171 991b1b 450a0a 450a0a', dark: 'f87171 fca5a5 450a0a 450a0a' },
  },
  orange: {
    pastel: { light: 'ffedd5 9a3412 9a3412 c2410c', dark: '7c2d12 c2410c ffedd5 fed7aa' },
    balanced: { light: 'fdba74 9a3412 7c2d12 9a3412', dark: 'c2410c f97316 ffffff ffffff' },
    vivid: { light: 'fb923c 9a3412 431407 431407', dark: 'fb923c fdba74 431407 431407' },
  },
  amber: {
    pastel: { light: 'fef3c7 92400e 92400e b45309', dark: '78350f b45309 fef3c7 fde68a' },
    balanced: { light: 'fcd34d 92400e 78350f 92400e', dark: 'b45309 f59e0b ffffff ffffff' },
    vivid: { light: 'fbbf24 92400e 451a03 451a03', dark: 'fbbf24 fcd34d 451a03 451a03' },
  },
  lime: {
    pastel: { light: 'ecfccb 3f6212 3f6212 4d7c0f', dark: '365314 4d7c0f ecfccb d9f99d' },
    balanced: { light: 'bef264 3f6212 365314 3f6212', dark: '4d7c0f 84cc16 ffffff ffffff' },
    vivid: { light: 'a3e635 3f6212 1a2e05 1a2e05', dark: 'a3e635 bef264 1a2e05 1a2e05' },
  },
  green: {
    pastel: { light: 'dcfce7 166534 166534 15803d', dark: '14532d 15803d dcfce7 bbf7d0' },
    balanced: { light: '86efac 166534 14532d 166534', dark: '15803d 22c55e ffffff ffffff' },
    vivid: { light: '4ade80 166534 052e16 052e16', dark: '4ade80 86efac 052e16 052e16' },
  },
  teal: {
    pastel: { light: 'ccfbf1 115e59 115e59 0f766e', dark: '134e4a 0f766e ccfbf1 99f6e4' },
    balanced: { light: '5eead4 115e59 134e4a 115e59', dark: '0f766e 14b8a6 ffffff ffffff' },
    vivid: { light: '2dd4bf 115e59 042f2e 042f2e', dark: '2dd4bf 5eead4 042f2e 042f2e' },
  },
  cyan: {
    pastel: { light: 'cffafe 155e75 155e75 0e7490', dark: '164e63 0e7490 cffafe a5f3fc' },
    balanced: { light: '67e8f9 155e75 164e63 155e75', dark: '0e7490 06b6d4 ffffff ffffff' },
    vivid: { light: '22d3ee 155e75 083344 083344', dark: '22d3ee 67e8f9 083344 083344' },
  },
  gray: {
    pastel: { light: 'f1f5f9 334155 1e293b 334155', dark: '0f172a 334155 f1f5f9 e2e8f0' },
    balanced: { light: 'cbd5e1 334155 0f172a 1e293b', dark: '334155 64748b ffffff ffffff' },
    vivid: { light: '94a3b8 334155 020617 020617', dark: '94a3b8 cbd5e1 020617 020617' },
  },
} as const

export type BadgeHue = keyof typeof PALETTE
export const BADGE_HUES = Object.keys(PALETTE) as BadgeHue[]

interface Variant {
  hue: BadgeHue
  intensity: BadgeIntensity
  style: Record<string, string>
}

function variant(hue: BadgeHue, intensity: BadgeIntensity): [string, Variant] {
  const style = Object.fromEntries(
    Object.entries(PALETTE[hue][intensity]).flatMap(([theme, tones]) =>
      tones.split(' ').map((tone, at) => [`--badge-${theme}-${['bg', 'border', 'fg', 'icon'][at]!}`, `#${tone}`])
    )
  )

  return [style['--badge-light-bg']!, { hue, intensity, style }]
}

const VARIANTS: ReadonlyMap<string, Variant> = new Map(
  BADGE_INTENSITIES.flatMap((intensity) => BADGE_HUES.map((hue) => variant(hue, intensity)))
)

/** Row by row, the order of the picker: all pastel, all balanced, all vivid. The hues keep one order. */
export const BADGE_COLORS: readonly string[] = [...VARIANTS.keys()]

export const badgeColor = (hue: BadgeHue, intensity: BadgeIntensity = 'balanced'): string =>
  BADGE_COLORS[BADGE_INTENSITIES.indexOf(intensity) * BADGE_HUES.length + BADGE_HUES.indexOf(hue)]!

/** The CSS variables of a saved color, for both themes. `title-tags.module.scss` picks the theme. */
export const badgeColorStyle = (color: string): Record<string, string> => VARIANTS.get(color)?.style ?? {}

export function badgeColorLabel(color: string): string {
  const found = VARIANTS.get(color)

  return found ? `${found.hue[0]!.toUpperCase()}${found.hue.slice(1)}, ${found.intensity}` : color
}

/* The hex codes of the first palette, in the order of the intensities. */
const FIRST_PALETTE: Record<BadgeHue, string> = {
  blue: 'dbeafe 93c5fd 2563eb',
  indigo: 'e0e7ff a5b4fc 4f46e5',
  violet: 'ede9fe c4b5fd 7c3aed',
  purple: 'f3e8ff d8b4fe 9333ea',
  pink: 'fce7f3 f9a8d4 db2777',
  rose: 'ffe4e6 fda4af e11d48',
  red: 'fee2e2 fca5a5 dc2626',
  orange: 'ffedd5 fdba74 f97316',
  amber: 'fef3c7 fcd34d f59e0b',
  lime: 'ecfccb bef264 84cc16',
  green: 'dcfce7 86efac 22c55e',
  teal: 'ccfbf1 5eead4 14b8a6',
  cyan: 'cffafe 67e8f9 06b6d4',
  gray: 'f3f4f6 d1d5db 4b5563',
}

const REPLACED: ReadonlyMap<string, string> = new Map(
  BADGE_HUES.flatMap((hue) =>
    FIRST_PALETTE[hue].split(' ').map((code, at) => [`#${code}`, badgeColor(hue, BADGE_INTENSITIES[at])])
  )
)

/* Older versions saved "hue" or "hue-step", with steps 1 to 6. */
const RENAMED: Record<string, BadgeHue> = { yellow: 'amber', magenta: 'pink' }

/** A palette hex code, also from an id of an older version. Undefined for anything else. */
export function normalizeColor(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const color = value.toLowerCase()

  const known = VARIANTS.has(color) ? color : REPLACED.get(color)

  if (known) {
    return known
  }

  const [, name = '', step] = /^([a-z]+)(?:-([1-6]))?$/.exec(color) ?? []
  const hue = RENAMED[name] ?? BADGE_HUES.find((item) => item === name)

  if (!hue) {
    return undefined
  }
  // "gray-2" was the default of a new rule, so it becomes the new default.
  if (!step || color === 'gray-2') {
    return badgeColor(hue)
  }

  return badgeColor(hue, BADGE_INTENSITIES[Math.ceil(Number(step) / 2) - 1])
}
