import { Toggle } from '@fluxuator/plugwright/settings'
import { Footer, PopupHeader, useTheme } from '@fluxuator/plugwright/ui'
import { LINKS } from 'options/links'
import { PopupState, useSite } from 'popup/use-site'
import { JSX } from 'preact'
import { previewPath } from 'shared/icon-themes'

import styles from 'popup/popup.module.scss'

/** Only what the switch does not say by itself. */
function hint({ granted }: PopupState): string | null {
  return granted ? null : 'Turn on Jiragami for this site. Chrome will ask you to allow access.'
}

function openSettings(): void {
  void chrome.runtime.openOptionsPage()
  window.close()
}

function NotJira(): JSX.Element {
  return (
    <div className={styles.empty}>
      <h2 className={styles['empty-title']}>Jira site not detected</h2>
      <p className={styles.hint}>
        Open a Jira board on *.atlassian.net or add your Jira domain in{' '}
        <a
          href="/options.html"
          onClick={(event) => {
            event.preventDefault()
            openSettings()
          }}
        >
          settings
        </a>
        .
      </p>
    </div>
  )
}

/** The popup of the toolbar button: the switch for the Jira site of the open tab, and the way to the settings. */
export function App(): JSX.Element | null {
  const { state, error, change } = useSite()

  useTheme(state?.settings.appearance)

  if (!state) {
    return null
  }

  const { site, enabled, settings } = state

  const note = site ? hint(state) : null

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
      ) : (
        <NotJira />
      )}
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
