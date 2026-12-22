import { IssueInfo } from 'content/issues'
import { avatar, el, issueLink } from 'content/render/dom'
import { openPopover } from 'content/render/popover'
import { accessibleName, lozenge, unassignedIcon } from 'content/render/rows'
import { formatTitle } from 'content/render/title'
import { StatusGroup, toneOf } from 'content/status-groups'
import { TitleTagSettings } from 'shared/title-tags'

type Release = NonNullable<IssueInfo['release']>

export interface SubtaskListInput {
  title: string
  groups: StatusGroup[]
  currentId?: string
  completed: string
  parentKey: string
  info: (key: string) => IssueInfo | undefined
  titleTags: TitleTagSettings
  statusChanges: boolean
  onMove: (keys: string[]) => void
  /** The subtasks that have no card on the board. Those with a released version get a note and a dimmed row. */
  offBoard?: ReadonlySet<string>
  close: () => void
}

function overviewStatus(info: IssueInfo | undefined): HTMLElement | null {
  const status = lozenge(info)

  if (status) {
    status.title = info?.status ?? ''
    status.classList.add(
      'jiragami-overview-status',
      `jiragami-tone-${info?.category === 'done' ? 'success' : toneOf(info)}`
    )
  }

  return status
}

/** The release of a subtask that is off the board and whose version Jira has released, or null. */
function releasedAt(key: string, input: SubtaskListInput, info: IssueInfo | undefined): Release | null {
  return input.offBoard?.has(key) && info?.release?.released ? info.release : null
}

/** A released subtask is dimmed (styles.css) and says which release it is in. */
function releaseNote(link: HTMLElement, release: Release | null): HTMLElement[] {
  if (!release) {
    return []
  }
  link.classList.add('jiragami-released')

  return [el('span', 'jiragami-release-note', `Released in ${release.name}`)]
}

/** The title tags of the summary, moved into the meta column, as on the cards. */
function appendTags(meta: HTMLElement, summary: HTMLElement, titleTags: TitleTagSettings): void {
  if (formatTitle(summary, titleTags)) {
    const tags = summary.querySelector('.jiragami-tags')

    if (tags) {
      meta.append(tags)
    }
  }
}

function overviewRow(key: string, input: SubtaskListInput): HTMLAnchorElement {
  const info = input.info(key)
  const link = issueLink(key, 'jiragami-row jiragami-overview-row')
  const meta = el('span', 'jiragami-overview-meta')
  const summary = el('span', 'jiragami-overview-summary', info?.summary ?? key)
  const indicator = el('span', `jiragami-row-indicator jiragami-tone-${toneOf(info)}`)
  const status = overviewStatus(info)

  indicator.setAttribute('aria-hidden', 'true')
  if (info?.category === 'done') {
    indicator.classList.add('jiragami-seg-done')
  }
  link.dataset.jiragamiNav = ''
  link.setAttribute('aria-label', accessibleName(key, info))
  summary.title = info?.summary ?? key
  meta.append(el('span', 'jiragami-overview-key', key))
  appendTags(meta, summary, input.titleTags)

  // The status and the assignee form one group at the right end of the metadata row.
  const end = el('span', 'jiragami-overview-end')

  end.append(...(status ? [status] : []), avatar(info?.assignee ?? null, unassignedIcon()))
  // A released subtask says so in a row of its own, under the metadata row.
  link.append(indicator, meta, end, ...releaseNote(link, releasedAt(key, input, info)), summary)
  link.addEventListener('click', () => input.close())

  return link
}

/** A flat list ordered by board column, with unknown columns last. */
export function subtaskList(input: SubtaskListInput): HTMLElement {
  const root = el('div', 'jiragami-list')
  const head = el('div', 'jiragami-list-head-main')
  const items = el('ul', 'jiragami-rows jiragami-overview-items')
  const seen = new Set<string>()
  const target = input.groups.find((group) => group.id === input.currentId)

  head.append(el('span', 'jiragami-list-title', 'Subtasks'), el('span', 'jiragami-list-completed', input.completed))
  root.append(head, items)
  for (const group of input.groups) {
    for (const key of group.keys) {
      if (seen.has(key)) {
        continue
      }
      seen.add(key)

      const item = el('li', 'jiragami-row-item')

      item.append(overviewRow(key, input))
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
  }

  return root
}

export function openBarList(anchor: HTMLElement, title: string, content: HTMLElement, keyboard: boolean): void {
  openPopover({ anchor, label: title, content, focusFirst: keyboard })
}
