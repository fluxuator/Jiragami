import { screen } from '@testing-library/preact'
import { createGatherAll, LooseGroup } from 'content/gather-all'
import { JiraError } from 'content/jira-request'
import { MoveResult } from 'content/transitions'

const GROUPS: LooseGroup[] = [
  { parent: 'P-1', column: '1', keys: ['P-2', 'P-3'], loose: ['P-3'] },
  { parent: 'P-5', column: '1', keys: ['P-6'], loose: ['P-6'] },
]
const ok = (_parent: string, keys: string[]): Promise<MoveResult[]> =>
  Promise.resolve(keys.map((key) => ({ key, ok: true })))

beforeEach(() => document.body.replaceChildren())

describe('createGatherAll', () => {
  it('gathers one parent after the other and counts only the loose subtasks', async () => {
    const seen: unknown[] = []
    const gather = vi.fn(ok)
    const all = createGatherAll({ gather, redraw: () => seen.push(all.progress()) })

    await all.start(GROUPS)

    expect(gather.mock.calls).toEqual([
      ['P-1', ['P-2', 'P-3'], ['P-3']],
      ['P-5', ['P-6'], ['P-6']],
    ])
    expect(seen).toEqual([{ current: 1, total: 2 }, { current: 2, total: 2 }, null])
    expect(screen.getByText('2 subtasks moved under 2 parents.')).toBeDefined()
  })

  it('says nothing about a success when it is quiet, but does about a failure', async () => {
    const refused = new JiraError('permission', 'Not allowed.')

    expect(await createGatherAll({ gather: ok, redraw: vi.fn() }).start(GROUPS, { quiet: true })).toBeUndefined()
    expect(document.body.textContent).toBe('')

    const gather = vi.fn((_parent: string, keys: string[]) =>
      Promise.resolve(keys.map((key) => ({ key, ok: false, error: refused })))
    )

    expect(await createGatherAll({ gather, redraw: vi.fn() }).start(GROUPS, { quiet: true })).toBe(refused)
    expect(screen.getByText(/Not allowed/)).toBeDefined()
  })

  it('ignores a second start while it runs', async () => {
    const gather = vi.fn(ok)
    const all = createGatherAll({ gather, redraw: vi.fn() })

    await Promise.all([all.start(GROUPS), all.start(GROUPS)])
    expect(gather).toHaveBeenCalledTimes(2)
  })

  it('goes on after a refused subtask, and says how many moved', async () => {
    const refused = new JiraError('server', 'Jira said no.')
    const gather = vi.fn((parent: string, keys: string[]) =>
      parent === 'P-1' ? Promise.resolve(keys.map((key) => ({ key, ok: false, error: refused }))) : ok(parent, keys)
    )

    await createGatherAll({ gather, redraw: vi.fn() }).start(GROUPS)

    expect(gather).toHaveBeenCalledTimes(2)
    expect(screen.getByText('1 of 2 subtasks moved. Jira said no.')).toBeDefined()
  })

  it.each(['session', 'rate-limit', 'network'] as const)('sends nothing more after a %s failure', async (kind) => {
    const expired = new JiraError(kind, 'Sign in again.')
    const gather = vi.fn((_parent: string, keys: string[]) =>
      Promise.resolve(keys.map((key) => ({ key, ok: false, error: expired })))
    )

    await createGatherAll({ gather, redraw: vi.fn() }).start(GROUPS)

    expect(gather).toHaveBeenCalledTimes(1)
    expect(screen.getByText('0 of 2 subtasks moved. Sign in again.')).toBeDefined()
  })
})
