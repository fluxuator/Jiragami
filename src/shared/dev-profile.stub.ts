import { TitleTagSettings } from 'shared/title-prefixes'

/** Production builds have no local development profile. */
export function devProfileTitleTags(): TitleTagSettings | null {
  return null
}
