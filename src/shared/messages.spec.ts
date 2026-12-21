import { isPageCommand, isViewState } from 'shared/messages'

describe('isPageCommand', () => {
  it('accepts the commands of the popup', () => {
    expect(isPageCommand({ type: 'jiragami:get-view' })).toBe(true)
  })

  it('rejects other messages', () => {
    expect(isPageCommand({ type: 'other' })).toBe(false)
    expect(isPageCommand(null)).toBe(false)
  })
})

describe('isViewState', () => {
  const state = {
    found: true,
    viewKey: 'a/board/1',
    hasColumns: true,
    mode: 'column',
    chosenForView: false,
    parents: 2,
  }

  it('accepts the answer of the page', () => {
    expect(isViewState(state)).toBe(true)
  })

  it('rejects an answer with a wrong field', () => {
    expect(isViewState({ ...state, mode: 'status' })).toBe(false)
    expect(isViewState({ ...state, parents: '2' })).toBe(false)
    expect(isViewState(undefined)).toBe(false)
  })
})
