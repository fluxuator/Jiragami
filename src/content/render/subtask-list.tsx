import { IssueInfo } from 'content/issue-info'
import { Avatar, IssueLink } from 'content/render/dom'
import { mount } from 'content/render/mount'
import { openPopover } from 'content/render/popover'
import { accessibleName } from 'content/render/rows'
import { TitleBadges, TitleRest, titleTagsOf } from 'content/render/title'
import { StatusGroup, toneOf } from 'content/status-groups'
import { JSX } from 'preact'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'content/render/styles.module.scss'

type Release = NonNullable<IssueInfo['release']>

export interface SubtaskListInput {
  title: string
  groups: StatusGroup[]
  currentId?: string
  completed: string
  parentKey: string
  info: (key: string) => IssueInfo | undefined
  titleTags: TitleTagSettings
  /** Moves keys to the current column. Absent: the list only informs, and no row gets a move button. */
  onMove?: (keys: string[]) => void
  /** The subtasks that have no card on the board. Those with a released version get a note and a dimmed row. */
  offBoard?: ReadonlySet<string>
  close: () => void
}

/** The release of a subtask that is off the board and whose version Jira has released, or null. */
function releasedAt(key: string, input: SubtaskListInput, info: IssueInfo | undefined): Release | null {
  return input.offBoard?.has(key) && info?.release?.released ? info.release : null
}

function OverviewStatus({ info }: { info: IssueInfo | undefined }): JSX.Element | null {
  if (!info?.status) {
    return null
  }

  const tone = info.category === 'done' ? 'success' : toneOf(info)

  return (
    <span
      className={`${styles.lozenge} ${styles[`lozenge-${info.category ?? 'todo'}`]} ${styles['overview-status']} ${styles[`tone-${tone}`]}`}
      title={info.status}
      data-jiragami-own=""
    >
      {info.status}
    </span>
  )
}

function OverviewRow({ issueKey, input }: { issueKey: string; input: SubtaskListInput }): JSX.Element {
  const info = input.info(issueKey)
  const release = releasedAt(issueKey, input, info)
  const summary = info?.summary ?? issueKey
  const tags = titleTagsOf(summary, input.titleTags)
  const done = info?.category === 'done' ? ` ${styles['seg-done']}` : ''

  return (
    <IssueLink
      issueKey={issueKey}
      className={`${styles.row} ${styles['overview-row']}${release ? ` ${styles.released}` : ''}`}
      nav
      ariaLabel={accessibleName(issueKey, info)}
      onActivate={input.close}
    >
      <span
        className={`${styles['row-indicator']} ${styles[`tone-${toneOf(info)}`]}${done}`}
        aria-hidden="true"
        data-jiragami-own=""
      />
      <span className={styles['overview-meta']} data-jiragami-overview-meta="" data-jiragami-own="">
        <span className={styles['overview-key']} data-jiragami-own="">
          {issueKey}
        </span>
        {tags ? <TitleBadges tags={tags} settings={input.titleTags} /> : null}
      </span>
      <span className={styles['overview-end']} data-jiragami-own="">
        <OverviewStatus info={info} />
        <Avatar person={info?.assignee ?? null} />
      </span>
      {release ? (
        <span className={styles['release-note']} data-jiragami-own="">
          {`Released in ${release.name}`}
        </span>
      ) : null}
      <span className={styles['overview-summary']} title={summary} data-jiragami-own="">
        {tags ? <TitleRest tags={tags} removePrefixes={input.titleTags.removePrefixes} /> : summary}
      </span>
    </IssueLink>
  )
}

function SubtaskItem({
  issueKey,
  input,
  target,
  onMove,
}: {
  issueKey: string
  input: SubtaskListInput
  target: StatusGroup | undefined
  onMove: ((keys: string[]) => void) | undefined
}): JSX.Element {
  return (
    <li className={styles['row-item']} data-jiragami-own="">
      <OverviewRow issueKey={issueKey} input={input} />
      {target && onMove ? (
        <button
          type="button"
          className={styles['list-move']}
          data-jiragami-nav=""
          data-jiragami-own=""
          onClick={(event) => {
            event.preventDefault()
            input.close()
            onMove([issueKey])
          }}
        >
          {`Move to ${target.name}`}
        </button>
      ) : null}
    </li>
  )
}

/** A flat list ordered by board column, with unknown columns last. */
export function SubtaskList({ input }: { input: SubtaskListInput }): JSX.Element {
  const seen = new Set<string>()
  const current = input.groups.find((group) => group.id === input.currentId)
  const items: JSX.Element[] = []
  /** The subtasks that a move to the current column would change. */
  const elsewhere: string[] = []

  for (const group of input.groups) {
    for (const key of group.keys) {
      if (seen.has(key)) {
        continue
      }
      seen.add(key)

      const target = input.onMove && current && group !== current ? current : undefined

      if (target) {
        elsewhere.push(key)
      }

      items.push(<SubtaskItem key={key} issueKey={key} input={input} target={target} onMove={input.onMove} />)
    }
  }

  return (
    <div className={styles.list} data-jiragami-own="">
      <div className={styles['list-head-main']} data-jiragami-own="">
        <span className={styles['list-title']} data-jiragami-own="">
          Subtasks
        </span>
        <span className={styles['list-completed']} data-jiragami-own="">
          {input.completed}
        </span>
      </div>
      {current && elsewhere.length > 1 ? (
        <button
          type="button"
          className={styles['list-move-all']}
          data-jiragami-nav=""
          data-jiragami-own=""
          onClick={(event) => {
            event.preventDefault()
            input.close()
            input.onMove?.(elsewhere)
          }}
        >
          {`Move all to ${current.name}`}
        </button>
      ) : null}
      <ul className={`${styles.rows} ${styles['overview-items']}`} data-jiragami-own="">
        {items}
      </ul>
    </div>
  )
}

export function subtaskList(input: SubtaskListInput): HTMLElement {
  return mount(<SubtaskList input={input} />)
}

export function openSubtaskList(anchor: HTMLElement, title: string, content: HTMLElement, keyboard: boolean): void {
  openPopover({ anchor, label: title, content, focusFirst: keyboard })
}
