/** Set on the heading row of a swimlane (the epic): the CSS keeps it at the top of the board while its lane scrolls. */
export const LANE_HEADER_ATTRIBUTE = 'data-jiragami-lane-header'
/** Set on the column headers of that lane: they stick below the epic row instead of at the very top. */
export const COLUMN_HEADER_ATTRIBUTE = 'data-jiragami-column-header'

/** Set on the lane: where its epic row and its column headers stick, so they stay exactly where they stand at rest. */
const EPIC_TOP_PROPERTY = '--jiragami-epic-top'
const COLUMNS_TOP_PROPERTY = '--jiragami-columns-top'

const marked = new Set<HTMLElement>()
const columnHeaders = new Set<HTMLElement>()
const lanes = new Set<HTMLElement>()

interface LaneParts {
  lane: HTMLElement
  header: HTMLElement
  columns: HTMLElement[]
}

/** How deep under a board row Jira keeps the column headers: the row, the grid, the strip of headers, the header. */
const HEADER_DEPTH = 3

/** The column headers of a board row: the elements near its top that Jira keeps at the top of the board (sticky). */
function columnHeadersOf(row: Element): HTMLElement[] {
  const found: HTMLElement[] = []
  let level = [...row.children]

  for (let depth = 1; depth <= HEADER_DEPTH && level.length > 0; depth++) {
    for (const element of level) {
      if (element instanceof HTMLElement && getComputedStyle(element).position === 'sticky') {
        found.push(element)
      }
    }
    level = level.flatMap((element) => [...element.children])
  }

  return found
}

/**
 * The swimlane of a board row: the heading row before the columns, with the heading of the epic, and the column
 * headers. Null when the markup does not look like that, so a changed layout marks nothing and the board stays as it is.
 */
function partsOf(row: Element): LaneParts | null {
  const lane = row.closest('[role="listitem"]')
  const header = lane?.firstElementChild
  const columns = columnHeadersOf(row)

  if (
    !(lane instanceof HTMLElement) ||
    !(header instanceof HTMLElement) ||
    header.contains(row) ||
    !header.querySelector('[role="heading"]') ||
    columns.length === 0
  ) {
    return null
  }

  return { lane, header, columns }
}

function release(): void {
  for (const header of marked) {
    header.removeAttribute(LANE_HEADER_ATTRIBUTE)
  }
  for (const header of columnHeaders) {
    header.removeAttribute(COLUMN_HEADER_ATTRIBUTE)
  }
  for (const lane of lanes) {
    lane.style.removeProperty(EPIC_TOP_PROPERTY)
    lane.style.removeProperty(COLUMNS_TOP_PROPERTY)
  }
  marked.clear()
  columnHeaders.clear()
  lanes.clear()
}

/**
 * Marks the swimlanes of the board. The epic row sticks to the top of the board and the column headers stick right
 * under it, so the epic stays in sight and the lane scrolls away with both. A lane whose column headers are not found is
 * left alone. Safe to run again: it sets the same marks.
 */
export function stickLaneHeaders(root: ParentNode = document): void {
  release()
  for (const row of root.querySelectorAll('[data-board-row]')) {
    const parts = partsOf(row)

    if (!parts) {
      continue
    }
    parts.header.setAttribute(LANE_HEADER_ATTRIBUTE, '')

    // The lane pads its top and puts a gap between the epic row and the columns. Sticking at these distances keeps
    // both rows where they stand, so the board scrolls with them until the lane ends and there is no jump.
    const style = getComputedStyle(parts.lane)
    const padding = parseFloat(style.paddingTop) || 0
    const gap = parseFloat(style.rowGap) || 0

    parts.lane.style.setProperty(EPIC_TOP_PROPERTY, `${padding}px`)
    parts.lane.style.setProperty(COLUMNS_TOP_PROPERTY, `${padding + parts.header.offsetHeight + gap}px`)
    marked.add(parts.header)
    lanes.add(parts.lane)
    for (const column of parts.columns) {
      column.setAttribute(COLUMN_HEADER_ATTRIBUTE, '')
      columnHeaders.add(column)
    }
  }
}

/** Takes the marks off, so the board looks as Jira drew it. */
export function unstickLaneHeaders(): void {
  release()
}
