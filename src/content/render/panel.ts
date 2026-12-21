import { ParentGroup } from 'content/grouping'
import { IssueInfo } from 'content/issues'
import { attachTip, BarCounts, barTooltipContent, openBarList, subtaskList } from 'content/render/bar'
import { el, swallow } from 'content/render/dom'
import { icon } from 'content/render/icons'
import { closePopover, openAnchorId } from 'content/render/popover'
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
  /** The title tag settings: the same prefixes and colors as on the parent cards. */
  titleTags: TitleTagSettings
}

/** All direct subtasks: the grouped ones and the others. The summary and its popover count them all. */
const directKeys = (group: ParentGroup): string[] => [
  ...group.grouped.filter((child) => child.depth === 1).map((child) => child.key),
  ...group.others,
]

/** The overview groups: the board columns in board order, or the statuses when a subtask has no known column. */
function overviewGroups(input: PanelInput, keys: string[]): { groups: StatusGroup[]; currentId?: string } {
  const places = keys.map((key) => input.columnOf?.(key))

  if (places.length === 0 || places.some((place) => place === undefined)) {
    return { groups: statusGroups(keys, input.info) }
  }

  const byIndex = new Map<number, StatusGroup>()

  keys.forEach((key, position) => {
    const place = places[position] as ColumnPlace
    const group = byIndex.get(place.index) ?? {
      id: `col:${place.index}`,
      name: place.name ?? `Column ${place.index + 1}`,
      category: null,
      tone: 'neutral' as const,
      keys: [],
    }

    group.keys.push(key)
    byIndex.set(place.index, group)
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
  const counts: BarCounts = {
    total: group.total,
    here: group.grouped.filter((child) => child.depth === 1).length,
    elsewhere: group.others.length,
  }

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
  attachTip(row, () => barTooltipContent(counts, statuses))
  shieldFromCard(row)
  row.addEventListener('click', (event) => {
    swallow(event)
    if (openAnchorId() === row.dataset.jiragamiAnchor) {
      closePopover()

      return
    }
    openBarList(
      row,
      title,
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
        close: () => closePopover(),
      })
    )
  })

  return row
}

/** Starts the parts of a new summary at the widths of the old one, so a change of counts slides instead of jumping. */
export function animateBar(previous: HTMLElement, next: HTMLElement): void {
  const widths = new Map(
    [...previous.querySelectorAll<HTMLElement>('.jiragami-seg')].map((seg) => [
      seg.dataset.jiragamiStatus,
      seg.style.width,
    ])
  )
  const segments = [...next.querySelectorAll<HTMLElement>('.jiragami-seg')]
  const targets = segments.map((seg) => seg.style.width)

  if (widths.size === 0 || segments.every((seg, index) => widths.get(seg.dataset.jiragamiStatus) === targets[index])) {
    return
  }
  for (const seg of segments) {
    seg.style.width = widths.get(seg.dataset.jiragamiStatus) ?? '0%'
  }
  requestAnimationFrame(() => {
    segments.forEach((seg, index) => {
      seg.style.width = targets[index] ?? seg.style.width
    })
  })
}

/** The subtask part of a parent card: one summary row under the card's metadata. Jira's subtask cards stay as they are. */
export function makePanel(input: PanelInput): HTMLElement {
  const panel = el('div', 'jiragami-panel')

  panel.dataset.jiragamiParent = input.group.key
  panel.append(summaryRow(input))

  return panel
}
