import { Category, IssueInfo } from 'content/issues'
import { Avatar, IssueLink } from 'content/render/dom'
import { mount } from 'content/render/mount'
import { shortKey } from 'content/render/summary-text'
import { TitleBadges, TitleRest, titleTagsOf } from 'content/render/title'
import { JSX } from 'preact'
import { TitleTagSettings } from 'shared/title-prefixes'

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

function statusText(info: IssueInfo | undefined): string {
  const category = info?.category ?? null

  return (info?.status ?? '') || (category ? CATEGORY_LABEL[category] : 'Unknown status')
}

function StatusDot({ info }: { info: IssueInfo | undefined }): JSX.Element {
  const category = info?.category ?? null
  const status = statusText(info)

  return (
    <span
      className={`jiragami-dot jiragami-dot-${category ?? 'unknown'}`}
      role="img"
      aria-label={`Status: ${status}`}
      title={status}
      data-jiragami-own=""
    />
  )
}

function Lozenge({ info }: { info: IssueInfo | undefined }): JSX.Element | null {
  return info?.status ? (
    <span className={`jiragami-lozenge jiragami-lozenge-${info.category ?? 'todo'}`} data-jiragami-own="">
      {info.status}
    </span>
  ) : null
}

export function accessibleName(key: string, info: IssueInfo | undefined): string {
  const parts = [key, info?.summary ?? '', info?.status ? `status ${info.status}` : '']

  parts.push(info?.assignee ? `assignee ${info.assignee.name}` : 'unassigned')

  return parts.filter(Boolean).join(', ')
}

/** The link part of a compact row: status dot, key, summary, lozenge and avatar. Native navigation works on it. */
export function RowLink({
  issueKey,
  input,
  nav = false,
}: {
  issueKey: string
  input: RowInput
  nav?: boolean
}): JSX.Element {
  const info = input.info(issueKey)
  const summary = info?.summary ?? issueKey
  const settings = input.titleTags
  const tags = settings ? titleTagsOf(summary, settings) : null

  return (
    <IssueLink issueKey={issueKey} className="jiragami-row" nav={nav} ariaLabel={accessibleName(issueKey, info)}>
      <StatusDot info={info} />
      <span className="jiragami-key" title={issueKey}>
        {shortKey(issueKey, input.parentKey)}
      </span>
      <span className="jiragami-summary" title={summary}>
        {tags && settings ? (
          <>
            <TitleBadges tags={tags} settings={settings} />
            <TitleRest tags={tags} removePrefixes={settings.removePrefixes} />
          </>
        ) : (
          summary
        )}
      </span>
      {input.showStatus ? <Lozenge info={info} /> : null}
      <Avatar person={info?.assignee ?? null} />
    </IssueLink>
  )
}

export function rowLink(key: string, input: RowInput): HTMLAnchorElement {
  return mount<HTMLAnchorElement>(<RowLink issueKey={key} input={input} />)
}

export function CompactRow({
  issueKey,
  depth,
  input,
  nav = false,
}: {
  issueKey: string
  depth: number
  input: RowInput
  nav?: boolean
}): JSX.Element {
  return (
    <li className="jiragami-row-item" data-jiragami-own="" style={{ '--jiragami-depth': String(depth) }}>
      <RowLink issueKey={issueKey} input={input} nav={nav} />
    </li>
  )
}
