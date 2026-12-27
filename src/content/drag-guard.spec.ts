import { createDragGuard } from 'content/drag-guard'

describe('native board drag', () => {
  it('defers redraw until a Jira card drag ends, including when Jira detaches the source', () => {
    document.body.innerHTML = '<div data-board-column-index="0"><a data-board-card-link draggable="true"></a></div>'

    const source = document.querySelector<HTMLAnchorElement>('[data-board-card-link]')!
    const resume = vi.fn()
    const guard = createDragGuard(resume)
    const start = new Event('dragstart', { bubbles: true, cancelable: true })

    source.dispatchEvent(start)
    expect(start.defaultPrevented).toBe(false)
    expect(guard.active()).toBe(true)
    source.remove()
    source.dispatchEvent(new Event('dragend'))
    expect(guard.active()).toBe(false)
    expect(resume).toHaveBeenCalledOnce()
    guard.dispose()
  })

  it('ignores unrelated drag operations', () => {
    const resume = vi.fn()
    const guard = createDragGuard(resume)

    document.body.dispatchEvent(new Event('dragstart', { bubbles: true }))
    expect(guard.active()).toBe(false)
    guard.dispose()
  })

  it('resumes when Jira cancels dragstart', async () => {
    document.body.innerHTML = '<div data-board-column-index="0"><a data-board-card-link draggable="true"></a></div>'

    const source = document.querySelector<HTMLAnchorElement>('[data-board-card-link]')!
    const resume = vi.fn()
    const guard = createDragGuard(resume)

    source.addEventListener('dragstart', (event) => event.preventDefault(), { once: true })
    source.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
    await Promise.resolve()
    expect(guard.active()).toBe(false)
    expect(resume).toHaveBeenCalledOnce()
    guard.dispose()
  })

  it('tells when a card drag starts, after the browser has taken its drag image', async () => {
    document.body.innerHTML = '<div data-board-column-index="0"><a data-board-card-link draggable="true"></a></div>'

    const source = document.querySelector<HTMLAnchorElement>('[data-board-card-link]')!
    const started = vi.fn()
    const guard = createDragGuard(vi.fn(), started)

    source.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
    expect(started).not.toHaveBeenCalled()
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    expect(started).toHaveBeenCalledOnce()
    guard.dispose()
  })
})
