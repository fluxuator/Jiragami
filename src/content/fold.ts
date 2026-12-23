import { columnNameOf } from 'content/adapters/types'
import { groupCards, GroupResult, ParentGroup } from 'content/grouping'
import { ChildList, IssueInfo } from 'content/issues'
import { Board, BoardCard, readBoard } from 'content/jira-adapter'
import { Place } from 'content/pending-moves'
import { ColumnPlace } from 'content/render/overview'
import { animateBar, makePanel } from 'content/render/panel'
import { closePopover } from 'content/render/popover'
import { ensureStyle, removeStyle } from 'content/render/stylesheet'
import { formatTitle, restoreTitle } from 'content/render/title'
import { ParentContext, StatusActions } from 'content/status-actions'
import { stickLaneHeaders, unstickLaneHeaders } from 'content/sticky-lanes'
import { Settings } from 'shared/settings'

const EDITING = 'textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]'

export interface FoldContext {
  settings: Settings
  info: (key: string) => IssueInfo | undefined
  children: (parent: string) => ChildList | undefined
  /** The badge and move actions. Without them, the badges show but do nothing (tests). */
  actions?: StatusActions
  /** The place of a card after a move, while Jira still draws it in its old column. */
  placeOf?: (key: string, drawn: Place) => Place
  statusColumns?: ReadonlyMap<string, ColumnPlace>
}

export interface FoldResult {
  /** The adapter that read the page, or null when the page has no board that we know. */
  adapterId: string | null
  /** Parents whose panel can open. */
  parents: string[]
  /** Cards that changed column or swimlane since the last pass: their data is old. */
  moved: string[]
  keys: string[]
}

/** Everything that we changed in the page, so that `unfold` can undo all of it. */
const titles = new Set<HTMLElement>()
const parts = new Set<HTMLElement>()
const indented = new Set<HTMLElement>()
const hiddenParentFields = new Set<HTMLElement>()
let places = new Map<string, string>()

/** Undoes everything: the page looks as Jira drew it. */
export function unfold(): void {
  unstickLaneHeaders()
  for (const field of hiddenParentFields) {
    field.removeAttribute('data-jiragami-parent-hidden')
  }
  hiddenParentFields.clear()
  for (const card of indented) {
    card.removeAttribute('data-jiragami-indented')
  }
  indented.clear()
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
  removeStyle()
}

function renderParentFields(board: Board, ctx: FoldContext): void {
  const next = new Set<HTMLElement>()

  for (const card of board.cards) {
    if (!indented.has(card.element) || !ctx.info(card.key)?.issueType?.subtask) {
      continue
    }

    const parent = card.element.querySelector<HTMLElement>('[role="group"][aria-label="Parent"]')

    if (parent) {
      next.add(parent)
    }
  }
  for (const field of hiddenParentFields) {
    if (!next.has(field)) {
      field.removeAttribute('data-jiragami-parent-hidden')
      hiddenParentFields.delete(field)
    }
  }
  for (const field of next) {
    if (!hiddenParentFields.has(field)) {
      field.setAttribute('data-jiragami-parent-hidden', '')
      hiddenParentFields.add(field)
    }
  }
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
  const keys = [...group.grouped.map(({ key }) => key), ...group.others]
  const data = keys.map((key) => [ctx.info(key) ?? null, columnPlace(key, ctx, board)?.index ?? null])

  const stacked = keys.map((key) => stackedKey(key, board))

  return JSON.stringify([group, data, stacked, ctx.settings.statusChanges, ctx.settings.titleTags])
}

/** True when the card of `key` stands in the indented block under its parent. */
function stackedKey(key: string, board: Board): boolean {
  const card = board.cards.find((item) => item.key === key)

  return card !== undefined && indented.has(card.element)
}

