import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  ACTIVE_ICON_THEMES,
  FRAME_SIZES,
  frameIcon,
  framePath,
  hasFrames,
  ICON_THEMES,
  isIconTheme,
  PREVIEW_FRAME_SIZE,
  previewPath,
} from 'shared/icon-themes'

const publicFile = (path: string): boolean => existsSync(join(import.meta.dirname, '../../public', path))

describe('icon themes', () => {
  it('offers twelve colors with blue first, and keeps Mist out of the choices', () => {
    expect(ACTIVE_ICON_THEMES).toEqual([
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
    ])
    expect(ACTIVE_ICON_THEMES).not.toContain('mist')
  })

  it('still reads a saved Mist, and the old values', () => {
    for (const theme of ['mist', 'blue', 'graphite', 'glacier']) {
      expect(isIconTheme(theme)).toBe(true)
    }
    expect(isIconTheme('pink')).toBe(false)
  })
})

describe('icon paths', () => {
  it('uses one gray frame 00 for all colors', () => {
    expect(framePath(0, 16, 'berry')).toBe('icons/frames/16/00.png')
    expect(framePath(0, 16, 'blue')).toBe(framePath(0, 16, 'berry'))
  })

  it('names the frames of a color with two digits', () => {
    expect(framePath(5, 16, 'berry')).toBe('icons/berry/16/05.png')
    expect(framePath(15, 48, 'blue')).toBe('icons/blue/48/15.png')
  })

  it('gives every toolbar size of a frame', () => {
    expect(Object.keys(frameIcon(15, 'blue')).map(Number)).toEqual([...FRAME_SIZES])
  })

  it('shows gray, never another color, during the frames of Mist (it has no frames)', () => {
    expect(hasFrames('mist')).toBe(false)
    expect(frameIcon(7, 'mist')).toEqual(frameIcon(0, 'mist'))
    expect(Object.values(frameIcon(15, 'mist'))[0]).toBe('icons/mist/icon-16.png')
  })

  it('points only to files that exist', () => {
    const paths = ICON_THEMES.flatMap((theme) => [
      ...Array.from({ length: 16 }, (_unused, frame) => Object.values(frameIcon(frame, theme))).flat(),
      previewPath(theme),
      ...(hasFrames(theme)
        ? Array.from({ length: 16 }, (_unused, frame) => framePath(frame, PREVIEW_FRAME_SIZE, theme))
        : []),
    ])

    expect(paths.filter((path) => !publicFile(path))).toEqual([])
  })
})
