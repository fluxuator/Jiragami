import { Toggle } from '@fluxuator/plugwright/settings'
import { Footer, SettingsButton } from '@fluxuator/plugwright/ui'
import { LINKS } from 'options/links'
import { PopupState, useSite } from 'popup/use-site'
import { JSX } from 'preact'
import { previewPath } from 'shared/icon-themes'
import { useTheme } from 'shared/use-theme'

import styles from 'popup/popup.module.scss'

/** Only what the switch does not say by itself. */
function hint({ site, granted }: PopupState): string | null {
  if (!site) {
    return 'Open a Jira board to turn on Jiragami for its site.'
  }

  return granted ? null : 'Turn on Jiragami for this site. Chrome will ask you to allow access.'
}

function openSettings(): void {
  void chrome.runtime.openOptionsPage()
  window.close()
}

/** The popup of the toolbar button: the switch for the Jira site of the open tab, and the way to the settings. */
export function App(): JSX.Element | null {
  const { state, error, change } = useSite()

  useTheme(state?.settings.appearance)

  if (!state) {
    return null
  }

  const { site, enabled, settings } = state

  const note = hint(state)

  return (
    <main className={styles.content}>
      {/* The shared brand row of the popups, as in the other extensions of the family. */}
      <header className={`row ${styles.header}`}>
        <div className={styles.brand}>
          <img
            src={`/${previewPath(settings.iconTheme)}`}
            width={28}
            height={28}
            alt=""
            className={enabled ? '' : styles.off}
          />
          <h1 className={`title ${styles.title}`}>Jiragami</h1>
        </div>
        <SettingsButton label="Jiragami settings" onOpen={openSettings} />
      </header>
      {site ? (
        <div className={styles.site}>
          <div className={styles.text}>
            <div>Enable on this site</div>
            <div className={styles.host}>{site.host}</div>
          </div>
          <Toggle
            label={`Enable on this site: ${site.host}`}
            checked={enabled}
            onChange={(next) => void change(next)}
          />
        </div>
      ) : null}
      {note ? <p className={styles.hint}>{note}</p> : null}
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
      <Footer
        version={chrome.runtime.getManifest().version}
        githubHref={LINKS.project ?? ''}
        privacyText="No tracking"
      />
    </main>
  )
}
