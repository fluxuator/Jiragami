import { Row } from 'content/tree'

/**
 * Everything that knows what the Jira page looks like lives here, so a Jira markup change is a change in this file
 * only. These selectors target the issue list (table) view of Jira Cloud.
 */
const ROW = '[data-testid="native-issue-table.ui.issue-row"], tr[data-testid*="issue-row"]'
const KEY_CELL = '[data-testid*="issue-key"]'
const PARENT_CELL = '[data-testid*="parent"]'
const ISSUE_KEY = /\b[A-Z][A-Z0-9]+-\d+\b/

export interface JiraRow extends Row {
  /** The cell that shows the ticket key. The fold button and the indent go here. */
  keyCell: HTMLElement
}

function keyIn(scope: Element): string | null {
  const link = scope.querySelector('a[href*="/browse/"]')
  const text = link?.getAttribute('href') ?? scope.textContent

  return ISSUE_KEY.exec(text)?.[0] ?? null
}

export function readRows(root: ParentNode): JiraRow[] {
  const rows: JiraRow[] = []

  for (const element of root.querySelectorAll<HTMLElement>(ROW)) {
    const keyCell = element.querySelector<HTMLElement>(KEY_CELL)
    const key = keyCell ? keyIn(keyCell) : null

    if (!keyCell || !key) {
      continue
    }

    const parentCell = element.querySelector(PARENT_CELL)

    rows.push({ element, keyCell, key, parentKey: parentCell ? keyIn(parentCell) : null })
  }

  return rows
}
