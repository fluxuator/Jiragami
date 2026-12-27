import { AppearanceControl, PrefItem, SettingsCard, Toggle } from '@fluxuator/plugwright/settings'
import { ToolbarIconSection } from 'options/toolbar-icon-section'
import { JSX } from 'preact'
import { saveSettings, Settings } from 'shared/settings'

import styles from 'options/options.module.scss'

interface PreferencesProps {
  settings: Settings
  play: () => void
}

export function PreferencesCard({ settings, play }: PreferencesProps): JSX.Element {
  return (
    <SettingsCard title="Preferences" icon="gear">
      <section className={styles.section} aria-labelledby="appearance-title">
        <PrefItem
          title={<h3 id="appearance-title">Appearance</h3>}
          hint="System follows the theme of your operating system."
          control={
            <AppearanceControl
              current={settings.appearance}
              onChange={(appearance) => void saveSettings({ appearance })}
            />
          }
        />
      </section>
      <section className={styles.section} aria-labelledby="status-title">
        <h3 id="status-title">Subtask status changes</h3>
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
      </section>
      <ToolbarIconSection settings={settings} play={play} />
    </SettingsCard>
  )
}
