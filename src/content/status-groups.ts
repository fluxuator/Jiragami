import { Category, IssueInfo } from 'content/issue-info'

/** The color family of a status badge and of its part of the progress bar. Each maps to Jira design tokens. */
export type Tone = 'neutral' | 'information' | 'success'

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

export function toneOf(info: IssueInfo | undefined): Tone {
  const native = info?.statusColor ? NATIVE_TONE[info.statusColor] : undefined

  return native ?? (info?.category ? CATEGORY_TONE[info.category] : 'neutral')
}

/** Groups tickets by their status: to do first, done last, unknown at the end. Jira order inside a group. */
export function statusGroups(keys: string[], info: (key: string) => IssueInfo | undefined): StatusGroup[] {
  const groups = new Map<string, StatusGroup>()

  for (const key of keys) {
    const data = info(key)
    const id = data ? (data.statusId ?? `name:${data.status}`) : UNKNOWN
    const group = groups.get(id) ?? {
      id,
      name: data?.status.trim() === '' || !data ? UNKNOWN : data.status,
      category: data?.category ?? null,
      tone: toneOf(data),
      keys: [],
    }

    group.keys.push(key)
    groups.set(id, group)
  }

  const rank = (group: StatusGroup): number => (group.category ? ORDER[group.category] : group.id === UNKNOWN ? 4 : 3)

  return [...groups.values()].sort((a, b) => rank(a) - rank(b))
}
