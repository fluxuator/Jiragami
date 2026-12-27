import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issue-info'
import { shieldProps, swallow } from 'content/render/dom'
import { Icon } from 'content/render/icons'
import { mount } from 'content/render/mount'
import { ColumnPlace, directKeys, gatherKeys, overviewGroups } from 'content/render/overview'
import { closePopover, openAnchorId, updatePopover } from 'content/render/popover'
import { GatherButton, VisibilityButton } from 'content/render/row-buttons'
import { openSubtaskList, subtaskList, SubtaskListInput } from 'content/render/subtask-list'
import { countText } from 'content/render/summary-text'
import { StatusGroup, statusGroups } from 'content/status-groups'
import { JSX } from 'preact'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'content/render/styles.module.scss'

export { animateBar } from 'content/render/progress'

export interface PanelInput {
  group: ParentGroup
  info: (key: string) => IssueInfo | undefined
  /** The board column of a subtask, when the page shows it. */
  columnOf?: (key: string) => ColumnPlace | undefined
  /** The column index of the parent card, for the "Current column" badge. */
  parentColumn?: number | null
  /**
   * Moves keys to the column of the parent. The popover calls it after it closes. Absent: the popovers only inform,
   * with no "Move" actions.
   */
  onMove?: (anchor: HTMLElement, keys: string[]) => void
  statusColumns?: SubtaskListInput['statusColumns']
  transitions?: SubtaskListInput['transitions']
  /** Moves the subtasks of the parent's column right under the parent (Jira rank). Changes the order only. */
  onGather?: (keys: string[]) => void
  /** True while Jira ranks the subtasks: the button says so and is disabled. */
  gathering?: boolean
  /** Why the last gather did not move every subtask. */
  gatherError?: string
  /** True while the cards under the parent are out of sight. */
  hidden?: boolean
  onToggleHidden?: () => void
  /** True when the card of a subtask already stands in the block under its parent. The gather button needs a loose one. */
  stacked?: (key: string) => boolean
  /** The title tag settings: the same prefixes and colors as on the parent cards. */
  titleTags: TitleTagSettings
}

/** The popover content of a summary: every direct subtask, completed ones included. */
function overviewInput(input: PanelInput, row: HTMLElement): SubtaskListInput {
  const { group } = input
  const keys = directKeys(group)
  const statuses = statusGroups(keys, input.info, input.statusColumns)
  const overview = overviewGroups(keys, input.columnOf, input.parentColumn)
  const done = statuses
    .filter((status) => status.category === 'done')
    .reduce((sum, { keys: ids }) => sum + ids.length, 0)
  const move = input.onMove

  return {
    title: 'All subtasks',
    groups: overview.groups,
    currentId: overview.currentId,
    completed: `${done} of ${group.total} completed`,
    parentKey: group.key,
    info: input.info,
    titleTags: input.titleTags,
    onMove: move ? (moved) => move(row, moved) : undefined,
    statusColumns: input.statusColumns,
    transitions: input.transitions,
    offBoard: new Set(group.offBoardKeys),
    close: () => closePopover(),
  }
}

const anchorOf = (group: ParentGroup): string => `${group.key}|bar`

function Segment({ id, width, tone, done }: { id: string; width: string; tone: string; done: boolean }): JSX.Element {
  return (
    <span
      className={`${styles.seg} ${styles[`tone-${tone}`]}${done ? ` ${styles['seg-done']}` : ''}`}
      data-jiragami-own=""
      data-jiragami-status={id}
      style={{ width }}
    />
  )
}

/** Opens the popover with every subtask from the control that was clicked, or closes it. */
function toggleList(input: PanelInput, event: MouseEvent): void {
  swallow(event)

  const trigger = event.currentTarget as HTMLElement

  if (openAnchorId() === anchorOf(input.group)) {
    closePopover()

    return
  }
  openSubtaskList(trigger, 'All subtasks', subtaskList(overviewInput(input, trigger)), event.detail === 0)
}

/** The visible sign that the summary opens a list. It opens the same popover as the summary row. */
function ListButton({ input }: { input: PanelInput }): JSX.Element {
  return (
    <button
      type="button"
      className={styles['list-button']}
      aria-haspopup="dialog"
      aria-expanded="false"
      aria-label="View subtasks"
      title="View subtasks"
      data-jiragami-own=""
      data-jiragami-anchor={anchorOf(input.group)}
      {...shieldProps}
      onClick={(event) => toggleList(input, event)}
    >
      <Icon name="list" size={14} />
    </button>
  )
}

