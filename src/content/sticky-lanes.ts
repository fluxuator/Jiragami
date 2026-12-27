import { syncMarks } from 'content/marks'

/** Set on the heading row of a swimlane (the epic): the CSS keeps it at the top of the board while its lane scrolls. */
export const LANE_HEADER_ATTRIBUTE = 'data-jiragami-lane-header'
/** Set on the column headers of that lane: they stick below the epic row instead of at the very top. */
export const COLUMN_HEADER_ATTRIBUTE = 'data-jiragami-column-header'

/** Set on the lane: where its epic row and its column headers stick, so they stay exactly where they stand at rest. */
const EPIC_TOP_PROPERTY = '--jiragami-epic-top'
const COLUMNS_TOP_PROPERTY = '--jiragami-columns-top'
/** The gap under the epic row: the CSS covers it, or cards show through between the two sticky rows. */
const LANE_GAP_PROPERTY = '--jiragami-lane-gap'

const marked = new Set<HTMLElement>()
const columnHeaders = new Set<HTMLElement>()
/** The lanes and the values set on them. */
const lanes = new Map<HTMLElement, LaneStyle>()

type LaneStyle = Record<string, string>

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

/**
 * The lane pads its top and puts a gap between the epic row and the columns. Sticking at these distances keeps both rows
 * where they stand, so the board scrolls with them until the lane ends and there is no jump.
 */
function laneStyle({ lane, header }: LaneParts): LaneStyle {
  const style = getComputedStyle(lane)
  const padding = parseFloat(style.paddingTop) || 0
  const gap = parseFloat(style.rowGap) || 0

  return {
    [EPIC_TOP_PROPERTY]: `${padding}px`,
    [COLUMNS_TOP_PROPERTY]: `${padding + header.offsetHeight + gap}px`,
    [LANE_GAP_PROPERTY]: `${gap}px`,
  }
}

/** Brings the page to these lanes. Writes only what differs. */
function show(parts: LaneParts[], styles: LaneStyle[]): void {
  syncMarks(marked, new Set(parts.map(({ header }) => header)), LANE_HEADER_ATTRIBUTE)
  syncMarks(columnHeaders, new Set(parts.flatMap(({ columns }) => columns)), COLUMN_HEADER_ATTRIBUTE)

  const next = new Map(parts.map(({ lane }, index) => [lane, styles[index]!]))

  for (const [lane, style] of lanes) {
    if (!next.has(lane)) {
      Object.keys(style).forEach((name) => lane.style.removeProperty(name))
      lanes.delete(lane)
    }
  }
  for (const [lane, style] of next) {
    for (const [name, value] of Object.entries(style)) {
      if (lanes.get(lane)?.[name] !== value) {
        lane.style.setProperty(name, value)
      }
    }
    lanes.set(lane, style)
  }
}

/**
 * Marks the swimlanes of the board. The epic row sticks to the top of the board and the column headers stick right
 * under it, so the epic stays in sight and the lane scrolls away with both. A lane whose column headers are not found is
 * left alone. Reads the layout of every lane before the first write, so the browser lays the board out once.
 */
export function stickLaneHeaders(root: ParentNode = document): void {
  const parts = [...root.querySelectorAll('[data-board-row]')].map(partsOf).filter((found) => found !== null)

  show(parts, parts.map(laneStyle))
}

/** Takes the marks off, so the board looks as Jira drew it. */
export function unstickLaneHeaders(): void {
  show([], [])
}
