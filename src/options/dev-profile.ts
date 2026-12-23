import { ask, byId } from 'options/ui'
import { devProfileTitleTags } from 'shared/dev-profile'
import { TitleTagSettings } from 'shared/title-prefixes'

/** Adds the development-only reset action when this build loaded a local profile. */
export function initDevProfileAction(reset: (settings: TitleTagSettings) => void): void {
  const profile = devProfileTitleTags()

  if (!profile) {
    return
  }

  const button = document.createElement('button')

  button.type = 'button'
  button.id = 'reset-dev-profile'
  button.className = 'bare'
  button.textContent = 'Reset to dev profile'
  button.addEventListener('click', () => {
    void ask({
      title: 'Reset to dev profile?',
      message: 'This puts back the rules and formatting of the local development profile.',
      action: 'Reset',
    }).then((sure) => {
      if (sure) {
        reset(profile)
      }
    })
  })
  byId('prefix-actions').append(button)
}
