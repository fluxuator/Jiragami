import { cardOf } from 'content/board-index'
import { BoardOrder } from 'content/board-order'
import { LooseGroup } from 'content/gather-all'
import { columnGroups } from 'content/gatherable'
import { groupCards, GroupResult, ParentGroup } from 'content/grouping'
import { hideCards, showCards } from 'content/hidden-cards'
import { clearIndents, hideParentFields, indentAdjacentCards, stackedKey } from 'content/indent'
import { IssueInfo } from 'content/issue-info'
import { ChildList } from 'content/issues'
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

import styles from 'content/render/styles.module.scss'

const EDITING = 'textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]'

export interface FoldContext {
  settings: Settings
  info: (key: string) => IssueInfo | undefined
  children: (parent: string) => ChildList | undefined
  /** The gather, hide and move actions. Without them, the controls do nothing (tests). */
  actions?: StatusActions
  /** The place of a card after a move, while Jira still draws it in its old column. */
  placeOf?: (key: string, drawn: Place) => Place
  /** The name of a column as the board shows it. */
  columnName?: (column: string | null) => string | null
  statusColumns?: ReadonlyMap<string, ColumnPlace>
  /** The order of gathered subtasks that Jira does not draw yet. */
  order?: BoardOrder
}

export interface FoldResult {
  /** The adapter that read the page, or null when the page has no board that we know. */
  adapterId: string | null
  /** Parents whose panel can open. */
  parents: string[]
  /** Cards that changed column or swimlane since the last pass: their data is old. */
  moved: string[]
  keys: string[]
  /** The parents with subtasks in their column, and which of those do not stand under them. */
  groups: LooseGroup[]
}

/** Everything that we changed in the page, so that `unfold` can undo all of it. */
const titles = new Set<HTMLElement>()
const parts = new Set<HTMLElement>()
let places = new Map<string, string>()
let drawnOrder: BoardOrder | undefined

/** Undoes everything: the page looks as Jira drew it. */
export function unfold(): void {
  drawnOrder?.reset()
  showCards()
  unstickLaneHeaders()
  clearIndents()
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

const buttonsOf = (part: HTMLElement | null): HTMLElement[] => [...(part?.querySelectorAll('button') ?? [])]

const partOf = (card: HTMLElement, className: string): HTMLElement | null =>
  card.querySelector<HTMLElement>(`:scope > .${className}`)

function removePart(card: HTMLElement, className: string): void {
  const part = partOf(card, className)

  if (part) {
    part.remove()
    parts.delete(part)
  }
}

/** Keeps the existing part when its signature is the same, else puts a new one in its place. */
function reconcile(
  card: HTMLElement,
  className: string,
  signature: string,
  build: (previous: HTMLElement | null) => HTMLElement
): void {
  const existing = partOf(card, className)

  if (existing?.dataset.jiragamiSig === signature) {
    return
  }

  // A redraw replaces the button that the user just pressed: the one in the same place takes the focus.
  const focused = buttonsOf(existing).findIndex((button) => button === document.activeElement)

  removePart(card, className)

  const part = build(existing)

  part.dataset.jiragamiSig = signature
  card.append(part)
  parts.add(part)

  const button = buttonsOf(part)[focused]

  if (button?.hasAttribute('data-jiragami-toggle')) {
    button.setAttribute('data-jiragami-held', '')
  }
  button?.focus({ preventScroll: true })
}

function panelSignature(group: ParentGroup, ctx: FoldContext, board: Board): string {
  const keys = [...group.grouped.map(({ key }) => key), ...group.others]
  const data = keys.map((key) => {
    const info = ctx.info(key)

    return [info, columnPlace(key, ctx, board)?.index, info?.statusId && ctx.statusColumns?.get(info.statusId)?.index]
  })

  const stacked = keys.map((key) => stackedKey(key, board))

  const column = cardOf(board, group.key)?.column ?? null
  const gather = [
    ctx.actions?.gathering(group.key),
    ctx.actions?.gatherError(group.key),
    ctx.actions?.hidden(group.key, column),
  ]

  return JSON.stringify([group, data, stacked, gather, ctx.settings.statusChanges, ctx.settings.titleTags])
}

function columnPlace(key: string, ctx: FoldContext, board: Board): ColumnPlace | undefined {
  const status = ctx.info(key)?.statusId

  const card = cardOf(board, key)

  if (card && card.column !== null) {
    return { index: Number(card.column), name: ctx.columnName?.(card.column) ?? null }
  }

  return status ? ctx.statusColumns?.get(status) : undefined
}

function parentContext(card: BoardCard, group: ParentGroup, ctx: FoldContext): ParentContext {
  const near = [card.key, ...group.grouped.map((child) => child.key)].map((key) => ctx.info(key)?.statusId)

  return {
    key: card.key,
    statusId: ctx.info(card.key)?.statusId ?? null,
    column: card.column,
    lane: card.lane,
    columnName: ctx.columnName?.(card.column) ?? null,
    nearStatuses: near.filter((id) => id !== null && id !== undefined),
  }
}

/** The place in a card for the panel: behind Jira's own content, so the panel has the padding of the card. */
function panelTarget(card: HTMLElement): HTMLElement {
  const link = card.querySelector<HTMLElement>(':scope > div > a[data-board-card-link]')
  const content = link?.parentElement?.lastElementChild

  return content instanceof HTMLElement && content !== link ? content : card
}

function renderParent(card: BoardCard, group: ParentGroup | undefined, ctx: FoldContext, board: Board): void {
  const target = panelTarget(card.element)

  if (!group) {
    removePart(target, styles.panel!)

    return
  }

  const { actions } = ctx
  const { key } = group

  reconcile(target, styles.panel!, panelSignature(group, ctx, board), (previous) => {
    const panel = makePanel({
      group,
      info: ctx.info,
      titleTags: ctx.settings.titleTags,
      statusColumns: ctx.statusColumns,
      columnOf: (child) => columnPlace(child, ctx, board),
      parentColumn: card.column === null ? null : Number(card.column),
      stacked: (child) => stackedKey(child, board),
      gathering: actions?.gathering(key),
      gatherError: actions?.gatherError(key),
      hidden: actions?.hidden(key, card.column),
      onToggleHidden: actions ? () => actions.onToggleHidden(key, card.column) : undefined,
      onMove: ctx.settings.statusChanges
        ? (anchor, keys) => actions?.onMove(anchor, parentContext(card, group, ctx), keys)
        : undefined,
      transitions: ctx.settings.statusChanges ? actions?.transitions : undefined,
      onGather: (keys) => actions?.onGather(parentContext(card, group, ctx), keys),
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

    return { adapterId: null, parents: [], moved: [], keys: [], groups: [] }
  }
  ensureStyle()
  drawnOrder = ctx.order
  board.cards = ctx.order?.apply(board.cards) ?? board.cards

  const result = groupCards({ cards: board.cards, info: ctx.info, children: ctx.children })

  indentAdjacentCards(board)
  stickLaneHeaders(root)
  hideParentFields(board, ctx.info)

  for (const card of board.cards) {
    renderCard(card, result, ctx, board)
  }

  const columnOf = (key: string): ColumnPlace | undefined => columnPlace(key, ctx, board)

  hideCards(board, result, { hidden: (key, column) => ctx.actions?.hidden(key, column) === true, columnOf })
  sweep(board)

  return {
    adapterId: board.adapter.id,
    parents: [...result.groups.values()].filter((group) => group.grouped.length > 0).map((group) => group.key),
    moved: movedCards(board),
    keys: board.cards.map((card) => card.key),
    groups: columnGroups(result, board, columnOf),
  }
}
