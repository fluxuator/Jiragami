import { byId, h, makeSwitch, settingRow, Switch } from 'options/ui'
import {
  ACTIVE_FRAME,
  ACTIVE_ICON_THEMES,
  framePath,
  hasFrames,
  ICON_THEME_LABELS,
  IconTheme,
  INACTIVE_FRAME,
  PREVIEW_FRAME_SIZE,
  previewPath,
} from 'shared/icon-themes'
import { saveSettings, Settings } from 'shared/settings'

const FRAME_MS = 30

const palette = byId('palette')
const logo = byId<HTMLImageElement>('logo')
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

let theme: IconTheme = 'blue'
let animate = true
let animateSwitch: Switch | null = null
/** A new preview stops the one that runs: only the newest token may paint. */
let token = 0

const showFinal = (): void => {
  logo.src = `/${previewPath(theme)}`
}

/**
 * Plays the origami frames of the chosen color in the logo, from gray to color. Only this page shows it: the toolbar
 * plays it when Jiragami turns on. With reduced motion, the logo shows the last frame at once.
 */
export function playPreview(): void {
  const mine = ++token

  if (reduceMotion.matches || !hasFrames(theme)) {
    showFinal()

    return
  }

  let frame = INACTIVE_FRAME
  const frames = Array.from(
    { length: ACTIVE_FRAME },
    (_unused, index) => `/${framePath(index, PREVIEW_FRAME_SIZE, theme)}`
  )

  // Loads all frames first, so that the first preview does not stall on a frame that is not loaded yet.
  for (const src of frames) {
    new Image().src = src
  }

  const step = (): void => {
    if (mine !== token) {
      return
    }
    if (frame >= ACTIVE_FRAME) {
      showFinal()

      return
    }
    logo.src = frames[frame] ?? logo.src
    frame += 1
    window.setTimeout(step, FRAME_MS)
  }

  step()
}

/** Saves a color. Only the color changes. The sites and their on/off state stay as they are. */
function choose(value: IconTheme): void {
  if (value !== theme) {
    void saveSettings({ iconTheme: value })
  }
}

/** The name of a color. A saved Mist is marked as old. */
const nameOf = (value: IconTheme, legacy: boolean): string =>
  legacy ? `${ICON_THEME_LABELS[value]} (old)` : ICON_THEME_LABELS[value]

/** One radio of the picker: the icon only. Its name is the accessible name and the hover or focus tooltip. */
function tile(value: IconTheme, legacy: boolean): HTMLButtonElement {
  const name = nameOf(value, legacy)
  const button = h('button', legacy ? 'legacy-tile' : '')
  const image = h('img')

  button.type = 'button'
  button.value = value
  button.setAttribute('role', 'radio')
  button.setAttribute('aria-checked', String(value === theme))
  button.setAttribute('aria-label', name)
  button.dataset.name = name
  // Roving tabindex: the tab key stops once in the group, on the selected color.
  button.tabIndex = value === theme ? 0 : -1
  image.src = `/${previewPath(value)}`
  image.alt = ''
  image.width = 24
  image.height = 24
  button.append(image)
  button.addEventListener('click', () => choose(value))

  return button
}

/** The tiles: the twelve colors, and a saved Mist until the user chooses another color. */
function drawPalette(): void {
  const focused = document.activeElement instanceof HTMLButtonElement && palette.contains(document.activeElement)
  const legacy = !ACTIVE_ICON_THEMES.some((value) => value === theme)

  palette.replaceChildren(
    ...ACTIVE_ICON_THEMES.map((value) => tile(value, false)),
    ...(legacy ? [tile(theme, true)] : [])
  )
  palette.classList.toggle('has-legacy', legacy)
  byId('palette-name').textContent = nameOf(theme, legacy)
  byId('legacy-note').hidden = !legacy
  if (focused) {
    palette.querySelector<HTMLButtonElement>(`button[value="${theme}"]`)?.focus()
  }
}

export function renderToolbarIcon(settings: Settings): void {
  const first = palette.childElementCount === 0
  const changed = settings.iconTheme !== theme

  theme = settings.iconTheme
  animate = settings.animateIcon
  animateSwitch?.set(animate)
  if (changed || first) {
    drawPalette()
    // A new color plays the preview. Opening the page does not.
    if (changed && !first && animate) {
      playPreview()
    } else {
      token += 1
      showFinal()
    }
  }
}

/** Arrow keys move through the radios and select the color, as a native radio group does. */
const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

function moveSelection(event: KeyboardEvent): void {
  const step = STEP[event.key]

  if (step === undefined) {
    return
  }

  const tiles = [...palette.querySelectorAll<HTMLButtonElement>('button[role="radio"]')]
  const current = tiles.findIndex((element) => element === document.activeElement)
  const next = tiles[(current + step + tiles.length) % tiles.length]

  event.preventDefault()
  if (next) {
    next.focus()
    choose(next.value as IconTheme)
  }
}

export function initToolbarIcon(): void {
  palette.addEventListener('keydown', moveSelection)
  animateSwitch = makeSwitch('Animate toolbar icon', (on) => {
    void saveSettings({ animateIcon: on })
  })
  byId('animate-row').replaceWith(
    settingRow('Animate toolbar icon', 'Fold and unfold the icon when Jiragami turns on or off.', animateSwitch.element)
  )
  byId('icon-preview').addEventListener('click', playPreview)
}
