import { screen, within } from '@testing-library/preact'
import { closePopover } from 'content/render/popover'
import { openStatusPopover } from 'content/render/transition-menu'
import { Transition } from 'content/transitions'

const transition = (
  id: string,
  to: string,
  category: NonNullable<Transition['to']>['category'],
  available = true
): Transition => ({
  id,
  name: `Move to ${to}`,
  available,
  requiredFields: [],
  to: { id: `status-${id}`, name: to, category, color: null },
})

function setUpCard(): { card: HTMLElement; anchor: HTMLButtonElement } {
  const card = document.createElement('li')
  const anchor = document.createElement('button')

  card.setAttribute('role', 'listitem')
  anchor.dataset.jiragamiAnchor = 'status|FAMT-1'
  card.append(anchor)
  document.body.append(card)

  return { card, anchor }
}

describe(openStatusPopover, () => {
  beforeEach(() => {
    closePopover()
    document.body.replaceChildren()
  })

  it('shows the choices in a popover and leaves the card as it is', async () => {
    const { card, anchor } = setUpCard()
    const actions = { load: vi.fn(() => Promise.resolve([transition('11', 'In Review', 'progress')])), apply: vi.fn() }

    openStatusPopover({ anchor, issueKey: 'FAMT-1', actions, onSuccess: vi.fn() })

    expect(await screen.findByRole('button', { name: 'In Review' })).toBeDefined()
    expect(card.children).toHaveLength(1)
    expect(card.contains(screen.getByRole('button', { name: 'In Review' }))).toBe(false)
  })

  it('names each choice by its Jira status, ordered by category, and hides blocked transitions', async () => {
    const { anchor } = setUpCard()
    const actions = {
      load: vi.fn(() =>
        Promise.resolve([
          transition('1', 'In Progress', 'progress'),
          transition('2', 'Done', 'done'),
          transition('3', 'In Review', 'progress'),
          transition('4', 'To Do', 'todo'),
          transition('5', 'Waiting', 'progress', false),
        ])
      ),
      apply: vi.fn(),
    }

    openStatusPopover({ anchor, issueKey: 'FAMT-1', actions, onSuccess: vi.fn() })

    const menu = await screen.findByRole('dialog', { name: 'Change status for FAMT-1' })

    await within(menu).findByRole('button', { name: 'To Do' })
    expect(
      within(menu)
        .getAllByRole('button')
        .map((item) => item.textContent)
    ).toEqual(['To Do', 'In Progress', 'In Review', 'Done'])
  })
})
