import { Category, IssueInfo } from 'content/issue-info'

/** The color family of a status badge and of its part of the progress bar. Each maps to Jira design tokens. */
export type Tone = 'neutral' | 'information' | 'success' | 'discovery' | 'teal' | 'warning'

export interface StatusGroup {
  /** The status id, so that two workflows with a status of the same name stay apart. */
  id: string
  name: string
  category: Category | null
  tone: Tone
  keys: string[]
}

// Jira Cloud boards give columns no color of their own. The first source is the native color of the status
// category, as Jira sends it. Jira draws "yellow" as its blue "in progress" lozenge.
const NATIVE_TONE: Record<string, Tone> = {
  'blue-gray': 'neutral',
  'medium-gray': 'neutral',
  yellow: 'information',
  blue: 'information',
  green: 'success',
}
const CATEGORY_TONE: Record<Category, Tone> = { todo: 'neutral', progress: 'information', done: 'success' }
const ORDER: Record<Category, number> = { todo: 0, progress: 1, done: 2 }
const UNKNOWN = 'Unknown status'

// Jira gives every status in progress the same blue. The board column sets them apart: the column after the first one is
// blue, then the colors follow in this order and start again.
const PROGRESS_TONES: Tone[] = ['information', 'discovery', 'teal', 'warning']

export type StatusColumns = ReadonlyMap<string, { index: number }>

function progressTone(statusId: string | null, statusColumns?: StatusColumns): Tone {
  const column = statusId ? statusColumns?.get(statusId) : undefined
  const count = PROGRESS_TONES.length

  return column ? PROGRESS_TONES[(((column.index - 1) % count) + count) % count]! : 'information'
}

export function toneOf(info: IssueInfo | undefined, columns?: StatusColumns): Tone {
  const native = info?.statusColor ? NATIVE_TONE[info.statusColor] : undefined
  const tone = native ?? (info?.category ? CATEGORY_TONE[info.category] : 'neutral')

  return info && tone === 'information' ? progressTone(info.statusId, columns) : tone
}

/** Groups tickets by their status: to do first, done last, unknown at the end. Jira order inside a group. */
export function statusGroups(
  keys: string[],
  info: (key: string) => IssueInfo | undefined,
  columns?: StatusColumns
): StatusGroup[] {
  const groups = new Map<string, StatusGroup>()

  for (const key of keys) {
    const data = info(key)
    const id = data ? (data.statusId ?? `name:${data.status}`) : UNKNOWN
    const group = groups.get(id) ?? {
      id,
      name: data?.status.trim() === '' || !data ? UNKNOWN : data.status,
      category: data?.category ?? null,
      tone: toneOf(data, columns),
      keys: [],
    }

    group.keys.push(key)
    groups.set(id, group)
  }

  const rank = (group: StatusGroup): number => (group.category ? ORDER[group.category] : group.id === UNKNOWN ? 4 : 3)

  return [...groups.values()].sort((a, b) => rank(a) - rank(b))
}
