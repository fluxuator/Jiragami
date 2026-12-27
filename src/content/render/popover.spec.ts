import { closePopover, openPopover, Popover, repositionPopover } from 'content/render/popover'
import { showToast } from 'content/render/toast'

function anchorAt(rect: Partial<DOMRect>): HTMLButtonElement {
  const anchor = document.createElement('button')

  anchor.dataset.jiragamiAnchor = 'P-1|1'
  anchor.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, ...rect }) as DOMRect
  document.body.append(anchor)

  return anchor
}

function content(): HTMLElement {
  const list = document.createElement('div')

  for (const name of ['one', 'two', 'three']) {
    const link = document.createElement('a')

    link.href = `#${name}`
    link.textContent = name
    link.dataset.jiragamiNav = ''
    list.append(link)
  }

  return list
}

const key = (target: Element, name: string): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
}

beforeEach(() => {
  closePopover()
  document.body.replaceChildren()
  Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true })
})

describe(openPopover, () => {
  it('opens under its anchor as a labeled dialog and focuses the first item', () => {
    const anchor = anchorAt({ left: 20, bottom: 40, top: 20 })
    const popover = openPopover({ anchor, label: '2 subtasks in To Do', content: content() })

    expect(popover.root.getAttribute('role')).toBe('dialog')
    expect(popover.root.getAttribute('aria-label')).toBe('2 subtasks in To Do')
    expect(popover.root.style.top).toBe('44px')
    expect(popover.root.style.left).toBe('20px')
    expect(anchor.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toBe('one')
  })

  it('stays inside the viewport', () => {
    const anchor = anchorAt({ left: 390, bottom: 290, top: 270 })
    const popover = openPopover({ anchor, label: 'x', content: content() })

    Object.defineProperty(popover.root, 'offsetWidth', { value: 200 })
    Object.defineProperty(popover.root, 'offsetHeight', { value: 120 })
    popover.reposition()

    expect(popover.root.style.left).toBe('192px')
    expect(popover.root.style.top).toBe('146px')
  })

  it('moves between items with the arrow keys, Home and End', () => {
    const popover = openPopover({ anchor: anchorAt({}), label: 'x', content: content() })

    key(popover.root, 'ArrowDown')
    expect(document.activeElement?.textContent).toBe('two')
    key(popover.root, 'End')
    expect(document.activeElement?.textContent).toBe('three')
    key(popover.root, 'ArrowDown')
    expect(document.activeElement?.textContent).toBe('one')
    key(popover.root, 'ArrowUp')
    expect(document.activeElement?.textContent).toBe('three')
  })

  it('closes on Escape and gives the focus back to its anchor', () => {
    const anchor = anchorAt({})
    const popover = openPopover({ anchor, label: 'x', content: content() })

    key(popover.root, 'Escape')

    expect(popover.root.isConnected).toBe(false)
    expect(document.activeElement).toBe(anchor)
    expect(anchor.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes on a click outside, but not on a click inside', () => {
    const popover = openPopover({ anchor: anchorAt({}), label: 'x', content: content() })

    popover.root.querySelector('a')?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(popover.root.isConnected).toBe(true)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(popover.root.isConnected).toBe(false)
  })

  it('keeps keys and clicks inside away from Jira, so its shortcuts and cards do not react', () => {
    const jira = vi.fn()
    const popover = openPopover({ anchor: anchorAt({}), label: 'x', content: content() })

    document.addEventListener('keydown', jira)
    document.addEventListener('click', jira)
    key(popover.root.querySelector('a') as Element, 'c')
    popover.root.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    document.removeEventListener('keydown', jira)
    document.removeEventListener('click', jira)

    expect(jira).not.toHaveBeenCalled()
  })

  it('shows one popover at a time', () => {
    const first = openPopover({ anchor: anchorAt({}), label: 'a', content: content() })
    const second = openPopover({ anchor: anchorAt({}), label: 'b', content: content() })

    expect(first.root.isConnected).toBe(false)
    expect(second.root.isConnected).toBe(true)
  })

  it('follows its anchor when Jira draws the card again, and closes when the anchor is gone', () => {
    const anchor = anchorAt({ left: 10, bottom: 10 })
    const popover = openPopover({ anchor, label: 'x', content: content() })

    anchor.remove()
    anchorAt({ left: 50, bottom: 60 })
    popover.reposition()
    expect(popover.root.style.left).toBe('50px')
    document.querySelector('[data-jiragami-anchor]')?.remove()
    popover.reposition()
    expect(popover.root.isConnected).toBe(false)
  })

  it('stays open while it is busy, also when its anchor is gone', () => {
    const anchor = anchorAt({})
    const popover = openPopover({ anchor, label: 'x', content: content() })

    popover.busy = true
    anchor.remove()
    popover.reposition()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))

    expect(popover.root.isConnected).toBe(true)
  })
})

