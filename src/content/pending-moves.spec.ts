import { createPendingMoves } from 'content/pending-moves'

describe('pending moves', () => {
  it('places a moved card in its new column until Jira draws it there', () => {
    const pending = createPendingMoves(() => 0)

    pending.add(['A-2'], { column: '1', lane: 0 })

    expect(pending.placeOf('A-2', { column: '3', lane: 0 })).toEqual({ column: '1', lane: 0 })
    // Jira drew the card in the new column: the override is no longer needed.
    expect(pending.placeOf('A-2', { column: '1', lane: 0 })).toEqual({ column: '1', lane: 0 })
    expect(pending.placeOf('A-2', { column: '3', lane: 0 })).toEqual({ column: '3', lane: 0 })
  })

  it('forgets an override after some minutes', () => {
    let time = 0
    const pending = createPendingMoves(() => time)

    pending.add(['A-2'], { column: '1', lane: 0 })
    time += 10 * 60_000 + 1

    expect(pending.placeOf('A-2', { column: '3', lane: 0 })).toEqual({ column: '3', lane: 0 })
  })

  it('leaves other cards alone', () => {
    const pending = createPendingMoves(() => 0)

    expect(pending.placeOf('A-9', { column: '2', lane: null })).toEqual({ column: '2', lane: null })
  })
})
