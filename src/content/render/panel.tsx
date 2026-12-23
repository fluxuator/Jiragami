import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issues'
import { shieldProps, swallow } from 'content/render/dom'
import { Icon } from 'content/render/icons'
import { mount } from 'content/render/mount'
import { ColumnPlace, directKeys, gatherKeys, overviewGroups } from 'content/render/overview'
import { closePopover, openAnchorId, updatePopover } from 'content/render/popover'
import { openSubtaskList, subtaskList, SubtaskListInput } from 'content/render/subtask-list'
import { counterText } from 'content/render/summary-text'
import { statusGroups } from 'content/status-groups'
import { JSX } from 'preact'
import { TitleTagSettings } from 'shared/title-prefixes'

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
  /** Moves the subtasks of the parent's column right under the parent (Jira rank). Changes the order only. */
  onGather?: (keys: string[]) => void
  /** True when the card of a subtask already stands in the block under its parent. The gather button needs a loose one. */
  stacked?: (key: string) => boolean
  /** The title tag settings: the same prefixes and colors as on the parent cards. */
  titleTags: TitleTagSettings
}

/** The popover content of a summary: every direct subtask, completed ones included. */
function overviewInput(input: PanelInput, row: HTMLElement): SubtaskListInput {
  const { group } = input
  const keys = directKeys(group)
  const statuses = statusGroups(keys, input.info)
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
    offBoard: new Set(group.offBoardKeys),
    close: () => closePopover(),
  }
}

const anchorOf = (group: ParentGroup): string => `${group.key}|bar`

function Segment({ id, width, tone, done }: { id: string; width: string; tone: string; done: boolean }): JSX.Element {
  return (
    <span
      className={`jiragami-seg jiragami-tone-${tone}${done ? ' jiragami-seg-done' : ''}`}
      data-jiragami-own=""
      data-jiragami-status={id}
      style={{ width }}
    />
  )
}

/**
 * The summary of a parent card: "Subtasks", the done/total counter, the segmented bar and one chevron. The whole row is
 * the button. A click opens the popover with every subtask; a second click on the row closes it.
 */
function Summary({ input }: { input: PanelInput }): JSX.Element {
  const { group } = input
  const statuses = statusGroups(directKeys(group), input.info)
  const anchor = anchorOf(group)

  return (
    <button
      type="button"
      className="jiragami-bar"
      aria-haspopup="dialog"
      aria-expanded="false"
      aria-label={`Subtasks: ${counterText(group)}. Show all subtasks.`}
      data-jiragami-anchor={anchor}
      {...shieldProps}
      onClick={(event) => {
        swallow(event)

        const row = event.currentTarget as HTMLElement

        if (openAnchorId() === anchor) {
          closePopover()

          return
        }
        openSubtaskList(row, 'All subtasks', subtaskList(overviewInput(input, row)), event.detail === 0)
      }}
    >
      <span className="jiragami-label" data-jiragami-own="">
        Subtasks
      </span>
      <span className="jiragami-counter" data-jiragami-own="">
        {counterText(group)}
      </span>
      <span className="jiragami-track" data-jiragami-own="">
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
      <Icon name="chevron" size={12} className="jiragami-bar-chevron" />
    </button>
  )
}

/** The button that moves the subtasks under the parent. It sits after the summary, and shows while a subtask is loose. */
function GatherButton({ keys, onGather }: { keys: string[]; onGather: (keys: string[]) => void }): JSX.Element {
  return (
    <button
      type="button"
      className="jiragami-gather"
      data-jiragami-own=""
      title={`Move ${keys.length} subtask${keys.length === 1 ? '' : 's'} right under the parent. Their order stays.`}
      aria-label={`Gather ${keys.length} subtasks under the parent`}
      {...shieldProps}
      onClick={(event) => {
        swallow(event)
        onGather(keys)
      }}
    >
      Gather subtasks
    </button>
  )
}

/** The subtask part of a parent card: one summary row under the card's metadata. Jira's subtask cards stay as they are. */
function Panel({ input }: { input: PanelInput }): JSX.Element {
  const keys = gatherKeys(input.group, input.columnOf, input.parentColumn)
  const gather = input.onGather && keys.some((key) => !input.stacked?.(key)) ? input.onGather : null

  return (
    <div className="jiragami-panel" data-jiragami-own="" data-jiragami-parent={input.group.key}>
      <div className="jiragami-panel-line" data-jiragami-own="">
        <Summary input={input} />
        {gather ? <GatherButton keys={keys} onGather={gather} /> : null}
      </div>
    </div>
  )
}

export function makePanel(input: PanelInput): HTMLElement {
  const panel = mount(<Panel input={input} />)
  const row = panel.querySelector<HTMLElement>('.jiragami-bar')
  const anchor = row?.dataset.jiragamiAnchor

  // A popover that is open on this summary follows the new subtasks.
  if (row && anchor && openAnchorId() === anchor) {
    updatePopover(anchor, subtaskList(overviewInput(input, row)))
  }

  return panel
}
