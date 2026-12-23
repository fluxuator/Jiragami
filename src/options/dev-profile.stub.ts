import { TitleTagSettings } from 'shared/title-prefixes'

/** Production builds have no development profile action. */
export function initDevProfileAction(_reset: (settings: TitleTagSettings) => void): void {
  void _reset
}
