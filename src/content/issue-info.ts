/** What Jiragami knows about one ticket, and how it is read from an answer of Jira. */
export type Category = 'todo' | 'progress' | 'done'

export interface Person {
  name: string
  avatarUrl: string | null
}

export interface IssueInfo {
  parent: string | null
  summary: string
  /** The status name as Jira shows it, in the language of the user. */
  status: string
  /** The status id. Two workflows can have statuses with the same name: the id keeps them apart. */
  statusId: string | null
  /** The native color name of the status category in Jira ("blue-gray", "yellow", "green"), or null. */
  statusColor: string | null
  /** From the Jira status category (new, indeterminate, done), never from the status name. Null when unknown. */
  category: Category | null
  issueType: { name: string; iconUrl: string | null; subtask?: boolean } | null
  assignee: Person | null
  /** The first fix version of the ticket: its name, and whether Jira has released it. Null without one. */
  release?: { name: string; released: boolean } | null
}

export interface ApiIssue {
  key: string
  fields?: {
    parent?: { key?: string }
    summary?: string
    status?: { id?: string; name?: string; statusCategory?: { key?: string; colorName?: string } }
    issuetype?: { name?: string; iconUrl?: string; subtask?: boolean }
    assignee?: { displayName?: string; avatarUrls?: Record<string, string> } | null
    fixVersions?: { name?: string; released?: boolean }[]
  }
}

export const CATEGORY: Record<string, Category> = { new: 'todo', indeterminate: 'progress', done: 'done' }

type Fields = NonNullable<ApiIssue['fields']>

function issueType(type: Fields['issuetype']): IssueInfo['issueType'] {
  return type?.name
    ? {
        name: type.name,
        iconUrl: type.iconUrl ?? null,
        ...(type.subtask === undefined ? {} : { subtask: type.subtask }),
      }
    : null
}

function assigneeOf(assignee: Fields['assignee']): IssueInfo['assignee'] {
  return assignee?.displayName
    ? { name: assignee.displayName, avatarUrl: assignee.avatarUrls?.['24x24'] ?? null }
    : null
}

function statusOf(status: Fields['status']): Pick<IssueInfo, 'status' | 'statusId' | 'statusColor' | 'category'> {
  return {
    status: status?.name ?? '',
    statusId: status?.id ?? null,
    statusColor: status?.statusCategory?.colorName ?? null,
    category: CATEGORY[status?.statusCategory?.key ?? ''] ?? null,
  }
}

function releaseOf(versions: Fields['fixVersions']): IssueInfo['release'] {
  const first = versions?.[0]

  return first?.name ? { name: first.name, released: first.released === true } : null
}

export function toInfo(key: string, fields: ApiIssue['fields']): IssueInfo {
  const { parent, summary, status, issuetype, assignee, fixVersions } = fields ?? {}

  return {
    parent: parent?.key ?? null,
    summary: summary ?? key,
    ...statusOf(status),
    issueType: issueType(issuetype),
    assignee: assigneeOf(assignee),
    release: releaseOf(fixVersions),
  }
}
