import { Ask } from '@fluxuator/plugwright/ui'
import { JSX } from 'preact'
import { devProfileTitleTags } from 'shared/dev-profile'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

export interface DevProfileProps {
  ask: Ask
  reset: (settings: TitleTagSettings) => void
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
      className={styles['text-button']}
      onClick={() =>
        void ask({
          title: 'Reset to dev profile?',
          message: 'This restores the rules and formatting of the local development profile.',
          action: 'Reset',
        }).then((sure) => sure && reset(profile))
      }
    >
      Reset to dev profile
    </button>
  )
}
