import { Animator, createAnimator, IconState } from 'background/icon-animator'
import { DEFAULT_ICON_THEME, FRAME_SIZES, frameIcon, framePath, IconTheme } from 'shared/icon-themes'

/** The color of the icon. The worker reads it from the settings before it paints (`ready`). */
let theme: IconTheme = DEFAULT_ICON_THEME
let cue: Promise<Record<number, ImageData>> | null = null

/** Use the supplied gray frame with a small plus as the default for sites awaiting access. */
export function cueIcon(): Promise<Record<number, ImageData>> {
  cue ??= drawCueIcon()

  return cue
}

/** The gray frame with a blue plus: a Jira page where one click turns Jiragami on. */
async function drawCueIcon(): Promise<Record<number, ImageData>> {
  const entries = await Promise.all(
    FRAME_SIZES.map(async (size) => {
      const response = await fetch(chrome.runtime.getURL(framePath(0, size, DEFAULT_ICON_THEME)))

      if (!response.ok) {
        throw new Error('Cannot load toolbar icon')
      }

      const image = await createImageBitmap(await response.blob())
      const canvas = new OffscreenCanvas(size, size)
      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('Cannot draw toolbar icon')
      }
      context.drawImage(image, 0, 0)
      image.close()
      context.beginPath()
      context.arc(size * 0.76, size * 0.76, size * 0.22, 0, Math.PI * 2)
      context.fillStyle = '#0c66e4'
      context.fill()
      context.strokeStyle = '#ffffff'
      context.lineWidth = Math.max(1, size * 0.07)
      context.lineCap = 'round'
      context.beginPath()
      context.moveTo(size * 0.65, size * 0.76)
      context.lineTo(size * 0.87, size * 0.76)
      context.moveTo(size * 0.76, size * 0.65)
      context.lineTo(size * 0.76, size * 0.87)
      context.stroke()

      return [size, context.getImageData(0, 0, size, size)] as const
    })
  )

  return Object.fromEntries(entries)
}

/** A tab that left a known site gets the plain gray icon again. */
export async function showAvailableIcon(tabId: number): Promise<void> {
  await Promise.all([
    chrome.action.setIcon({ tabId, path: frameIcon(0, DEFAULT_ICON_THEME) }),
    chrome.action.setTitle({ tabId, title: 'Jiragami - Click to turn on' }),
    chrome.action.setBadgeText({ tabId, text: '' }),
  ])
}

export function setIconTheme(next: IconTheme): void {
  theme = next
}

export const TITLES: Record<IconState, string> = {
  inactive: 'Jiragami - Waiting for Jira',
  active: 'Jiragami - Active',
  disabled: 'Jiragami - Off for this site',
}

// Slate, not red or orange: a site that the user turned off is not an error.
const BADGE_COLOR = '#475569'
const BADGE_TEXT_COLOR = '#FFFFFF'

function paint(tabId: number, frame: number): Promise<void> {
  // The color is read for each frame: a color change during an animation goes on in the new color.
  return chrome.action.setIcon({ tabId, path: frameIcon(frame, theme) })
}

async function decorate(tabId: number, state: IconState, badge: boolean): Promise<void> {
  await Promise.all([
    chrome.action.setTitle({ tabId, title: TITLES[state] }),
    ...(badge
      ? [
          chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR }),
          chrome.action.setBadgeTextColor({ tabId, color: BADGE_TEXT_COLOR }),
        ]
      : []),
  ])
  await chrome.action.setBadgeText({ tabId, text: badge ? 'OFF' : '' })
}

export const animator: Animator = createAnimator({
  paint,
  decorate,
  wait: (ms) =>
    new Promise((resolve) => {
      setTimeout(resolve, ms)
    }),
})
