import { IssueInfo } from 'content/issues'
import {
  defaultDestination,
  Destination,
  destinations,
  initialSelection,
  planFor,
  TransitionsOf,
} from 'content/move-plan'
import { el } from 'content/render/dom'
import { compactRow, rowLink } from 'content/render/rows'
import { MoveResult } from 'content/transitions'

const subtasks = (count: number): string => `${count} subtask${count === 1 ? '' : 's'}`

export interface ListInput {
  title: string
  keys: string[]
  parentKey: string
  info: (key: string) => IssueInfo | undefined
}

/** The read-only popover of a status badge: the compact rows of its subtasks, as native links. */
export function makeStatusList({ title, keys, parentKey, info }: ListInput): HTMLElement {
  const body = el('div', 'jiragami-popover-body')
  const list = el('ul', 'jiragami-rows jiragami-popover-list')

  for (const key of keys) {
    const row = compactRow(key, 1, { info, parentKey, showStatus: false })

    row.querySelector('a')?.setAttribute('data-jiragami-nav', '')
    list.append(row)
  }
  body.append(el('div', 'jiragami-popover-title', title), list)

  return body
}

export interface MoveInput extends ListInput {
  /** Only these are checked at the start (the subtasks of the badge that opened the popover). */
  limitTo?: string[]
  parentStatusId: string | null
  load: () => Promise<{ transitions: Map<string, TransitionsOf>; columnStatuses: Set<string> | null }>
  submit: (items: { key: string; transitionId: string }[]) => Promise<MoveResult[]>
  onDone: (results: MoveResult[], destination: Destination) => void
  onCancel: () => void
  setBusy: (busy: boolean) => void
}

interface Row {
  key: string
  item: HTMLLIElement
  box: HTMLInputElement
  reason: HTMLElement
}

interface State {
  transitions: Map<string, TransitionsOf> | null
  list: Destination[]
  destination: Destination | null
  selected: Set<string>
  results: Map<string, MoveResult>
  busy: boolean
}

function makeRow(key: string, input: MoveInput): Row {
  const item = el('li', 'jiragami-move-row')
  const pick = el('label', 'jiragami-pick')
  const box = el('input', 'jiragami-check')
  const reason = el('span', 'jiragami-reason')

  box.type = 'checkbox'
  box.disabled = true
  box.dataset.jiragamiNav = ''
  box.setAttribute('aria-label', `Select ${key}`)
  pick.append(box)
  item.append(pick, rowLink(key, { info: input.info, parentKey: input.parentKey, showStatus: true }), reason)

  return { key, item, box, reason }
}

function rowState(row: Row, state: State, input: MoveInput): { enabled: boolean; reason: string; failed: boolean } {
  const result = state.results.get(row.key)

  if (result?.ok) {
    return { enabled: false, reason: `Moved to ${state.destination?.name ?? 'the new status'}.`, failed: false }
  }
  if (!state.transitions || !state.destination) {
    return { enabled: false, reason: '', failed: false }
  }

  const plan = planFor(input.info(row.key), state.transitions.get(row.key), state.destination.id)
  const enabled = 'transitionId' in plan

  if (result?.error) {
    return { enabled, reason: result.error.message, failed: true }
  }

  return { enabled, reason: 'reason' in plan ? plan.reason : '', failed: false }
}

function destinationSelect(state: State, onChange: (id: string) => void): HTMLSelectElement {
  const select = el('select', 'jiragami-destination')
  const inColumn = state.list.filter((destination) => destination.inColumn)
  const other = state.list.filter((destination) => !destination.inColumn)
  const option = (destination: Destination): HTMLOptionElement => {
    const blocked = destination.reachable === 0
    const element = new Option(`${destination.name}${blocked ? ' (not available)' : ''}`, destination.id)

    element.disabled = blocked
    element.selected = destination.id === state.destination?.id

    return element
  }

  select.setAttribute('aria-label', 'Destination status')
  select.dataset.jiragamiNav = ''
  if (!state.destination) {
    select.append(new Option('Select a status', '', true, true))
  }
  if (inColumn.length > 0 && other.length > 0) {
    for (const [label, group] of [
      ['In this column', inColumn],
      ['Other statuses', other],
    ] as const) {
      const optgroup = document.createElement('optgroup')

      optgroup.label = label
      optgroup.append(...group.map(option))
      select.append(optgroup)
    }
  } else {
    select.append(...state.list.map(option))
  }
  select.addEventListener('change', () => onChange(select.value))

  return select
}

interface Parts {
  root: HTMLElement
  all: HTMLInputElement
  place: HTMLElement
  note: HTMLElement
  count: HTMLElement
  cancel: HTMLButtonElement
  confirm: HTMLButtonElement
}

