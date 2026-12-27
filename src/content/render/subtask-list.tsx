import { IssueInfo } from 'content/issue-info'
import { Avatar, IssueLink } from 'content/render/dom'
import { Icon } from 'content/render/icons'
import { mount } from 'content/render/mount'
import { openPopover } from 'content/render/popover'
import { accessibleName } from 'content/render/rows'
import { TitleBadges, TitleRest, titleTagsOf } from 'content/render/title'
import { TransitionMenu } from 'content/render/transition-menu'
import { StatusActions } from 'content/status-actions'
import { StatusColumns, StatusGroup, toneOf } from 'content/status-groups'
import { Transition } from 'content/transitions'
import { JSX } from 'preact'
import { useRef, useState } from 'preact/hooks'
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
  /** Moves keys to the current column. */
  onMove?: (keys: string[]) => void
  statusColumns?: StatusColumns
  transitions?: StatusActions['transitions']
  /** The subtasks that have no card on the board. Those with a released version get a note and a dimmed row. */
  offBoard?: ReadonlySet<string>
  close: () => void
}

/** The release of a subtask that is off the board and whose version Jira has released, or null. */
function releasedAt(key: string, input: SubtaskListInput, info: IssueInfo | undefined): Release | null {
  return input.offBoard?.has(key) && info?.release?.released ? info.release : null
}

function SubtaskItem({ issueKey, input }: { issueKey: string; input: SubtaskListInput }): JSX.Element {
  const [destination, setDestination] = useState<Transition['to']>(null)
  const original = input.info(issueKey)
  const info =
    original && destination
      ? {
          ...original,
          status: destination.name,
          statusId: destination.id,
          category: destination.category,
          statusColor: destination.color,
        }
      : original
  const tone = info?.category === 'done' ? 'success' : toneOf(info, input.statusColumns)
  const badge = `${styles.lozenge} ${styles['overview-status']} ${styles[`tone-${tone}`]}`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  function close() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const release = releasedAt(issueKey, input, info)
  const summary = info?.summary ?? issueKey
  const tags = titleTagsOf(summary, input.titleTags)
  const done = info?.category === 'done' ? ` ${styles['seg-done']}` : ''

  return (
    <li
      className={styles['row-item']}
      data-jiragami-own=""
      onFocusOut={(event) => {
        if (!saving && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
        }
      }}
    >
      <div className={styles['overview-grid']} data-jiragami-own="">
        <IssueLink
          issueKey={issueKey}
          className={`${styles.row} ${styles['overview-row']}${release ? ` ${styles.released}` : ''}`}
          nav
          ariaLabel={accessibleName(issueKey, info)}
          onActivate={input.close}
        >
          <span
            className={`${styles['row-indicator']} ${styles[`tone-${tone}`]}${done}`}
            aria-hidden="true"
            data-jiragami-own=""
          />
          <span className={styles['overview-meta']} data-jiragami-overview-meta="" data-jiragami-own="">
            <span className={styles['overview-key']} data-jiragami-own="">
              {issueKey}
            </span>
            {tags ? <TitleBadges tags={tags} settings={input.titleTags} /> : null}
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

        <span className={styles['overview-end']} data-jiragami-own="">
          {info?.status &&
            (input.transitions ? (
              <button
                type="button"
                ref={triggerRef}
                className={badge}
                title={info.status}
                aria-label={`Change status for ${issueKey}, current status ${info.status}`}
                aria-expanded={open}
                data-jiragami-nav=""
                data-jiragami-own=""
                onKeyDown={(event) => {
                  if (open && event.key === 'Escape') {
                    event.stopPropagation()
                    event.preventDefault()
                    if (!saving) {
                      close()
                    }
                  }
                }}
                aria-disabled={saving}
                onClick={() => {
                  if (!saving) {
                    setOpen(!open)
                  }
                }}
              >
                <span>{info.status}</span>
                <Icon name="chevron" size={12} />
              </button>
            ) : (
              <span className={badge} title={info.status} data-jiragami-own="">
                {info.status}
              </span>
            ))}
          <Avatar person={info?.assignee ?? null} />
        </span>
      </div>
      {open && input.transitions ? (
        <TransitionMenu
          issueKey={issueKey}
          actions={input.transitions}
          saving={saving}
          setSaving={setSaving}
          close={close}
          onFailure={() => triggerRef.current?.focus()}
          onSuccess={setDestination}
        />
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

      if (input.onMove && current && group !== current) {
        elsewhere.push(key)
      }

      items.push(<SubtaskItem key={key} issueKey={key} input={input} />)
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