/** The attribute that keeps the tooltip away after Escape, until the focus or the pointer leaves the row. */
const DISMISSED = 'data-jiragami-dismissed'

const restore = (event: Event): void => (event.currentTarget as HTMLElement).removeAttribute(DISMISSED)

function dismiss(event: KeyboardEvent): void {
  event.stopPropagation()
  if (event.key === 'Escape') {
    ;(event.currentTarget as HTMLElement).setAttribute(DISMISSED, '')
  }
}

const toneClass = ({ tone, category }: StatusGroup): string =>
  `${styles[`tone-${tone}`]}${category === 'done' ? ` ${styles['seg-done']}` : ''}`

const tipOf = (group: ParentGroup): string => `jiragami-breakdown-${group.key}`

/** The number of subtasks in each status, with the colors of the bar. It shows on hover and on focus of the row. */
function Breakdown({ input }: { input: PanelInput }): JSX.Element {
  const statuses = statusGroups(directKeys(input.group), input.info, input.statusColumns)

  return (
    <span role="tooltip" id={tipOf(input.group)} className={styles.breakdown} data-jiragami-own="">
      {statuses.map((status) => (
        <span key={status.id} className={styles['breakdown-line']}>
          <span className={`${styles.dot} ${toneClass(status)}`} aria-hidden="true" />
          {status.name}: {status.keys.length}
        </span>
      ))}
    </span>
  )
}

/**
 * The summary of a parent card: the number of subtasks, and the segmented bar. The whole row is
 * the button. A click opens the popover with every subtask; a second click on the row closes it.
 */
function Summary({ input }: { input: PanelInput }): JSX.Element {
  const { group } = input
  const statuses = statusGroups(directKeys(group), input.info, input.statusColumns)
  const anchor = anchorOf(group)

  return (
    <button
      type="button"
      className={styles.bar}
      aria-describedby={tipOf(group)}
      aria-haspopup="dialog"
      aria-expanded="false"
      aria-label={`${countText(group)}${group.counts ? `, ${group.counts.done} done` : ''}. View subtasks.`}
      data-jiragami-anchor={anchor}
      {...shieldProps}
      onKeyDown={dismiss}
      onPointerLeave={restore}
      onBlur={restore}
      onClick={(event) => toggleList(input, event)}
    >
      <span className={styles.label} data-jiragami-own="">
        {countText(group)}
      </span>
      <span className={styles.track} data-jiragami-own="">
        {statuses.map((status) => (
          <Segment
            key={status.id}
            id={status.id}
            width={`${(status.keys.length / group.total) * 100}%`}
            tone={status.tone}
            done={status.category === 'done'}
          />
        ))}
      </span>
    </button>
  )
}

/** The subtask part of a parent card: one summary row under the card's metadata. Jira's subtask cards stay as they are. */
function Panel({ input }: { input: PanelInput }): JSX.Element {
  const keys = gatherKeys(input.group, input.columnOf, input.parentColumn)
  const loose = keys.some((key) => !input.stacked?.(key))
  const gather = loose ? input.onGather : undefined
  const toggle = !loose && keys.length > 0 ? input.onToggleHidden : undefined

  return (
    <div className={styles.panel} data-jiragami-own="" data-jiragami-parent={input.group.key}>
      <div className={styles['panel-line']} data-jiragami-own="">
        <Summary input={input} />
        <ListButton input={input} />
        {gather ? <GatherButton keys={keys} busy={input.gathering === true} onGather={gather} /> : null}
        {toggle ? <VisibilityButton hidden={input.hidden === true} onToggle={toggle} /> : null}
        {/* After the buttons: the styles show it from the row before it. */}
        <Breakdown input={input} />
      </div>
      {gather && input.gatherError ? (
        <p role="alert" className={styles['gather-error']}>
          {input.gatherError}
        </p>
      ) : null}
    </div>
  )
}

export function makePanel(input: PanelInput): HTMLElement {
  const panel = mount(<Panel input={input} />)
  const row = panel.querySelector<HTMLElement>(`.${styles.bar}`)
  const anchor = row?.dataset.jiragamiAnchor

  // A popover that is open on this summary follows the new subtasks.
  if (row && anchor && openAnchorId() === anchor) {
    updatePopover(anchor, subtaskList(overviewInput(input, row)))
  }

  return panel
}
