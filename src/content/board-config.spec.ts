import { boardIdOf, clearBoardConfig, columnStatuses, statusColumnPlaces } from 'content/board-config'

const config = {
  columnConfig: {
    columns: [
      { name: 'To Do', statuses: [{ id: '1' }] },
      { name: 'In Progress', statuses: [{ id: '3' }, { id: '10004' }] },
      { name: 'Done', statuses: [{ id: '9' }] },
    ],
  },
}

beforeEach(() => {
  clearBoardConfig()
})

describe('boardIdOf', () => {
  it('reads the board id from the path', () => {
    expect(boardIdOf('/jira/software/c/projects/DEMO/boards/268')).toBe('268')
    expect(boardIdOf('/jira/software/projects/DEMO/boards/268/backlog')).toBe('268')
    expect(boardIdOf('/browse/DEMO-1')).toBeNull()
  })
})

describe('columnStatuses', () => {
  it('orders filtered-out statuses using the displayed board columns', () => {
    const config = new Map([
      ['backlog', new Set(['a'])],
      ['focus', new Set(['b'])],
      ['done', new Set(['c'])],
    ])
    const places = statusColumnPlaces(
      config,
      new Map([
        ['focus', 0],
        ['done', 1],
      ])
    )

    expect(places.get('a')?.index).toBe(-1)
    expect(places.get('b')?.index).toBe(0)
    expect(places.get('c')?.index).toBe(1)
  })

  it('returns the statuses of the named column: one column can hold several statuses', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(config)))

    expect(await columnStatuses('268', 'in progress', request)).toEqual(new Set(['3', '10004']))
    expect(String(request.mock.calls[0]?.[0])).toBe('/rest/agile/1.0/board/268/configuration')
  })

  it('asks again after a failure', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(config)))

    expect(await columnStatuses('268', 'Done', request)).toBeNull()
    expect(await columnStatuses('268', 'Done', request)).toEqual(new Set(['9']))
  })

  it('asks Jira once per board', async () => {
    const request = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify(config))))

    await columnStatuses('268', 'Done', request)
    await columnStatuses('268', 'To Do', request)

    expect(request).toHaveBeenCalledTimes(1)
  })

  it('returns null when the column or the configuration is not known', async () => {
    expect(
      await columnStatuses('268', 'Review', vi.fn().mockResolvedValue(new Response(JSON.stringify(config))))
    ).toBeNull()
    clearBoardConfig()
    expect(await columnStatuses('268', 'Done', vi.fn().mockResolvedValue(new Response('', { status: 403 })))).toBeNull()
  })
})
