import {
  COLUMN_HEADER_ATTRIBUTE,
  LANE_HEADER_ATTRIBUTE,
  stickLaneHeaders,
  unstickLaneHeaders,
} from 'content/sticky-lanes'

/** A swimlane as Jira draws it: the epic row, then a board row with a grid of columns that each start with a header. */
const lane = (epic: string, sticky = true): string =>
  `<div role="listitem" class="lane"><div class="head"><div role="heading">${epic}</div></div>` +
  '<div class="columns"><div data-board-row="0"><div class="grid"><div class="strip">' +
  `<div class="colhead" style="position: ${sticky ? 'sticky' : 'static'}">Done</div>` +
  `<div class="colhead" style="position: ${sticky ? 'sticky' : 'static'}">Review</div></div>` +
  '<div class="column"><div role="listitem">card</div></div></div></div></div></div>'

const texts = (attribute: string): string[] =>
  [...document.querySelectorAll(`[${attribute}]`)].map((element) => element.textContent)

describe('stickLaneHeaders', () => {
  afterEach(() => {
    unstickLaneHeaders()
    document.body.replaceChildren()
  })

  it('marks the epic row and the column headers of each swimlane, and not the cards', () => {
    document.body.innerHTML = `<div role="list">${lane('SHOP-1')}${lane('SHOP-2')}</div>`
    stickLaneHeaders()
    expect(texts(LANE_HEADER_ATTRIBUTE)).toEqual(['SHOP-1', 'SHOP-2'])
    expect(texts(COLUMN_HEADER_ATTRIBUTE)).toEqual(['Done', 'Review', 'Done', 'Review'])
  })

  it('leaves a lane alone when its column headers are not sticky: the epic would cover them', () => {
    document.body.innerHTML = `<div role="list">${lane('SHOP-1', false)}</div>`
    stickLaneHeaders()
    expect(texts(LANE_HEADER_ATTRIBUTE)).toEqual([])
    expect(texts(COLUMN_HEADER_ATTRIBUTE)).toEqual([])
  })

  it('marks nothing when the lane has no heading row before the columns', () => {
    document.body.innerHTML =
      '<div role="listitem"><div data-board-row="0"><div class="grid"><div><div style="position: sticky">Done</div></div></div></div></div>'
    stickLaneHeaders()
    expect(texts(LANE_HEADER_ATTRIBUTE)).toEqual([])
  })

  it('gives the lane the distances where its rows stick, runs again without change, and takes everything off', () => {
    document.body.innerHTML = `<div role="list">${lane('SHOP-1')}</div>`
    stickLaneHeaders()
    stickLaneHeaders()
    expect(texts(LANE_HEADER_ATTRIBUTE)).toEqual(['SHOP-1'])
    expect(document.querySelector<HTMLElement>('.lane')?.style.getPropertyValue('--jiragami-epic-top')).toBe('0px')
    expect(document.querySelector<HTMLElement>('.lane')?.style.getPropertyValue('--jiragami-columns-top')).toBe('0px')
    unstickLaneHeaders()
    expect(texts(LANE_HEADER_ATTRIBUTE)).toEqual([])
    expect(texts(COLUMN_HEADER_ATTRIBUTE)).toEqual([])
    expect(document.querySelector<HTMLElement>('.lane')?.style.getPropertyValue('--jiragami-epic-top')).toBe('')
    expect(document.querySelector<HTMLElement>('.lane')?.style.getPropertyValue('--jiragami-columns-top')).toBe('')
  })
})
