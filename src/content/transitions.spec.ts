import { JiraError } from 'content/jira-request'
import { loadTransitions, moveAll, moveIssue } from 'content/transitions'

const reply = (status: number, body?: unknown, headers: Record<string, string> = {}): Response =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers })

const apiTransition = (id: string, to: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `To ${to}`,
  to: { id: to, name: `Status ${to}`, statusCategory: { key: 'indeterminate', colorName: 'yellow' } },
  isAvailable: true,
  ...extra,
})

describe(loadTransitions, () => {
  it('asks for the transitions of one ticket, with fields and unavailable ones, and reads them', async () => {
    const request = vi.fn().mockResolvedValue(
      reply(200, {
        transitions: [
          apiTransition('21', '3'),
          apiTransition('31', '5', {
            isAvailable: false,
            fields: {
              resolution: { required: true, hasDefaultValue: false, name: 'Resolution' },
              comment: { required: false, name: 'Comment' },
              priority: { required: true, hasDefaultValue: true, name: 'Priority' },
            },
          }),
        ],
      })
    )

    const transitions = await loadTransitions('AB-1', request)

    expect(String(request.mock.calls[0]?.[0])).toBe(
      '/rest/api/3/issue/AB-1/transitions?expand=transitions.fields&includeUnavailableTransitions=true'
    )
    expect(transitions).toEqual([
      {
        id: '21',
        name: 'To 3',
        to: { id: '3', name: 'Status 3', category: 'progress', color: 'yellow' },
        available: true,
        requiredFields: [],
      },
      {
        id: '31',
        name: 'To 5',
        to: { id: '5', name: 'Status 5', category: 'progress', color: 'yellow' },
        available: false,
        requiredFields: ['Resolution'],
      },
    ])
  })

  it('keeps named actions without a destination and drops actions without an id', async () => {
    const request = vi.fn().mockResolvedValue(
      reply(200, {
        transitions: [
          { id: '4', name: 'Request review' },
          { name: 'Invalid' },
          { id: '5', name: 'Finish', to: { name: 'Done' } },
        ],
      })
    )

    expect(await loadTransitions('AB-1', request)).toMatchObject([
      { id: '4', name: 'Request review', to: null },
      { id: '5', name: 'Finish', to: { name: 'Done', id: null } },
    ])
  })

  it('turns an expired session into a clear error', async () => {
    await expect(loadTransitions('AB-1', vi.fn().mockResolvedValue(reply(401)))).rejects.toMatchObject({
      kind: 'session',
    })
  })
})

describe(moveIssue, () => {
  it('posts the transition id and nothing else: it never writes the status field', async () => {
    const request = vi.fn().mockResolvedValue(reply(204))

    await moveIssue('AB-1', '21', request)

    const [url, init] = request.mock.calls[0] as [string, RequestInit]

    expect(url).toBe('/rest/api/3/issue/AB-1/transitions')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ transition: { id: '21' } })
  })

  it.each([
    [401, 'session'],
    [403, 'permission'],
    [404, 'missing'],
    [500, 'server'],
  ])('classifies answer %i as %s', async (status, kind) => {
    await expect(moveIssue('AB-1', '21', vi.fn().mockResolvedValue(reply(status)))).rejects.toMatchObject({ kind })
  })

  it('shows the message of a workflow validator', async () => {
    const request = vi
      .fn()
      .mockResolvedValue(
        reply(400, { errorMessages: ['Fix version is required.'], errors: { resolution: 'Resolution is required.' } })
      )

    await expect(moveIssue('AB-1', '21', request)).rejects.toMatchObject({
      kind: 'validation',
      message: 'Fix version is required. Resolution is required.',
    })
  })

  it('waits once after a rate limit and tries again', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(reply(429, undefined, { 'Retry-After': '1' }))
      .mockResolvedValueOnce(reply(204))
    const wait = vi.fn().mockResolvedValue(undefined)

    await moveIssue('AB-1', '21', request, wait)

    expect(wait).toHaveBeenCalledWith(1000)
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('gives up after a second rate limit', async () => {
    const request = vi.fn().mockImplementation(() => Promise.resolve(reply(429)))

    await expect(moveIssue('AB-1', '21', request, () => Promise.resolve())).rejects.toMatchObject({
      kind: 'rate-limit',
    })
  })

  it('reports a network failure', async () => {
    const error = await moveIssue('AB-1', '21', vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))).catch(
      (caught: unknown) => caught
    )

    expect(error).toBeInstanceOf(JiraError)
    expect(error).toMatchObject({ kind: 'network' })
  })
})

describe(moveAll, () => {
  it('moves each ticket and reports each result, also after a partial failure', async () => {
    const request = vi
      .fn()
      .mockImplementation((url: string) => Promise.resolve(url.includes('AB-2') ? reply(403) : reply(204)))

    const results = await moveAll(
      [
        { key: 'AB-1', transitionId: '21' },
        { key: 'AB-2', transitionId: '21' },
        { key: 'AB-3', transitionId: '22' },
      ],
      request
    )

    expect(results.map(({ key, ok }) => [key, ok])).toEqual([
      ['AB-1', true],
      ['AB-2', false],
      ['AB-3', true],
    ])
    expect(results[1]?.error?.kind).toBe('permission')
  })

  it('stops after an expired session: the other tickets would fail the same way', async () => {
    const request = vi.fn().mockImplementation(() => Promise.resolve(reply(401)))

    const results = await moveAll(
      [
        { key: 'AB-1', transitionId: '21' },
        { key: 'AB-2', transitionId: '21' },
        { key: 'AB-3', transitionId: '21' },
        { key: 'AB-4', transitionId: '21' },
      ],
      request
    )

    expect(results.every(({ ok, error }) => !ok && error?.kind === 'session')).toBe(true)
    expect(request.mock.calls.length).toBeLessThan(4)
  })
})
