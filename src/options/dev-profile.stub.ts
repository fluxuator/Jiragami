import { DevProfileProps } from 'options/dev-profile'

/** Production builds have no development profile action. */
export function DevProfileAction(_props: DevProfileProps): null {
  void _props

  return null
}

/** Production builds have no development profile help. */
export function DevProfileHelp(): null {
  return null
}