describe(showToast, () => {
  it('shows one polite status message, and removes it after some seconds', () => {
    vi.useFakeTimers()
    showToast('4 subtasks moved to In Progress.')
    showToast('3 of 4 subtasks moved. 1 could not be updated.', 'warning')

    const toasts = document.querySelectorAll('.toast')

    expect(toasts).toHaveLength(1)
    expect(toasts[0]?.getAttribute('role')).toBe('status')
    expect(toasts[0]?.textContent).toContain('3 of 4 subtasks moved.')
    vi.advanceTimersByTime(10_000)
    expect(document.querySelector('.toast')).toBeNull()
    vi.useRealTimers()
  })
})

describe('popover width', () => {
  it('is as wide as the parent card when the anchor sits in a card', () => {
    const card = document.createElement('div')

    card.setAttribute('role', 'listitem')
    card.getBoundingClientRect = () => ({ left: 40, top: 0, right: 440, bottom: 0, width: 400, height: 0 }) as DOMRect

    const anchor = anchorAt({ left: 60, top: 10, bottom: 30, width: 200, height: 20 })

    card.append(anchor)
    document.body.append(card)

    const popover = openPopover({ anchor, label: 'Subtasks', content: content() })

    expect(popover.root.style.width).toBe('400px')
    closePopover()
  })

  it('opens below the parent card, not over it, with a gap of 6 px', () => {
    const card = document.createElement('div')

    card.setAttribute('role', 'listitem')
    card.getBoundingClientRect = () =>
      ({ left: 40, top: 0, right: 440, bottom: 200, width: 400, height: 200 }) as DOMRect

    const anchor = anchorAt({ left: 60, top: 150, bottom: 170, width: 200, height: 20 })

    card.append(anchor)
    document.body.append(card)

    const popover = openPopover({ anchor, label: 'Subtasks', content: content() })

    expect(popover.root.style.top).toBe('206px')
    closePopover()
  })

  it('flips to right above the subtask row, not above the whole card, so it stays next to the button', () => {
    const card = document.createElement('div')
    const row = document.createElement('div')

    card.setAttribute('role', 'listitem')
    card.getBoundingClientRect = () =>
      ({ left: 40, top: 100, right: 440, bottom: 290, width: 400, height: 190 }) as DOMRect
    row.dataset.jiragamiParent = 'P-1'
    row.getBoundingClientRect = () => ({ left: 40, top: 250, right: 440, bottom: 290 }) as DOMRect

    const anchor = anchorAt({ left: 60, top: 260, bottom: 280, width: 200, height: 20 })

    row.append(anchor)
    card.append(row)
    document.body.append(card)

    const popover = openPopover({ anchor, label: 'Subtasks', content: content() })

    Object.defineProperty(popover.root, 'offsetHeight', { value: 100 })
    popover.reposition()
    expect(popover.root.style.top).toBe('144px')
    closePopover()
  })

  it('keeps its own width when the anchor is not in a card', () => {
    const anchor = anchorAt({ left: 0, top: 0, bottom: 10, width: 10, height: 10 })
    const popover = openPopover({ anchor, label: 'Subtasks', content: content() })

    expect(popover.root.style.width).toBe('')
    closePopover()
  })
})

describe('a popover opened from inside a popover', () => {
  function openBoth(): { parent: Popover; child: Popover; trigger: HTMLElement } {
    const anchor = anchorAt({ left: 20, bottom: 40, top: 20 })
    const list = content()
    const trigger = document.createElement('button')

    trigger.dataset.jiragamiAnchor = 'status|P-2'
    list.append(trigger)

    const parent = openPopover({ anchor, label: 'Subtasks', content: list })
    const child = openPopover({ anchor: trigger, label: 'Statuses', content: content() })

    return { parent, child, trigger }
  }

  const press = (node: Node): boolean => node.dispatchEvent(new Event('pointerdown', { bubbles: true }))

  it('keeps the parent open, also for a press inside the child', () => {
    const { parent, child } = openBoth()

    press(child.root.querySelector('a')!)

    expect(parent.root.isConnected).toBe(true)
    expect(child.root.isConnected).toBe(true)
  })

  it('closes only itself on Escape and on a press in the parent', () => {
    const { parent, child, trigger } = openBoth()

    child.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

    expect(child.root.isConnected).toBe(false)
    expect(parent.root.isConnected).toBe(true)
    expect(document.activeElement).toBe(trigger)

    const next = openPopover({ anchor: trigger, label: 'Statuses', content: content() })

    press(parent.root)

    expect(next.root.isConnected).toBe(false)
    expect(parent.root.isConnected).toBe(true)
  })

  it('closes with the parent', () => {
    const { parent, child } = openBoth()

    closePopover()

    expect(parent.root.isConnected).toBe(false)
    expect(child.root.isConnected).toBe(false)
  })

  it('stays with its parent while it saves', () => {
    const { parent, child } = openBoth()

    child.busy = true
    press(document.body)
    repositionPopover()

    expect(parent.root.isConnected).toBe(true)
    expect(child.root.isConnected).toBe(true)
  })
})
