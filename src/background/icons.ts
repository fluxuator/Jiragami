import { Animator, createAnimator, IconState } from 'background/icon-animator'
import { DEFAULT_ICON_THEME, frameIcon, IconTheme } from 'shared/icon-themes'

/** The color of the icon. The worker reads it from the settings before it paints (`ready`). */
let theme: IconTheme = DEFAULT_ICON_THEME

export function setIconTheme(next: IconTheme): void {
  theme = next
}

export const TITLES: Record<IconState, string> = {
  inactive: 'Jiragami - Waiting for Jira',
  active: 'Jiragami - Active',
  disabled: 'Jiragami - Disabled. Click to enable',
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
