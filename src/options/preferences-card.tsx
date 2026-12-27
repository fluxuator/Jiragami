import { AppearanceControl, PrefItem, SettingsCard } from '@fluxuator/plugwright/settings'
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
      <ToolbarIconSection settings={settings} play={play} />
    </SettingsCard>
  )
}
