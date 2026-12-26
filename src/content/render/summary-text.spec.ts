import { ParentGroup } from 'content/grouping'
import { countText, shortKey } from 'content/render/summary-text'

const group = (patch: Partial<ParentGroup> = {}): ParentGroup => ({
  key: 'A-1',
  grouped: [
    { key: 'A-2', depth: 1, samePlace: true },
    { key: 'A-3', depth: 1, samePlace: true },
    { key: 'A-4', depth: 1, samePlace: true },
  ],
  total: 5,
  others: [],
  complete: true,
  counts: { done: 2, progress: 1, todo: 2 },
  elsewhere: 2,
  offBoard: 0,
  offBoardKeys: [],
  ...patch,
})

describe('countText', () => {
  it('names the total, with the singular for one', () => {
    expect(countText(group())).toBe('5 subtasks')
    expect(countText(group({ total: 1 }))).toBe('1 subtask')
  })

  it('never shows an incomplete total as complete', () => {
    expect(countText(group({ complete: false }))).toBe('5+ subtasks')
    expect(countText(group({ total: 1, complete: false }))).toBe('1+ subtasks')
  })
})

describe('shortKey', () => {
  it('drops the project of the parent and keeps other projects', () => {
    expect(shortKey('DEMO-3981', 'DEMO-3978')).toBe('3981')
    expect(shortKey('OPS-12', 'DEMO-3978')).toBe('OPS-12')
  })
})
