import { placeRows, Row } from 'content/tree'

const row = (key: string, parentKey: string | null = null): Row<string> => ({ element: key, key, parentKey })

describe('placeRows', () => {
  it('keeps flat tickets top-level', () => {
    const placed = placeRows([row('A-1'), row('A-2')])

    expect(placed.map(({ depth, hasChildren }) => [depth, hasChildren])).toEqual([
      [0, false],
      [0, false],
    ])
  })

  it('nests a sub-ticket and marks its parent', () => {
    const [parent, child] = placeRows([row('A-1'), row('A-2', 'A-1')])

    expect(parent).toMatchObject({ depth: 0, hasChildren: true })
    expect(child).toMatchObject({ depth: 1, ancestors: ['A-1'], hasChildren: false })
  })

  it('handles several levels', () => {
    const placed = placeRows([row('A-1'), row('A-2', 'A-1'), row('A-3', 'A-2')])

    expect(placed[2]).toMatchObject({ depth: 2, ancestors: ['A-2', 'A-1'] })
  })

  it('does not nest a row whose parent is not on the page', () => {
    expect(placeRows([row('A-2', 'A-1')])[0]).toMatchObject({ depth: 0, ancestors: [] })
  })

  it('survives a cycle', () => {
    expect(() => placeRows([row('A-1', 'A-2'), row('A-2', 'A-1')])).not.toThrow()
  })
})
