import { planGather } from 'content/rank-plan'

describe('planGather', () => {
  it('places each subtask right after the one before it, starting at the parent, and keeps their order', () => {
    expect(planGather('AB-6', ['AB-1', 'AB-12', 'AB-9'])).toEqual([
      { key: 'AB-1', after: 'AB-6' },
      { key: 'AB-12', after: 'AB-1' },
      { key: 'AB-9', after: 'AB-12' },
    ])
  })

  it('returns no steps for no subtasks', () => {
    expect(planGather('AB-6', [])).toEqual([])
  })

  it('skips the parent itself and repeated keys', () => {
    expect(planGather('AB-6', ['AB-6', 'AB-1', 'AB-1'])).toEqual([{ key: 'AB-1', after: 'AB-6' }])
  })
})
