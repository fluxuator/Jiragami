import { ADAPTERS, detectAdapter } from 'content/adapters'
import { board202612 } from 'content/adapters/board-2026-12'
import { boardRoles } from 'content/adapters/board-roles'
import { genericLinks } from 'content/adapters/generic-links'
import { BoardAdapter, columnNameOf } from 'content/adapters/types'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const fixture = (name: string): string => readFileSync(join(import.meta.dirname, '../__fixtures__', name), 'utf8')
const BOARD_PATH = '/jira/software/projects/DEMO/boards/268'
const WRAPPER = 'board-wrapper-build-100300.html'
const KEYS = [
  'DEMO-3978',
  'DEMO-4017',
  'DEMO-4023',
  'DEMO-4006',
  'DEMO-4008',
  'DEMO-4018',
  'DEMO-4007',
  'DEMO-4009',
  'DEMO-4019',
]

beforeEach(() => {
  window.history.pushState({}, '', BOARD_PATH)
})

const each = (adapters: BoardAdapter[]): (readonly [string, BoardAdapter])[] =>
  adapters.map((adapter) => [adapter.id, adapter] as const)

describe.each(each([boardRoles, board202612, genericLinks]))('%s on the saved board', (_id, adapter) => {
  beforeEach(() => {
    document.body.innerHTML = fixture(WRAPPER)
  })

  it('finds the cards and their keys in Jira order', () => {
    expect(adapter.cards(document).map((card) => adapter.keyOf(card))).toEqual(KEYS)
  })

  it('reads the column and the swimlane from the layout', () => {
    const places = adapter.cards(document).map((card) => adapter.placeOf(card))

    // DEMO-3978 is in FOR REVIEW (index 2), all others are in Done (index 3). All are in one swimlane.
    expect(places.map(({ column }) => column)).toEqual(['2', '3', '3', '3', '3', '3', '3', '3', '3'])
    expect(new Set(places.map(({ lane }) => lane)).size).toBe(1)
    expect(places[0]?.lane).not.toBeNull()
  })

  it('reads the Parent field', () => {
    const hints = adapter.cards(document).map((card) => adapter.parentHint(card))

    expect(hints.slice(0, 4)).toEqual(['DEMO-7', 'DEMO-4023', 'DEMO-7', 'DEMO-7'])
  })

  it('hides the list item that holds the card', () => {
    const card = adapter.cards(document)[0] as HTMLElement

    expect(adapter.hostOf(card).getAttribute('role')).toBe('listitem')
  })

  it('finds the summary element by the summary from Jira', () => {
    const card = adapter.cards(document)[0] as HTMLElement
    const known = '[WEB,API,APP,CLI:BE] Replace the tracing library with an own module'

    expect(adapter.summaryOf(card, 'DEMO-3978', known)?.textContent).toBe(known)
  })
})

describe('board-roles', () => {
  it('finds the cards by the list roles and the column layout, without test ids', () => {
    document.body.innerHTML = fixture(WRAPPER).replaceAll('board.content.cell.card', 'renamed')

    expect(boardRoles.cards(document).map((card) => boardRoles.keyOf(card))).toEqual(KEYS)
  })

  it('ignores list items that are not a card in a column', () => {
    document.body.innerHTML = '<ul role="list"><li role="listitem"><a href="/browse/DEMO-9">DEMO-9</a></li></ul>'

    expect(boardRoles.cards(document)).toHaveLength(0)
  })
})

describe('board-2026-12', () => {
  it('finds the summary from the card link, before Jira has answered', () => {
    document.body.innerHTML = fixture(WRAPPER)

    const card = board202612.cards(document)[0] as HTMLElement

    expect(board202612.summaryOf(card, 'DEMO-3978', null)?.textContent).toBe(
      '[WEB,API,APP,CLI:BE] Replace the tracing library with an own module'
    )
  })

  it('knows no column for cards without the board layout (the older sample)', () => {
    document.body.innerHTML = fixture('board-build-100300.html')

    expect(board202612.cards(document).map((card) => board202612.placeOf(card).column)).toEqual([null, null, null])
  })
})

describe('detectAdapter', () => {
  // A markup with new test ids and without the list roles: only the generic fallback can still find the cards.
  const renamed = (): string =>
    fixture(WRAPPER)
      .replaceAll('board.content.cell.card', 'board.layout.v2.work-item-tile')
      .replaceAll('role="listitem"', 'role="none"')
      .replaceAll('role="list"', 'role="none"')

  it('prefers the role-based adapter over the test id adapter and the fallback', () => {
    document.body.innerHTML = fixture(WRAPPER)

    expect(detectAdapter(document)?.adapter.id).toBe('board-roles')
  })

  it('uses the test id adapter when the list roles are gone but the test ids stay', () => {
    document.body.innerHTML = fixture(WRAPPER).replaceAll('role="listitem"', 'role="none"')

    expect(boardRoles.cards(document)).toHaveLength(0)
    expect(detectAdapter(document)?.adapter.id).toBe('board-2026-12')
  })

  it('falls back to the generic adapter when Jira renames its test ids', () => {
    document.body.innerHTML = renamed()

    expect(boardRoles.cards(document)).toHaveLength(0)
    expect(board202612.cards(document)).toHaveLength(0)
    expect(detectAdapter(document)?.adapter.id).toBe('generic-links')
    expect(detectAdapter(document)?.cards).toHaveLength(KEYS.length)
  })

  it('does not use the broad fallback outside a board page', () => {
    document.body.innerHTML = renamed()
    window.history.pushState({}, '', '/browse/DEMO-1')

    expect(detectAdapter(document)).toBeNull()
  })

  it('returns null when the page has no ticket cards', () => {
    document.body.innerHTML = '<div data-testid="some.card">no ticket here</div>'

    expect(detectAdapter(document)).toBeNull()
  })

  it('lists the exact adapter before the fallback and records when each was verified', () => {
    expect(ADAPTERS.map((adapter) => adapter.id)).toEqual(['board-roles', 'board-2026-12', 'generic-links'])
    for (const adapter of ADAPTERS) {
      expect(adapter.verified.build).toBeGreaterThan(0)
      expect(adapter.verified.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})

describe('columnNameOf', () => {
  it('reads the column name from the card actions button of the card', () => {
    document.body.innerHTML = fixture(WRAPPER)

    const [first, second] = board202612.cards(document)

    expect(columnNameOf(first as HTMLElement)).toBe('FOR REVIEW')
    expect(columnNameOf(second as HTMLElement)).toBe('Done')
  })

  it('returns null when the card does not say it', () => {
    document.body.innerHTML = '<div id="c"><button>Edit</button></div>'

    expect(columnNameOf(document.getElementById('c') as HTMLElement)).toBeNull()
  })
})
