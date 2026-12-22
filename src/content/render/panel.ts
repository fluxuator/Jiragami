import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issues'
import { openBarList, subtaskList } from 'content/render/bar'
import { el, swallow } from 'content/render/dom'
import { icon } from 'content/render/icons'
import { closePopover, openAnchorId, updatePopover } from 'content/render/popover'
import { counterText } from 'content/render/summary-text'
import { StatusGroup, statusGroups } from 'content/status-groups'
import { TitleTagSettings } from 'shared/title-tags'

/** Where a subtask sits on the board: the column index (the order of the columns) and the column name, if known. */
export interface ColumnPlace {
  index: number
  name: string | null
}

export interface PanelInput {
  group: ParentGroup
  info: (key: string) => IssueInfo | undefined
  /** Show the "Move here" actions of the popover. Off: the popover only informs. */
  statusChanges: boolean
  /** The board column of a subtask, when the page shows it. */
  columnOf?: (key: string) => ColumnPlace | undefined
  /** The column index of the parent card, for the "Current column" badge. */
  parentColumn?: number | null
  /** Moves keys to the column of the parent. The popover calls it after it closes. */
  onMove?: (anchor: HTMLElement, keys: string[]) => void
  /** Moves the subtasks of the parent's column right under the parent (Jira rank). Changes the order only. */
  onGather?: (keys: string[]) => void
  /** True when the card of a subtask already stands in the block under its parent. The gather button needs a loose one. */
  stacked?: (key: string) => boolean
  /** The title tag settings: the same prefixes and colors as on the parent cards. */
  titleTags: TitleTagSettings
}

/** All direct subtasks: the grouped ones and the others. The summary and its popover count them all. */
const directKeys = (group: ParentGroup): string[] => [
  ...new Set([...group.grouped.filter((child) => child.depth === 1).map((child) => child.key), ...group.others]),
]

/** The overview groups: the board columns in board order, or the statuses when a subtask has no known column. */
function overviewGroups(input: PanelInput, keys: string[]): { groups: StatusGroup[]; currentId?: string } {
  const places = keys.map((key) => input.columnOf?.(key))

  const byIndex = new Map<number, StatusGroup>()

  keys.forEach((key, position) => {
    const place = places[position]
    const index = place?.index ?? Number.MAX_SAFE_INTEGER
    const group = byIndex.get(index) ?? {
      id: `col:${index}`,
      name: place?.name ?? (place ? `Column ${index + 1}` : 'Other'),
      category: null,
      tone: 'neutral' as const,
      keys: [],
    }

    group.keys.push(key)
    byIndex.set(index, group)
  })

  const groups = [...byIndex.entries()].sort(([a], [b]) => a - b).map(([, group]) => group)
  const current =
    input.parentColumn === null || input.parentColumn === undefined ? undefined : `col:${input.parentColumn}`

  return { groups, currentId: current }
}

/** Keeps Jira's own handlers away from the summary: no card drag, no card click, no card keyboard action. */
function shieldFromCard(element: HTMLElement): void {
  for (const type of ['pointerdown', 'mousedown', 'keydown', 'keyup']) {
    element.addEventListener(type, (event) => event.stopPropagation())
  }
}

/**
 * The summary of a parent card: "Subtasks", the done/total counter, the segmented bar and one chevron. The whole row is
 * the button. A click opens the popover with every subtask; a second click on the row closes it.
 */
function summaryRow(input: PanelInput): HTMLButtonElement {
  const { group } = input
  const row = el('button', 'jiragami-bar')
  const track = el('span', 'jiragami-track')
  const keys = directKeys(group)
  const statuses = statusGroups(keys, input.info)
  const overview = overviewGroups(input, keys)
  const title = 'All subtasks'
  const done = statuses
    .filter((status) => status.category === 'done')
    .reduce((sum, { keys: ids }) => sum + ids.length, 0)

  row.type = 'button'
  row.setAttribute('aria-haspopup', 'dialog')
  row.setAttribute('aria-expanded', 'false')
  row.setAttribute('aria-label', `Subtasks: ${counterText(group)}. Show all subtasks.`)
  row.dataset.jiragamiAnchor = `${group.key}|bar`
  for (const status of statuses) {
    const doneClass = status.category === 'done' ? ' jiragami-seg-done' : ''
    const segment = el('span', `jiragami-seg jiragami-tone-${status.tone}${doneClass}`)

    segment.dataset.jiragamiStatus = status.id
    segment.style.width = `${(status.keys.length / group.total) * 100}%`
    track.append(segment)
  }
  row.append(
    el('span', 'jiragami-label', 'Subtasks'),
    el('span', 'jiragami-counter', counterText(group)),
    track,
    icon('chevron', 12, 'jiragami-bar-chevron')
  )
  shieldFromCard(row)

  const content = (): HTMLElement =>
    subtaskList({
      title,
      groups: overview.groups,
      currentId: overview.currentId,
      completed: `${done} of ${group.total} completed`,
      parentKey: group.key,
      info: input.info,
      titleTags: input.titleTags,
      statusChanges: input.statusChanges,
      onMove: (moved) => input.onMove?.(row, moved),
      offBoard: new Set(group.offBoardKeys),
      close: () => closePopover(),
    })

  if (openAnchorId() === row.dataset.jiragamiAnchor) {
    updatePopover(row.dataset.jiragamiAnchor, content())
  }
  row.addEventListener('click', (event) => {
    swallow(event)
    if (openAnchorId() === row.dataset.jiragamiAnchor) {
      closePopover()

      return
    }
    openBarList(row, title, content(), event.detail === 0)
  })

  return row
}

export { animateBar } from 'content/render/progress'

/** The subtask part of a parent card: one summary row under the card's metadata. Jira's subtask cards stay as they are. */
/** The subtasks of the parent's column that are grouped under it: the ones "Gather subtasks" can move. */
function gatherKeysOf(input: PanelInput): string[] {
  const keys = directKeys(input.group)
  const overview = overviewGroups(input, keys)
  const column = overview.groups.find((item) => item.id === overview.currentId)
  const grouped = new Set(input.group.grouped.filter((child) => child.depth === 1).map((child) => child.key))

  return column?.keys.filter((key) => grouped.has(key)) ?? []
}

/** The button that moves the subtasks under the parent. It sits after the summary, and shows while a subtask is loose. */
function gatherButton(keys: string[], onGather: (keys: string[]) => void): HTMLButtonElement {
  const button = el('button', 'jiragami-gather', 'Gather subtasks')

  button.type = 'button'
  button.title = `Move ${keys.length} subtask${keys.length === 1 ? '' : 's'} right under the parent. Their order stays.`
  button.setAttribute('aria-label', `Gather ${keys.length} subtasks under the parent`)
  shieldFromCard(button)
  button.addEventListener('click', (event) => {
    swallow(event)
    onGather(keys)
  })

  return button
}

export function makePanel(input: PanelInput): HTMLElement {
  const panel = el('div', 'jiragami-panel')
  const line = el('div', 'jiragami-panel-line')
  const keys = gatherKeysOf(input)

  panel.dataset.jiragamiParent = input.group.key
  line.append(summaryRow(input))
  if (input.onGather && keys.some((key) => !input.stacked?.(key))) {
    line.append(gatherButton(keys, input.onGather))
  }
  panel.append(line)

  return panel
}
