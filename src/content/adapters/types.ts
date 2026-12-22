/**
 * One adapter knows one markup of a Jira Cloud board. Jira changes its markup without notice, so adapters are a list.
 * The first one that finds cards on the page wins. A new markup gets a new adapter, a saved page sample
 * (see `__fixtures__/`) and a test. Do not edit an old adapter.
 */
export interface BoardAdapter {
  /** Stable name. It is shown in `data-jiragami-adapter` on the page and in the warning when nothing matches. */
  id: string
  /** Where and when the adapter was checked on a real page. `build` is `ajs-build-number` of Jira Cloud. */
  verified: { build: number; date: string }
  /** Optional guard: the adapter is used only on pages whose path passes. Broad adapters use it to stay on boards. */
  onPath?(pathname: string): boolean
  /** The card elements on the page, in Jira order. */
  cards(root: ParentNode): HTMLElement[]
  /** The ticket key of a card, or null when the card has none. */
  keyOf(card: HTMLElement): string | null
  /** The parent key that the card itself shows (the Parent field), or null. A hint: the API answer wins. */
  parentHint(card: HTMLElement): string | null
  /**
   * Where the card is on the board: its column and its swimlane, as the board markup says. Null parts are unknown, and
   * a card with an unknown place is never grouped "within column". Status names are never used for this.
   */
  placeOf(card: HTMLElement): { column: string | null; lane: Element | null }
  /** The element that is hidden when the card is grouped under its parent: the card or its list item. */
  hostOf(card: HTMLElement): HTMLElement
  /** The element that shows the summary text, or null. `known` is the summary from Jira, when we have it. */
  summaryOf(card: HTMLElement, key: string, known: string | null): HTMLElement | null
}

export const KEY_PATTERN = /[A-Z][A-Z0-9]+-\d+/

/** A board column: the element that carries the column index. Jira sets it on the column's list of cards. */
export const COLUMN = '[data-board-column-index]'

/**
 * The name of a board column, from its header heading (level 4). The heading sits in the same cell as the column
 * index, so the search climbs from the index while the element still holds only this one column.
 */
export function columnHeadingOf(column: Element): string | null {
  for (let node: Element | null = column; node?.querySelectorAll(COLUMN).length === 1; node = node.parentElement) {
    const heading = node.querySelector('[role="heading"][aria-level="4"]')

    if (heading?.textContent.trim()) {
      return heading.textContent.trim()
    }
  }

  return null
}

/** The column and swimlane from the board layout attributes, which do not depend on the language of the user. */
export function placeFromLayout(card: HTMLElement): { column: string | null; lane: Element | null } {
  return {
    column: card.closest('[data-board-column-index]')?.getAttribute('data-board-column-index') ?? null,
    lane: card.closest('[data-board-row]'),
  }
}

/** The list item around a card, when it holds only that card. */
export function listItemHost(card: HTMLElement): HTMLElement {
  const parent = card.parentElement

  return parent?.getAttribute('role') === 'listitem' && parent.children.length === 1 ? parent : card
}

/**
 * The summary is the first element with only text that matches the summary from Jira. Without that summary, it is
 * the first one whose text follows the key in the accessible name of the card link ("DEMO-1 Fix the login. Use the enter key ...").
 */
export function findSummary(card: HTMLElement, key: string, known: string | null, label: string): HTMLElement | null {
  // A summary that we formatted has badges in it. Its original text is in `data-jiragami-title`.
  const leaves = [...card.querySelectorAll<HTMLElement>('div, span, p, h3, h4')].filter(
    (element) =>
      (element.dataset.jiragamiTitle !== undefined ||
        (element.childNodes.length === 1 && element.firstChild?.nodeType === Node.TEXT_NODE)) &&
      !element.closest('button, a, [aria-hidden="true"], .jiragami-panel')
  )
  const text = (element: HTMLElement): string => element.dataset.jiragamiTitle ?? element.textContent

  return (
    (known ? leaves.find((element) => text(element) === known) : undefined) ??
    leaves.find((element) => text(element).length > 2 && label.startsWith(`${key} ${text(element)}`)) ??
    null
  )
}

/**
 * The name of the column of a card, from its card actions button ("Card actions on Task A-1 of the Done column").
 * The board configuration uses this name. Null when the card does not say it (another language, other markup).
 */
export function columnNameOf(card: HTMLElement): string | null {
  for (const button of card.querySelectorAll('button')) {
    const match = /\bof the (.+) column$/.exec(button.textContent.trim())

    if (match?.[1]) {
      return match[1]
    }
  }

  return null
}
