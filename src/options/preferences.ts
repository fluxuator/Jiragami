import { byId, makeSegments, makeSwitch, Segments, settingRow, Switch } from 'options/ui'
import { Appearance, loadSettings, saveSettings, Settings } from 'shared/settings'
import { TitleTagSettings } from 'shared/title-tags'

const dark = window.matchMedia('(prefers-color-scheme: dark)')
let appearance: Appearance = 'system'
let segments: Segments<Appearance> | null = null
let tags: Switch | null = null
let icons: Switch | null = null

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
  tags?.set(settings.titleTags.enabled)
  icons?.set(settings.titleTags.showIcons)
  // Icons need badges.
  if (icons) {
    icons.element.disabled = !settings.titleTags.enabled
  }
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
  tags = makeSwitch('Show title tags as badges', (on) => void saveTags({ enabled: on }))
  icons = makeSwitch('Show scope icons', (on) => void saveTags({ showIcons: on }))
  byId('appearance-row').append(segments.element)
  byId('tags-row').replaceWith(
    settingRow(
      'Show title tags as badges',
      'Show a prefix such as [WEB,API:BE] as badges above the title.',
      tags.element
    )
  )
  byId('icons-row').replaceWith(settingRow('Show scope icons', 'Add an icon to each scope badge.', icons.element))
  dark.addEventListener('change', applyAppearance)
}
