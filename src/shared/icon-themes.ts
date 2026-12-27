/** The colors of the active toolbar icon, in the order of the settings page. Blue is the default. */
export const ACTIVE_ICON_THEMES = [
  'blue',
  'aurora',
  'sunset',
  'iris',
  'matcha',
  'ember',
  'honey',
  'orchid',
  'glacier',
  'berry',
  'lagoon',
  'graphite',
] as const

/**
 * Mist is no longer offered: it is hard to see on a light toolbar. A saved Mist stays until the user chooses another
 * color. It has one picture and no origami frames.
 */
export const LEGACY_ICON_THEMES = ['mist'] as const

export const ICON_THEMES = [...ACTIVE_ICON_THEMES, ...LEGACY_ICON_THEMES] as const

export type IconTheme = (typeof ICON_THEMES)[number]

export const DEFAULT_ICON_THEME: IconTheme = 'blue'

export const ICON_THEME_LABELS: Record<IconTheme, string> = {
  blue: 'Blue',
  berry: 'Berry',
  lagoon: 'Lagoon',
  graphite: 'Graphite',
  aurora: 'Aurora',
  sunset: 'Sunset',
  iris: 'Iris',
  matcha: 'Matcha',
  ember: 'Ember',
  honey: 'Honey',
  orchid: 'Orchid',
  glacier: 'Glacier',
  mist: 'Mist',
}

/** Sizes of the origami frames. Chrome picks the size for the display scale factor. */
export const FRAME_SIZES = [16, 20, 24, 32, 40, 48] as const

/** Frame 00 is the gray Ribbon (inactive), the same for all colors. Frame 15 is the Ribbon in the chosen color. */
export const INACTIVE_FRAME = 0
export const ACTIVE_FRAME = 15
/** The time of one frame on the toolbar. */
export const FRAME_DELAY_MS = 15
/** The settings page plays slower, so that the folds can be seen. */
export const PREVIEW_FRAME_DELAY_MS = 100

export function isIconTheme(value: unknown): value is IconTheme {
  return ICON_THEMES.some((theme) => theme === value)
}

export const hasFrames = (theme: IconTheme): boolean => theme !== 'mist'

const two = (frame: number): string => String(frame).padStart(2, '0')

/**
 * The path of one frame, relative to the extension root. The toolbar uses sizes 16 to 48. Size 128 is the store icon
 * (frame 15) and the sharp preview on the settings page, also on a Retina display.
 */
export function framePath(frame: number, size: number, theme: IconTheme): string {
  return frame === INACTIVE_FRAME ? `icons/frames/${size}/00.png` : `icons/${theme}/${size}/${two(frame)}.png`
}

/**
 * A size-to-path dictionary of one frame for `chrome.action.setIcon`. Mist has no frames: it stays gray until its
 * last frame, so an animation never shows another color.
 */
export function frameIcon(frame: number, theme: IconTheme): Record<number, string> {
  if (!hasFrames(theme)) {
    return frame === ACTIVE_FRAME
      ? { 16: 'icons/mist/icon-16.png', 32: 'icons/mist/icon-32.png' }
      : frameIcon(INACTIVE_FRAME, DEFAULT_ICON_THEME)
  }

  return Object.fromEntries(FRAME_SIZES.map((size) => [size, framePath(frame, size, theme)]))
}

/** The size of the frames that the settings page plays: 128 px stays sharp at 48 CSS px on a 2x display. */
export const PREVIEW_FRAME_SIZE = 128

/** The vector picture of a color for the settings page. */
export const previewPath = (theme: IconTheme): string => `icons/${theme}/icon.svg`
