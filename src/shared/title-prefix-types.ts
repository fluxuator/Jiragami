import { PrefixIconId } from 'shared/prefix-icon-ids'

export type { PrefixIconId } from 'shared/prefix-icon-ids'

export const TITLE_PREFIX_VERSION = 2

export const PREFIX_COLORS = [
  'neutral',
  'slate',
  'red',
  'orange',
  'amber',
  'yellow',
  'green',
  'teal',
  'cyan',
  'blue',
  'purple',
  'pink',
] as const
export type PrefixColor = (typeof PREFIX_COLORS)[number]

export const PREFIX_COLOR_LABELS: Record<PrefixColor, string> = {
  neutral: 'Neutral',
  slate: 'Slate',
  red: 'Red',
  orange: 'Orange',
  amber: 'Amber',
  yellow: 'Yellow',
  green: 'Green',
  teal: 'Teal',
  cyan: 'Cyan',
  blue: 'Blue',
  purple: 'Purple',
  pink: 'Pink',
}

export const TITLE_TAG_DISPLAYS = ['auto', 'individual', 'compact'] as const
export type TitleTagDisplay = (typeof TITLE_TAG_DISPLAYS)[number]

export const PREFIX_DETECTIONS = ['brackets', 'regex'] as const
export type PrefixDetection = (typeof PREFIX_DETECTIONS)[number]

export const UNKNOWN_PREFIX_MODES = ['neutral', 'keep'] as const
export type UnknownPrefixMode = (typeof UNKNOWN_PREFIX_MODES)[number]

export const RULE_ICON_IDS = ['none', 'server', 'monitor', 'cloud', 'database', 'flask', 'tag'] as const
export type RuleIconId = (typeof RULE_ICON_IDS)[number]

export interface PrefixRule {
  /** Stable identifier: never the prefix text. */
  id: string
  /** The prefix to match, without the brackets. Matching ignores case and surrounding spaces. */
  prefix: string
  /** Empty: the badge shows the prefix. */
  label: string
  icon: PrefixIconId
  color: PrefixColor
}

export interface TitleTagSettings {
  version: typeof TITLE_PREFIX_VERSION
  enabled: boolean
  showIcons: boolean
  display: TitleTagDisplay
  detection: PrefixDetection
  /** The custom pattern. Its first capture group is the extracted prefix. */
  regex: string
  unknown: UnknownPrefixMode
  /** Hides the extracted prefix in the visually shown summary. The exact Jira text never changes. */
  removePrefixes: boolean
  rules: PrefixRule[]
}

export const DEFAULT_PREFIX_REGEX = '^\\[([^\\[\\]]+)\\]'

export const DEFAULT_TITLE_TAGS: TitleTagSettings = {
  version: TITLE_PREFIX_VERSION,
  enabled: false,
  showIcons: true,
  display: 'auto',
  detection: 'brackets',
  regex: DEFAULT_PREFIX_REGEX,
  unknown: 'neutral',
  removePrefixes: true,
  rules: [],
}

export interface TitlePrefixMatch {
  /** Stable rule id, or a stable unknown key for this position. */
  id: string
  prefix: string
  label: string
  icon: PrefixIconId
  color: PrefixColor
}

export interface TitleTags {
  /** The exact original prefix text taken from the start of the summary, including the space after it. */
  prefix: string
  /** The summary after the prefix, or from the first kept unknown prefix. */
  rest: string
  badges: TitlePrefixMatch[]
}
