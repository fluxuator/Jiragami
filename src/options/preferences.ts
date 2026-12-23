import { byId, makeSegments, Segments } from 'options/ui'
import { Appearance, loadSettings, saveSettings, Settings } from 'shared/settings'
import { TitleTagSettings } from 'shared/title-prefixes'

const dark = window.matchMedia('(prefers-color-scheme: dark)')
let appearance: Appearance = 'system'
let segments: Segments<Appearance> | null = null

/** The page theme. System follows the operating system, and changes with it. */
function applyAppearance(): void {
  document.documentElement.classList.toggle('dark', appearance === 'dark' || (appearance === 'system' && dark.matches))
}

/** Saves one field of the title tags and keeps the others as they are in storage. */
export async function saveTags(patch: Partial<TitleTagSettings>): Promise<void> {
  const settings = await loadSettings()

  await saveSettings({ titleTags: { ...settings.titleTags, ...patch } })
}

export function renderPreferences(settings: Settings): void {
  appearance = settings.appearance
  segments?.set(appearance)
  applyAppearance()
}

export function initPreferences(): void {
  segments = makeSegments<Appearance>(
    'Appearance',
    [
      ['system', 'System'],
      ['light', 'Light'],
      ['dark', 'Dark'],
    ],
    (value) => {
      appearance = value
      applyAppearance()
      void saveSettings({ appearance: value })
    }
  )
  byId('appearance-row').append(segments.element)
  dark.addEventListener('change', applyAppearance)
}
