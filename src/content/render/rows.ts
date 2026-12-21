import { Category, IssueInfo } from 'content/issues'
import { avatar, el, issueLink } from 'content/render/dom'
import { icon } from 'content/render/icons'
import { shortKey } from 'content/render/summary-text'
import { formatTitle } from 'content/render/title'
import { TitleTagSettings } from 'shared/title-tags'

/** What a compact row needs. The panel and the popovers use the same row. */
export interface RowInput {
  info: (key: string) => IssueInfo | undefined
  /** The parent key: a subtask of the same project shows its short key. */
  parentKey: string
  /** Show the status lozenge. The status dot is always there. */
  showStatus: boolean
  /** The title tags of the summary, as on the parent cards. Off or missing: the summary stays plain text. */
  titleTags?: TitleTagSettings
}

const CATEGORY_LABEL: Record<Category, string> = { done: 'Done', progress: 'In progress', todo: 'To do' }

function statusDot(info: IssueInfo | undefined): HTMLElement {
  const category = info?.category ?? null
  const status = (info?.status ?? '') || (category ? CATEGORY_LABEL[category] : 'Unknown status')
  const dot = el('span', `jiragami-dot jiragami-dot-${category ?? 'unknown'}`)

  dot.setAttribute('role', 'img')
  dot.setAttribute('aria-label', `Status: ${status}`)
  dot.title = status

  return dot
}

export function lozenge(info: IssueInfo | undefined): HTMLElement | null {
  return info?.status ? el('span', `jiragami-lozenge jiragami-lozenge-${info.category ?? 'todo'}`, info.status) : null
}

export function accessibleName(key: string, info: IssueInfo | undefined): string {
  const parts = [key, info?.summary ?? '', info?.status ? `status ${info.status}` : '']

  parts.push(info?.assignee ? `assignee ${info.assignee.name}` : 'unassigned')

  return parts.filter(Boolean).join(', ')
}

export function unassignedIcon(): HTMLElement {
  const span = el('span', 'jiragami-avatar jiragami-unassigned')

  span.append(icon('person', 14))

  return span
}

/** The link part of a compact row: status dot, key, summary, lozenge and avatar. Native navigation works on it. */
export function rowLink(key: string, input: RowInput): HTMLAnchorElement {
  const info = input.info(key)
  const link = issueLink(key, 'jiragami-row')
  const shown = el('span', 'jiragami-key', shortKey(key, input.parentKey))
  const summary = el('span', 'jiragami-summary', info?.summary ?? key)
  const status = input.showStatus ? lozenge(info) : null

  shown.title = key
  summary.title = info?.summary ?? key
  if (input.titleTags) {
    formatTitle(summary, input.titleTags)
  }
  link.setAttribute('aria-label', accessibleName(key, info))
  link.append(statusDot(info), shown, summary, ...(status ? [status] : []))
  link.append(avatar(info?.assignee ?? null, unassignedIcon()))

  return link
}

export function compactRow(key: string, depth: number, input: RowInput): HTMLLIElement {
  const item = el('li', 'jiragami-row-item')

  item.style.setProperty('--jiragami-depth', String(depth))
  item.append(rowLink(key, input))

  return item
}
