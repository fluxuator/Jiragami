import { Toggle } from '@fluxuator/plugwright/settings'
import { Footer, PopupHeader, useTheme } from '@fluxuator/plugwright/ui'
import { LINKS } from 'options/links'
import { PopupState, useSite } from 'popup/use-site'
import { JSX } from 'preact'
import { previewPath } from 'shared/icon-themes'

import styles from 'popup/popup.module.scss'

const NOT_JIRA = [
  'This page is not a Jira site.',
  'Open your board on *.atlassian.net.',
  'Jira on your own domain? Add it in Settings.',
]

/** Only what the switch does not say by itself. */
function hint({ granted }: PopupState): string | null {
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

  const notes = site ? [hint(state)].filter((note) => note !== null) : NOT_JIRA

  return (
    <main className={styles.content}>
      <header className={styles.header}>
        <PopupHeader
          title="Jiragami"
          logo={
            <img
              src={`/${previewPath(settings.iconTheme)}`}
              width={28}
              height={28}
              alt=""
              className={enabled ? '' : styles.off}
            />
          }
          onOpenSettings={openSettings}
        />
      </header>
      {site ? (
        <div className={styles.site}>
          <div className={styles.text}>
            <div className={styles.label}>Enable on this site</div>
            <div className={styles.host}>{site.host}</div>
          </div>
          <Toggle
            label={`Enable on this site: ${site.host}`}
            checked={enabled}
            onChange={(next) => void change(next)}
          />
        </div>
      ) : null}
      {notes.map((note) => (
        <p key={note} className={styles.hint}>
          {note}
        </p>
      ))}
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