function columnPlace(key: string, ctx: FoldContext, board: Board): ColumnPlace | undefined {
  const status = ctx.info(key)?.statusId

  return columnsOf(board).get(key) ?? (status ? ctx.statusColumns?.get(status) : undefined)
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
  const link = card.element.querySelector<HTMLElement>(':scope > div > a[data-board-card-link]')
  const content = link?.parentElement?.lastElementChild
  const target = content instanceof HTMLElement && content !== link ? content : card.element

  reconcile(target, 'jiragami-panel', signature, (previous) => {
    const panel = makePanel({
      group: group as ParentGroup,
      info: ctx.info,
      titleTags: ctx.settings.titleTags,
      columnOf: (key) => columnPlace(key, ctx, board),
      parentColumn: card.column === null ? null : Number(card.column),
      stacked: (key) => stackedKey(key, board),
      onMove: ctx.settings.statusChanges
        ? (anchor, keys) => ctx.actions?.onMove(anchor, parentContext(card, group as ParentGroup, ctx), keys)
        : undefined,
      onGather: (keys) => ctx.actions?.onGather(parentContext(card, group as ParentGroup, ctx), keys),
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
  if (element && !editing && formatTitle(element, ctx.settings.titleTags, { card: card.element })) {
    titles.add(element)
  }
}

function renderCard(card: BoardCard, result: GroupResult, ctx: FoldContext, board: Board): void {
  // Nothing is hidden on the board: a subtask stays a live Jira card where Jira drew it, so it can be dragged.
  renderParent(card, result.groups.get(card.key), ctx, board)
  renderTitle(card, board, ctx)
}

/** Removes what belongs to cards that are gone or changed role, and forgets elements that Jira removed. */
function sweep(board: Board): void {
  const elements = new Set(board.cards.map((card) => card.element))

  for (const part of parts) {
    if (!part.isConnected || ![...elements].some((element) => element.contains(part))) {
      part.remove()
      parts.delete(part)
    }
  }
  for (const title of titles) {
    if (!title.isConnected) {
      restoreTitle(title)
      titles.delete(title)
    }
  }
}

/**
 * Indents a subtask that sits in the block right under its parent: the parent, then its subtasks one after another, in
 * one column and swimlane. Uses Jira's existing list order, not the possibly optimistic placement used for grouping.
 */
/** True when `above` is the parent of `card`, or a subtask of it that is already in the block, in the same place. */
function continuesBlock(card: BoardCard, above: BoardCard, inBlock: Set<string>): boolean {
  const attached =
    card.parentKey !== null &&
    (above.key === card.parentKey || (inBlock.has(above.key) && above.parentKey === card.parentKey))

  return (
    attached &&
    above.element.closest('[data-board-column-index]') === card.element.closest('[data-board-column-index]') &&
    above.element.closest('[data-board-row]') === card.element.closest('[data-board-row]')
  )
}

function indentAdjacentCards(board: Board): void {
  const byHost = new Map(board.cards.map((card) => [card.host, card]))
  const next = new Set<HTMLElement>()
  const inBlock = new Set<string>()

  for (const card of board.cards) {
    const previous = card.host.previousElementSibling
    const above = previous instanceof HTMLElement ? byHost.get(previous) : undefined

    if (above && continuesBlock(card, above, inBlock)) {
      next.add(card.element)
      inBlock.add(card.key)
    }
  }
  for (const element of indented) {
    if (!next.has(element)) {
      element.removeAttribute('data-jiragami-indented')
      indented.delete(element)
    }
  }
  for (const element of next) {
    if (!indented.has(element)) {
      element.setAttribute('data-jiragami-indented', '')
      indented.add(element)
    }
  }
}

function movedCards(board: Board): string[] {
  const next = new Map(board.cards.map((card) => [card.key, `${card.column}|${card.lane}`]))
  const moved = [...next].filter(([key, place]) => places.has(key) && places.get(key) !== place).map(([key]) => key)

  for (const [key, place] of next) {
    places.set(key, place)
  }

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

  if (!board.adapter) {
    unfold()

    return { adapterId: null, parents: [], moved: [], keys: [] }
  }
  ensureStyle()

  const result = groupCards({ cards: board.cards, info: ctx.info, children: ctx.children })

  indentAdjacentCards(board)
  stickLaneHeaders(root)
  renderParentFields(board, ctx)

  for (const card of board.cards) {
    renderCard(card, result, ctx, board)
  }
  sweep(board)

  return {
    adapterId: board.adapter.id,
    parents: [...result.groups.values()].filter((group) => group.grouped.length > 0).map((group) => group.key),
    moved: movedCards(board),
    keys: board.cards.map((card) => card.key),
  }
}
