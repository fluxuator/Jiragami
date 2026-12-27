import { JiraError } from 'content/jira-request'
import { gatherUnderParent, rankAfter } from 'content/ranks'
import { Mock } from 'vitest'

/** The JSON body of the request at `index`, as the code sent it. */
const bodyAt = (request: Mock, index: number): unknown => {
  const init = request.mock.calls[index]?.[1] as RequestInit | undefined

  return JSON.parse(typeof init?.body === 'string' ? init.body : '')
}

const reply = (status: number, body?: unknown): Response =>
  new Response(body === undefined ? null : JSON.stringify(body), { status })

describe('rankAfter', () => {
  it('puts one issue after the anchor with the Jira Agile rank endpoint', async () => {
    const request = vi.fn().mockResolvedValue(reply(204))

    await rankAfter('AB-1', 'AB-6', request)

    expect(request).toHaveBeenCalledWith(
      '/rest/agile/1.0/issue/rank',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ issues: ['AB-1'], rankAfterIssue: 'AB-6' }),
      })
    )
  })

  it('reports a session that expired as a session failure', async () => {
    await expect(rankAfter('AB-1', 'AB-6', vi.fn().mockResolvedValue(reply(401)))).rejects.toMatchObject({
      kind: 'session',
    })
  })
})

describe('gatherUnderParent', () => {
  it('moves each subtask after the previous one, starting at the parent', async () => {
    const request = vi.fn().mockResolvedValue(reply(204))

    const results = await gatherUnderParent('AB-6', ['AB-1', 'AB-12'], request)

    expect(results).toEqual([
      { key: 'AB-1', ok: true },
      { key: 'AB-12', ok: true },
    ])
    expect(bodyAt(request, 1)).toEqual({
      issues: ['AB-12'],
      rankAfterIssue: 'AB-1',
    })
  })

  it('keeps the chain on the last subtask that moved when one fails', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(reply(204))
      .mockResolvedValueOnce(reply(400, { errorMessages: ['Issue is not on this board'] }))
      .mockResolvedValueOnce(reply(204))

    const results = await gatherUnderParent('AB-6', ['AB-1', 'AB-12', 'AB-9'], request)

    expect(results[1]).toMatchObject({ key: 'AB-12', ok: false })
    expect(results[1]?.error).toBeInstanceOf(JiraError)
    expect(bodyAt(request, 2)).toEqual({
      issues: ['AB-9'],
      rankAfterIssue: 'AB-1',
    })
    expect(results[2]).toEqual({ key: 'AB-9', ok: true })
  })

  it('stops after an expired session and marks the rest as not moved', async () => {
    const request = vi.fn().mockResolvedValue(reply(401))

    const results = await gatherUnderParent('AB-6', ['AB-1', 'AB-12'], request)

    expect(request).toHaveBeenCalledTimes(1)
    expect(results.every((result) => !result.ok)).toBe(true)
    expect(results[1]?.error?.kind).toBe('session')
  })

  it('waits once after a rate limit, then goes on', async () => {
    const request = vi.fn().mockResolvedValue(reply(204)).mockResolvedValueOnce(reply(429))
    const wait = vi.fn().mockResolvedValue(undefined)
    const results = await gatherUnderParent('AB-6', ['AB-1', 'AB-12'], request, wait)

    expect(results.every((result) => result.ok)).toBe(true)
    expect(wait).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('sends nothing more when the rate limit stays', async () => {
    const request = vi.fn(() => Promise.resolve(reply(429)))
    const results = await gatherUnderParent('AB-6', ['AB-1', 'AB-12'], request, () => Promise.resolve())

    expect(request).toHaveBeenCalledTimes(2)
    expect(results.map((result) => result.error?.kind)).toEqual(['rate-limit', 'rate-limit'])
  })
})
