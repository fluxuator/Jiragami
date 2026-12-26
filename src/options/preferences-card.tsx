import { AppearanceControl, PrefItem, SettingsCard, Toggle } from '@fluxuator/plugwright/settings'
import { JSX } from 'preact'
import { saveSettings, Settings } from 'shared/settings'

export function SubtasksCard({ settings }: { settings: Settings }): JSX.Element {
  return (
    <SettingsCard title="Subtasks" icon="layers" iconTone="active">
      {/* Off by default: Jiragami changes nothing in Jira until the user turns this on. */}
      <PrefItem
        title="Enable subtask status changes"
        hint="Allow changing subtask statuses directly from parent cards. You confirm each change."
        control={
          <Toggle
            label="Enable subtask status changes"
            checked={settings.statusChanges}
            onChange={(statusChanges) => void saveSettings({ statusChanges })}
          />
        }
      />
    </SettingsCard>
  )
}

export function PreferencesCard({ settings }: { settings: Settings }): JSX.Element {
  return (
    <SettingsCard title="Preferences" icon="gear">
      <PrefItem
        title="Appearance"
        hint="System follows the theme of your operating system."
        control={
          <AppearanceControl
            current={settings.appearance}
            onChange={(appearance) => void saveSettings({ appearance })}
          />
        }
      />
    </SettingsCard>
  )
}
