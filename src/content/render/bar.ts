import { IssueInfo } from 'content/issues'
import { el } from 'content/render/dom'
import { openPopover } from 'content/render/popover'
import { rowLink } from 'content/render/rows'
import { StatusGroup } from 'content/status-groups'
import { TitleTagSettings } from 'shared/title-tags'

/** The counts a tooltip shows. "here" and "elsewhere" are counted by place, the groups by status. They add up. */
export interface BarCounts {
  total: number
  here: number
  elsewhere: number
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`
const MARGIN = 8
const GAP = 6

let tip: HTMLElement | null = null

function tipElement(): HTMLElement {
  if (!tip) {
    tip = el('div', 'jiragami-tip')
    tip.setAttribute('role', 'tooltip')
    tip.hidden = true
    document.body.append(tip)
  }

  return tip
}

/** The tooltip of the bar: the total, one line per status with its color, then the split by place. */
export function barTooltipContent(counts: BarCounts, groups: StatusGroup[]): HTMLElement {
  const root = el('div', 'jiragami-tip-body')
  const list = el('ul', 'jiragami-tip-list')

  root.append(el('div', 'jiragami-tip-title', plural(counts.total, 'subtask')))
  for (const group of groups) {
    const line = el('li', 'jiragami-tip-line')
    const dot = el(
      'span',
      `jiragami-tip-dot jiragami-tone-${group.tone}${group.category === 'done' ? ' jiragami-seg-done' : ''}`
    )

    line.append(dot, el('span', '', `${group.keys.length} ${group.name}`))
    list.append(line)
  }
  root.append(list)
  root.append(el('div', 'jiragami-tip-split', `${counts.here} in this column`))
  root.append(el('div', 'jiragami-tip-split', `${counts.elsewhere} in other columns`))

  return root
}

/** Places the tooltip above the anchor, below it when there is no room, and inside the viewport on both sides. */
export function placeTip(anchor: HTMLElement, element: HTMLElement): void {
  const rect = anchor.getBoundingClientRect()
  const width = element.offsetWidth
  const height = element.offsetHeight
  const above = rect.top - GAP - height
  const top = above >= MARGIN ? above : rect.bottom + GAP
  const left = Math.min(Math.max(MARGIN, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - MARGIN)

  element.style.top = `${Math.max(MARGIN, Math.min(top, window.innerHeight - height - MARGIN))}px`
  element.style.left = `${Math.max(MARGIN, left)}px`
}

export function hideTip(): void {
  if (tip) {
    tip.hidden = true
  }
}

/** Shows the tooltip on hover and on keyboard focus. Not while a popover of the bar is open. */
export function attachTip(anchor: HTMLElement, content: () => HTMLElement): void {
  const show = (): void => {
    if (document.querySelector('.jiragami-popover')) {
      return
    }

    const element = tipElement()

    element.replaceChildren(content())
    element.hidden = false
    placeTip(anchor, element)
  }

  anchor.addEventListener('pointerenter', show)
  anchor.addEventListener('pointerleave', hideTip)
  anchor.addEventListener('focus', show)
  anchor.addEventListener('blur', hideTip)
  anchor.addEventListener('click', hideTip)
}

export interface SubtaskListInput {
  title: string
  /** The groups in order: board columns, or statuses when the columns are not known. */
  groups: StatusGroup[]
  /** The group of the parent's column, when the groups are columns. It gets the "Current column" badge. */
  currentId?: string
  /** "1 of 4 completed". */
  completed: string
  parentKey: string
  info: (key: string) => IssueInfo | undefined
  titleTags: TitleTagSettings
  /** Show the quick actions. Off: the list only informs and opens the issues. */
  statusChanges: boolean
  /** Moves keys to the parent's column. The list closes first, so the move popover can open. */
  onMove: (keys: string[]) => void
  close: () => void
}

/**
 * The popover of the bar: "All subtasks", every known subtask by its board column (or status), in board order. Each
 * row opens the issue with native navigation. With status changes on, a row shows "Move to <parent column>" on hover
 * or focus, when that column is the one target. Read only otherwise.
 */
export function subtaskList(input: SubtaskListInput): HTMLElement {
  const root = el('div', 'jiragami-list')
  const head = el('div', 'jiragami-list-head-main')
  const close = el('button', 'jiragami-list-close', '×')
  const target = input.groups.find((group) => group.id === input.currentId)

  head.append(el('span', 'jiragami-list-title', input.title), el('span', 'jiragami-list-completed', input.completed))
  close.type = 'button'
  close.setAttribute('aria-label', 'Close')
  close.dataset.jiragamiNav = ''
  close.addEventListener('click', () => input.close())
  head.append(close)
  root.append(head)
  for (const group of input.groups) {
    const section = el('section', 'jiragami-list-group')
    const heading = el('div', 'jiragami-list-heading')
    const dot = el('span', `jiragami-tip-dot jiragami-tone-${group.tone}`)

    heading.append(
      dot,
      el('span', 'jiragami-list-name', group.name),
      el('span', 'jiragami-list-count', String(group.keys.length))
    )
    if (group.id === input.currentId) {
      heading.append(el('span', 'jiragami-list-current', 'Current column'))
    }

    const items = el('ul', 'jiragami-rows')

    for (const key of group.keys) {
      const item = el('li', 'jiragami-row-item')
      const link = rowLink(key, {
        info: input.info,
        parentKey: input.parentKey,
        showStatus: true,
        titleTags: input.titleTags,
      })

      link.dataset.jiragamiNav = ''
      item.append(link)
      if (input.statusChanges && target && group !== target) {
        const move = el('button', 'jiragami-list-move', `Move to ${target.name}`)

        move.type = 'button'
        move.dataset.jiragamiNav = ''
        move.addEventListener('click', (event) => {
          event.preventDefault()
          input.close()
          input.onMove([key])
        })
        item.append(move)
      }
      items.append(item)
    }
    section.append(heading, items)
    root.append(section)
  }

  return root
}

/** Opens the list of the bar as a popover anchored to the bar. */
export function openBarList(anchor: HTMLElement, title: string, content: HTMLElement): void {
  hideTip()
  openPopover({ anchor, label: title, content })
}