function buildParts(input: MoveInput, rows: Row[]): Parts {
  const root = el('div', 'jiragami-popover-body jiragami-move-popover')
  const header = el('div', 'jiragami-popover-header')
  const all = el('input', 'jiragami-check')
  const list = el('ul', 'jiragami-popover-list jiragami-move-list')
  const place = el('label', 'jiragami-destination-label', 'Destination')
  const note = el('p', 'jiragami-move-note', 'Loading transitions')
  const count = el('span', 'jiragami-selected')
  const cancel = el('button', 'jiragami-button jiragami-cancel', 'Cancel')
  const confirm = el('button', 'jiragami-button jiragami-primary jiragami-confirm', 'Move')
  const footer = el('div', 'jiragami-popover-footer')
  const selectAll = el('label', 'jiragami-select-all')

  all.type = 'checkbox'
  all.disabled = true
  all.dataset.jiragamiNav = ''
  selectAll.append(all, document.createTextNode('Select all'))
  header.append(el('div', 'jiragami-popover-title', input.title), selectAll)
  list.append(...rows.map((row) => row.item))
  for (const button of [cancel, confirm]) {
    button.type = 'button'
    button.dataset.jiragamiNav = ''
  }
  footer.append(count, cancel, confirm)
  root.append(header, list, place, note, footer)

  return { root, all, place, note, count, cancel, confirm }
}

const enabledRows = (rows: Row[]): Row[] => rows.filter((row) => !row.box.disabled)

function refreshView(parts: Parts, rows: Row[], state: State, input: MoveInput): void {
  for (const row of rows) {
    const { enabled, reason, failed } = rowState(row, state, input)

    row.box.disabled = !enabled || state.busy
    row.box.checked = enabled && state.selected.has(row.key)
    row.reason.textContent = reason
    row.reason.hidden = reason === ''
    row.item.classList.toggle('jiragami-failed', failed)
  }

  const usable = enabledRows(rows)
  const picked = usable.filter((row) => row.box.checked).length
  const { all, count, confirm } = parts

  all.disabled = usable.length === 0 || state.busy
  all.checked = usable.length > 0 && picked === usable.length
  all.indeterminate = picked > 0 && picked < usable.length
  count.textContent = `${picked} selected`
  confirm.disabled = state.busy || !state.destination || picked === 0
  confirm.textContent = state.busy ? 'Moving' : state.destination ? `Move to ${state.destination.name}` : 'Move'
}

function startSelection(state: State, input: MoveInput, destinationId: string): Set<string> {
  return initialSelection(
    input.keys.filter((key) => !state.results.get(key)?.ok),
    input.info,
    state.transitions ?? new Map<string, TransitionsOf>(),
    { destinationId, limitTo: input.limitTo }
  )
}

/**
 * The move popover: check subtasks, choose the destination status, confirm. Nothing changes in Jira before the
 * confirm click, and the result of each subtask comes from Jira.
 */
export function makeMoveContent(input: MoveInput): HTMLElement {
  const state: State = {
    transitions: null,
    list: [],
    destination: null,
    selected: new Set(),
    results: new Map(),
    busy: false,
  }
  const rows = input.keys.map((key) => makeRow(key, input))
  const parts = buildParts(input, rows)
  const { root, all, place, note } = parts
  const refresh = (): void => refreshView(parts, rows, state, input)

  function choose(id: string): void {
    state.destination = state.list.find((destination) => destination.id === id) ?? null
    state.results = new Map([...state.results].filter(([, result]) => result.ok))
    state.selected =
      state.transitions && state.destination ? startSelection(state, input, state.destination.id) : new Set()

    const field = place.querySelector('select')

    if (field && state.destination) {
      field.value = state.destination.id
      field.querySelector('option[value=""]')?.remove()
    }
    refresh()
  }

  function showDestinations(): void {
    const reachable = state.list.some((destination) => destination.reachable > 0)

    place.querySelector('select')?.remove()
    place.append(destinationSelect(state, choose))
    note.textContent = reachable ? '' : 'Jira offers no status change for these subtasks.'
    note.hidden = reachable
  }

  async function submit(): Promise<void> {
    const destination = state.destination

    if (state.busy || !destination || !state.transitions) {
      return
    }

    const items = rows
      .filter((row) => row.box.checked && !row.box.disabled)
      .map((row) => ({
        key: row.key,
        plan: planFor(input.info(row.key), state.transitions?.get(row.key), destination.id),
      }))
      .flatMap(({ key, plan }) => ('transitionId' in plan ? [{ key, transitionId: plan.transitionId }] : []))

    if (items.length === 0) {
      return
    }
    state.busy = true
    input.setBusy(true)
    refresh()

    const results = await input.submit(items)

    for (const result of results) {
      state.results.set(result.key, result)
      if (result.ok) {
        state.selected.delete(result.key)
      }
    }
    state.busy = false
    input.setBusy(false)
    refresh()
    input.onDone(results, destination)
  }

  for (const row of rows) {
    row.box.addEventListener('change', () => {
      if (row.box.checked) {
        state.selected.add(row.key)
      } else {
        state.selected.delete(row.key)
      }
      refresh()
    })
  }
  all.addEventListener('change', () => {
    for (const row of enabledRows(rows)) {
      if (all.checked) {
        state.selected.add(row.key)
      } else {
        state.selected.delete(row.key)
      }
    }
    refresh()
  })
  parts.cancel.addEventListener('click', () => input.onCancel())
  parts.confirm.addEventListener('click', () => void submit())
  refresh()
  input
    .load()
    .then(({ transitions, columnStatuses }) => {
      state.transitions = transitions
      state.list = destinations(transitions, columnStatuses)
      showDestinations()
      choose(defaultDestination(state.list, input.parentStatusId) ?? '')
    })
    .catch(() => {
      note.textContent = 'Jira did not give the transitions. Try again later.'
    })

  return root
}

export const moveTitle = (count: number): string => `Move ${subtasks(count)}`
