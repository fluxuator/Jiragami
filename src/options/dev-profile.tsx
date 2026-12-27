import { Ask, Icon } from '@fluxuator/plugwright/ui'
import { JSX } from 'preact'
import { devProfileTitleTags } from 'shared/dev-profile'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

export interface DevProfileProps {
  ask: Ask
  reset: (settings: TitleTagSettings) => void
}

/** The help text of the development-only reset, shown only when this build loaded a local profile. */
export function DevProfileHelp(): JSX.Element | null {
  if (!devProfileTitleTags()) {
    return null
  }

  return (
    <p>
      <strong>Dev profile</strong> loads the rules and format of your local development profile. It exists only in
      development builds.
    </p>
  )
}

/** The development-only reset action, when this build loaded a local profile. */
export function DevProfileAction({ ask, reset }: DevProfileProps): JSX.Element | null {
  const profile = devProfileTitleTags()

  if (!profile) {
    return null
  }

  return (
    <button
      type="button"
      className={`button ${styles['rules-button']}`}
      onClick={() =>
        void ask({
          title: 'Reset to dev profile?',
          message: 'This restores the rules and formatting of the local development profile.',
          action: 'Reset',
        }).then((sure) => sure && reset(profile))
      }
    >
      <Icon name="code" className="button-icon" />
      Dev profile
    </button>
  )
}
