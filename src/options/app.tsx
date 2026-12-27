import {
  KofiLine,
  SettingsColumn,
  SettingsFooter,
  SettingsHeader,
  SettingsPage,
  SupportCard,
  TrustBlock,
} from '@fluxuator/plugwright/settings'
import { useConfirm } from 'options/confirm-dialog'
import { LINKS } from 'options/links'
import { useLogoPreview } from 'options/logo-preview'
import { PreferencesCard, SubtasksCard } from 'options/preferences-card'
import { SitesCard } from 'options/sites-card'
import { diagnosticsReport, PRIVACY } from 'options/support'
import { TitleTagsCard } from 'options/title-tags-card'
import { ToolbarIconCard } from 'options/toolbar-icon-card'
import { useSettings } from 'options/use-settings'
import { JSX } from 'preact'
import { useTheme } from 'shared/use-theme'

import styles from 'options/options.module.scss'

export function App(): JSX.Element | null {
  const { state, refresh } = useSettings()
  const { ask, dialog } = useConfirm()
  const settings = state?.settings
  const { logo, play } = useLogoPreview(settings?.iconTheme ?? null, settings?.animateIcon ?? false)

  useTheme(settings?.appearance)

  if (!state || !settings) {
    return null
  }

  return (
    <SettingsPage>
      <SettingsHeader
        title="Jiragami"
        tagline="Fold the chaos."
        version={chrome.runtime.getManifest().version}
        githubHref={LINKS.project}
        logo={<img src={logo} width={48} height={48} alt="" />}
      />
      <div className="cards">
        <SettingsColumn>
          <SitesCard settings={settings} sites={state.sites} ask={ask} refresh={refresh} />
          <SubtasksCard settings={settings} />
        </SettingsColumn>
        <SettingsColumn>
          <PreferencesCard settings={settings} />
          <ToolbarIconCard settings={settings} play={play} />
        </SettingsColumn>
      </div>
      <div className={styles.wide}>
        <TitleTagsCard stored={settings.titleTags} ask={ask} />
        <SupportCard
          appName="Jiragami"
          issuesHref={LINKS.issues}
          supportHref={LINKS.support}
          diagnostics={diagnosticsReport}
          diagnosticsNote="Diagnostics include the Jira build number of open Jira tabs. They exclude site addresses, ticket details, cookies and personal data. Jiragami sends nothing automatically."
        />
      </div>
      <TrustBlock
        title="Your Jira data stays private."
        text="Jiragami reads Jira in your browser, with your own Jira session. It sends no data to other servers."
        checks={['Settings in Chrome', 'No tracking', 'No telemetry']}
      />
      {LINKS.kofi !== null && <KofiLine appName="Jiragami" href={LINKS.kofi} />}
      <SettingsFooter
        links={[
          { href: LINKS.website, text: 'Website' },
          { href: LINKS.privacy, text: 'Privacy policy' },
        ]}
      />
      {LINKS.privacy === null && (
        <button
          type="button"
          className={`${styles['text-button']} ${styles.privacy}`}
          onClick={() => void ask({ title: 'Privacy', message: PRIVACY })}
        >
          Privacy policy
        </button>
      )}
      {dialog}
    </SettingsPage>
  )
}
