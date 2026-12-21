import { isPageStateMessage } from 'shared/page-state'

describe('isPageStateMessage', () => {
  it('accepts a page state message', () => {
    expect(isPageStateMessage({ type: 'jiragami:page-state', found: true, reducedMotion: false })).toBe(true)
  })

  it.each([
    null,
    'x',
    {},
    { type: 'other', found: true, reducedMotion: false },
    { type: 'jiragami:page-state', found: 'yes', reducedMotion: false },
    { type: 'jiragami:page-state', found: true },
  ])('rejects %j', (value) => {
    expect(isPageStateMessage(value)).toBe(false)
  })
})
