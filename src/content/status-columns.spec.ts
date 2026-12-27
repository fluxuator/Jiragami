import { createStatusColumns } from 'content/status-columns'

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve)
  })
const CONFIG = new Map([['done', new Set(['9'])]])

function setup(load: (id: string) => Promise<Map<string, Set<string>> | null>) {
  let time = 0
  const redraw = vi.fn()
  const read = createStatusColumns({ redraw, load, now: () => time })

  return {
    redraw,
    read: (id: string | null) => read(id, [{ index: 3, name: 'Done' }]),
    pass: (ms: number) => {
      time += ms
    },
  }
}

describe('createStatusColumns', () => {
  it('asks once per board, and draws again when the answer comes', async () => {
    const load = vi.fn(() => Promise.resolve(CONFIG))
    const { read, redraw } = setup(load)

    expect(read('1')).toBeUndefined()
    expect(read('1')).toBeUndefined()
    await settle()
    expect(redraw).toHaveBeenCalledTimes(1)
    expect(read('1')?.get('9')).toEqual({ index: 3, name: 'done' })
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('ignores the answer for a board that the user left', async () => {
    const { read, redraw } = setup(() => Promise.resolve(CONFIG))

    read('1')
    read(null)
    await settle()
    expect(redraw).not.toHaveBeenCalled()
    expect(read(null)).toBeUndefined()
  })

  it('asks again after a failure, but only after a pause', async () => {
    const load = vi.fn(() => Promise.resolve(CONFIG)).mockResolvedValueOnce(null as never)
    const { read, pass } = setup(load)

    read('1')
    await settle()
    read('1')
    expect(load).toHaveBeenCalledTimes(1)
    pass(60_000)
    read('1')
    await settle()
    expect(read('1')?.get('9')?.index).toBe(3)
  })
})
