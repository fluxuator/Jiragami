import { parseTitleTagSettings, TitleTagSettings } from 'shared/title-prefixes'

/** The title prefix settings of the local development profile, or null when this build has none. */
export function devProfileTitleTags(): TitleTagSettings | null {
  const profile = typeof JIRAGAMI_DEV_PROFILE === 'undefined' ? null : JIRAGAMI_DEV_PROFILE

  if (!profile || typeof profile !== 'object' || !('titlePrefixes' in profile)) {
    return null
  }

  return parseTitleTagSettings(profile.titlePrefixes)
}
