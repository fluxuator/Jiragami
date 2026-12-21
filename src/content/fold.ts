import { columnNameOf } from 'content/adapters/types'
import { groupCards, GroupResult, ParentGroup } from 'content/grouping'
import { ChildList, IssueInfo } from 'content/issues'
import { Board, BoardCard, readBoard } from 'content/jira-adapter'
import { Place } from 'content/pending-moves'
import { makeMarker } from 'content/render/marker'
import { animateBar, ColumnPlace, makePanel } from 'content/render/panel'
import { closePopover } from 'content/render/popover'
import CSS from 'content/render/styles.css?inline'
import { formatTitle, restoreTitle } from 'content/render/title'
import { ParentContext, StatusActions } from 'content/status-actions'
import { groupingFor, GroupingMode, Settings } from 'shared/settings'

const STYLE_ID = 'jiragami-style'
const EDITING = 'textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]'

export interface FoldContext {
  view: string
  settings: Settings
  info: (key: string) => IssueInfo | undefined
  children: (parent: string) => ChildList | undefined
  /** The badge and move actions. Without them, the badges show but do nothing (tests). */
  actions?: StatusActions
  /** The place of a card after a move, while Jira still draws it in its old column. */
  placeOf?: (key: string, drawn: Place) => Place
}

export interface FoldResult {
  /** The adapter that read the page, or null when the page has no board that we know. */
  adapterId: string | null
  hasColumns: boolean
  mode: GroupingMode
  /** Parents whose panel can open. */
  parents: string[]
  /** Cards that changed column or swimlane since the last pass: their data is old. */
  moved: string[]
  keys: string[]
}

/** Everything that we changed in the page, so that `unfold` can undo all of it. */
const titles = new Set<HTMLElement>()
const parts = new Set<HTMLElement>()
let places = new Map<string, string>()

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) {
    return
  }

  const style = document.createElement('style')

  style.id = STYLE_ID
  style.textContent = CSS
  document.head.append(style)
}

/** Undoes everything: the page looks as Jira drew it. */
export function unfold(): void {
  for (const title of titles) {
    restoreTitle(title)
  }
  for (const part of parts) {
    part.remove()
  }
  titles.clear()
  parts.clear()
  places = new Map()
  closePopover()
  document.getElementById(STYLE_ID)?.remove()
}

/** Returns the existing part when its signature is the same, else puts a new one in its place. */
function reconcile(
  card: HTMLElement,
  className: string,
  signature: string | null,
  build: (previous: HTMLElement | null) => HTMLElement
): void {
  const existing = card.querySelector<HTMLElement>(`:scope > .${className}`)

  if (existing?.dataset.jiragamiSig === signature) {
    return
  }
  existing?.remove()
  if (existing) {
    parts.delete(existing)
  }
  if (signature === null) {
    return
  }

  const part = build(existing)

  part.dataset.jiragamiSig = signature
  card.append(part)
  parts.add(part)
}

function panelSignature(group: ParentGroup, ctx: FoldContext, board: Board): string {
  const columns = columnsOf(board)
  const keys = [...group.grouped.map(({ key }) => key), ...group.others]
  const data = keys.map((key) => [ctx.info(key) ?? null, columns.get(key)?.index ?? null])

  return JSON.stringify([group, data, ctx.settings.statusChanges, ctx.settings.titleTags])
}

function parentContext(card: BoardCard, group: ParentGroup, ctx: FoldContext): ParentContext {
  const near = [card.key, ...group.grouped.map((child) => child.key)].map((key) => ctx.info(key)?.statusId)

  return {
    key: card.key,
    statusId: ctx.info(card.key)?.statusId ?? null,
    column: card.column,
    lane: card.lane,
    columnName: columnNameOf(card.element),
    nearStatuses: near.filter((id) => id !== null && id !== undefined),
  }
}

const columnMaps = new WeakMap<Board, Map<string, ColumnPlace>>()

/** Where each card of the board sits: the board column index (its order) and the column name from the card. */
function columnsOf(board: Board): Map<string, ColumnPlace> {
  const known = columnMaps.get(board)

  if (known) {
    return known
  }

  const places = new Map(
    board.cards.flatMap((card) =>
      card.column === null ? [] : [[card.key, { index: Number(card.column), name: columnNameOf(card.element) }]]
    )
  ) as Map<string, ColumnPlace>

  columnMaps.set(board, places)

  return places
}

