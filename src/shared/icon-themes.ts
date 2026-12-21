export const ICON_THEMES = ['blue', 'mist', 'graphite'] as const

export type IconTheme = (typeof ICON_THEMES)[number]

export const DEFAULT_ICON_THEME: IconTheme = 'blue'

export const ICON_THEME_LABELS: Record<IconTheme, string> = { blue: 'Blue', mist: 'Mist', graphite: 'Graphite' }

export function isIconTheme(value: unknown): value is IconTheme {
  return ICON_THEMES.some((theme) => theme === value)
}

/** Paths of one theme, relative to the extension root. */
export function iconPath(theme: IconTheme, size: 16 | 32 | 48 | 128): string {
  return `icons/${theme}/icon-${size}.png`
}