function renderParent(card: BoardCard, group: ParentGroup | undefined, ctx: FoldContext, board: Board): void {
  const signature = group ? panelSignature(group, ctx, board) : null

  reconcile(card.element, 'jiragami-panel', signature, (previous) => {
    const panel = makePanel({
      group: group as ParentGroup,
      info: ctx.info,
      titleTags: ctx.settings.titleTags,
      statusChanges: ctx.settings.statusChanges,
      columnOf: (key) => columnsOf(board).get(key),
      parentColumn: card.column === null ? null : Number(card.column),
      onMove: (anchor, keys) => ctx.actions?.onMove(anchor, parentContext(card, group as ParentGroup, ctx), keys),
    })

    if (previous) {
      animateBar(previous, panel)
    }

    return panel
  })
}

function renderTitle(card: BoardCard, board: Board, ctx: FoldContext): void {
  const element = board.adapter?.summaryOf(card.element, card.key, ctx.info(card.key)?.summary ?? null) ?? null
  const editing = card.element.querySelector(EDITING) !== null

  for (const title of card.element.querySelectorAll<HTMLElement>('[data-jiragami-title]')) {
    if (title !== element || editing) {
      restoreTitle(title)
      titles.delete(title)
    }
  }
  if (element && !editing && formatTitle(element, ctx.settings.titleTags)) {
    titles.add(element)
  }
}

function renderCard(card: BoardCard, result: GroupResult, ctx: FoldContext, board: Board): void {
  const parentKey = result.markers.get(card.key)

  // Nothing is hidden on the board: a subtask stays a live Jira card where Jira drew it, so it can be dragged.
  renderParent(card, result.groups.get(card.key), ctx, board)
  reconcile(
    card.element,
    'jiragami-marker',
    parentKey ? `${parentKey}|${ctx.info(parentKey)?.summary ?? ''}` : null,
    () => makeMarker(parentKey ?? '', ctx.info(parentKey ?? '')?.summary ?? null)
  )
  renderTitle(card, board, ctx)
}

/** Removes what belongs to cards that are gone or changed role, and forgets elements that Jira removed. */
function sweep(board: Board): void {
  const elements = new Set(board.cards.map((card) => card.element))

  for (const part of parts) {
    if (!part.isConnected || !(part.parentElement && elements.has(part.parentElement))) {
      part.remove()
      parts.delete(part)
    }
  }
  for (const title of titles) {
    if (!title.isConnected) {
      titles.delete(title)
    }
  }
}

function movedCards(board: Board): string[] {
  const next = new Map(board.cards.map((card) => [card.key, `${card.column}|${card.lane}`]))
  const moved = [...next].filter(([key, place]) => places.has(key) && places.get(key) !== place).map(([key]) => key)

  places = next

  return moved
}

/**
 * Brings the page to the wanted state. It is idempotent: a second run with the same data changes nothing in the
 * page. So it is safe on every DOM change. Focus and open panels stay as they are.
 */
export function fold(ctx: FoldContext, root: ParentNode = document): FoldResult {
  const board = readBoard(root, ctx.info)

  if (ctx.placeOf) {
    const placeOf = ctx.placeOf

    board.cards = board.cards.map((card) => ({
      ...card,
      ...placeOf(card.key, { column: card.column, lane: card.lane }),
    }))
  }

  const mode = groupingFor(ctx.settings, ctx.view, board.hasColumns)

  if (!board.adapter) {
    unfold()

    return { adapterId: null, hasColumns: false, mode, parents: [], moved: [], keys: [] }
  }
  ensureStyle()

  const result = groupCards({ cards: board.cards, info: ctx.info, children: ctx.children, mode })

  for (const card of board.cards) {
    renderCard(card, result, ctx, board)
  }
  sweep(board)

  return {
    adapterId: board.adapter.id,
    hasColumns: board.hasColumns,
    mode,
    parents: [...result.groups.values()].filter((group) => group.grouped.length > 0).map((group) => group.key),
    moved: movedCards(board),
    keys: board.cards.map((card) => card.key),
  }
}
