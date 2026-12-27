import { fireEvent, screen, within } from '@testing-library/preact'
import { BoardMenuState, createBoardMenu } from 'content/render/board-menu'
import { ICONS } from 'content/render/icons'
import { closePopover } from 'content/render/popover'

const NAME = 'Jiragami board controls'
const state = (patch: Partial<BoardMenuState> = {}): BoardMenuState => ({
  columns: [
    { index: 0, name: 'To Do', hidden: false },
    { index: 1, name: 'Done', hidden: true },
  ],
  groups: [
    { parent: 'P-1', column: '1', keys: ['P-2', 'P-3'], loose: ['P-3'] },
    { parent: 'P-5', column: '1', keys: ['P-6'], loose: ['P-6'] },
  ],
  progress: null,
  auto: false,
  theme: 'blue',
  ...patch,
})

function setup(patch?: Partial<BoardMenuState>) {
  closePopover()
  document.body.innerHTML = '<div id="bar"><span id="a"></span><span id="more"></span></div>'

  const bar = document.getElementById('bar')!
  const onGather = vi.fn()
  const onHide = vi.fn()
  const onAuto = vi.fn()
  const menu = createBoardMenu({ onGather, onHide, onAuto })

  menu.update(bar, state(patch))

  return { bar, menu, onGather, onHide, onAuto }
}

const open = (): HTMLElement => {
  fireEvent.click(screen.getByRole('button', { name: NAME }))

  return screen.getByRole('dialog')
}

describe('createBoardMenu', () => {
  it('puts one button before the first item of the toolbar and changes nothing on a second run', () => {
    const { bar, menu } = setup()
    const before = bar.innerHTML

    menu.update(bar, state())
    expect(bar.innerHTML).toBe(before)
    expect(screen.getByRole('button', { name: NAME }).parentElement!.nextElementSibling!.id).toBe('a')
    expect(bar.firstElementChild!.contains(screen.getByRole('button', { name: NAME }))).toBe(true)

    menu.update(null, state())
    expect(screen.queryByRole('button', { name: NAME })).toBeNull()
  })

  it('opens and closes with the same button', () => {
    setup()
    open()
    fireEvent.click(screen.getByRole('button', { name: NAME }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('asks before it changes the order in Jira', () => {
    const { onGather } = setup()
    const dialog = within(open())

    fireEvent.click(dialog.getByRole('button', { name: 'Gather visible subtasks (2)' }))
    expect(onGather).not.toHaveBeenCalled()
    expect(dialog.getByText(/^Move 2 subtasks/)).toBeDefined()
    expect(document.activeElement).toBe(dialog.getByRole('button', { name: 'Cancel' }))

    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(onGather).not.toHaveBeenCalled()

    const main = dialog.getByRole('button', { name: 'Gather visible subtasks (2)' })

    expect(document.activeElement).toBe(main)
    fireEvent.click(main)
    fireEvent.click(dialog.getByRole('button', { name: 'Gather' }))
    expect(onGather).toHaveBeenCalledWith(state().groups)
  })

  it('shows the progress in the open menu, and does not start again', () => {
    const { bar, menu, onGather } = setup()
    const dialog = within(open())

    menu.update(bar, state({ progress: { current: 1, total: 2 } }))

    const main = dialog.getByRole('button', { name: 'Gathering parent 1 of 2…' })

    fireEvent.click(main)
    expect(dialog.queryByRole('button', { name: 'Cancel' })).toBeNull()
    expect(onGather).not.toHaveBeenCalled()
  })

  it('shows a checkmark and a line of text, not a button, when nothing stands away', () => {
    setup({ groups: [] })

    const dialog = within(open())

    expect(dialog.getByRole('status').textContent).toBe('All visible subtasks are gathered')
    expect(dialog.getByRole('status').querySelector('svg')).not.toBeNull()
    expect(dialog.queryByRole('button', { name: /gather/i })).toBeNull()
  })

  it('keeps the focus in the menu when the gather button goes away', () => {
    const { bar, menu } = setup()
    const dialog = within(open())

    dialog.getByRole('button', { name: 'Gather visible subtasks (2)' }).focus()
    menu.update(bar, state({ progress: { current: 1, total: 1 } }))
    menu.update(bar, state({ groups: [] }))
    expect(document.activeElement).toBe(dialog.getByRole('status'))
  })

  it('pairs each control with the icon that the cards use', () => {
    setup()

    const dialog = open()
    const paths = (name: string): string[] =>
      [...dialog.querySelectorAll(`[data-jiragami-icon="${name}"] path`)].map((path) => path.getAttribute('d')!)

    expect(paths('gather')).toEqual([...ICONS.gather])
    expect(paths('auto')).toEqual([...ICONS.gather])
    expect(paths('hide')).toEqual([...ICONS.eye, ...ICONS['eye-slash']])
  })

  it('warns once, in plain sight, that both ways change the order for the whole team', () => {
    setup()

    const dialog = within(open())
    const warning = dialog.getByText(/whole team/)

    expect(dialog.getByRole('button', { name: 'Gather visible subtasks (2)' }).getAttribute('aria-describedby')).toBe(
      warning.id
    )
    expect(dialog.getByRole('switch', { name: 'Auto-gather' }).getAttribute('aria-describedby')).toBe(warning.id)
  })

  it('has a checkbox for every column', () => {
    const { onHide } = setup()
    const group = within(within(open()).getByRole('group', { name: 'Hide gathered subtasks in' }))
    const boxes = group.getAllByRole<HTMLInputElement>('checkbox')

    expect(boxes.map((box) => box.checked)).toEqual([false, true])
    fireEvent.click(group.getByRole('checkbox', { name: 'To Do' }))
    expect(onHide).toHaveBeenCalledWith(['To Do'], true)
    fireEvent.click(group.getByRole('checkbox', { name: 'Done' }))
    expect(onHide).toHaveBeenLastCalledWith(['Done'], false)
  })

  it('checks or unchecks every column at once, only where something changes', () => {
    const { onHide } = setup()
    const dialog = within(open())

    fireEvent.click(dialog.getByRole('button', { name: 'Hide all' }))
    expect(onHide).toHaveBeenLastCalledWith(['To Do'], true)
    fireEvent.click(dialog.getByRole('button', { name: 'Show all' }))
    expect(onHide).toHaveBeenLastCalledWith(['Done'], false)
  })

  it.each([
    [true, 'Hide all', 'Show all'],
    [false, 'Show all', 'Hide all'],
  ])('turns off the action that would change nothing when hidden is %s', (hidden, off, on) => {
    const { onHide } = setup({ columns: [{ index: 0, name: 'To Do', hidden }] })
    const dialog = within(open())
    const button = dialog.getByRole('button', { name: off })

    fireEvent.click(button)
    expect(onHide).not.toHaveBeenCalled()
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(dialog.getByRole('button', { name: on }).getAttribute('aria-disabled')).toBe('false')
  })

  it('shows the Jiragami icon in the color of the settings, and the tooltip', () => {
    const { bar, menu } = setup()
    const button = screen.getByRole('button', { name: NAME })
    const blue = button.querySelector('svg')!.outerHTML

    expect(button.title).toBe(NAME)
    menu.update(bar, state({ theme: 'berry' }))
    expect(button.querySelector('svg')!.outerHTML).not.toBe(blue)
  })

  it('offers to gather with a count on the button', () => {
    const { bar, menu } = setup()
    const button = screen.getByRole('button', { name: NAME })

    expect(button.textContent).toBe('2')
    expect(button.getAttribute('aria-description')).toBe('2 subtasks to gather')
    menu.update(bar, state({ groups: [] }))
    expect(button.textContent).toBe('')
  })

  it('comes back after Jira drew the toolbar again', () => {
    const { bar, menu } = setup()

    bar.innerHTML = '<span id="b"></span>'
    menu.update(bar, state())
    expect(screen.getAllByRole('button', { name: NAME })).toHaveLength(1)
  })

  it('has a switch for the automatic gather, off at first', () => {
    const { onAuto } = setup()
    const auto = within(open()).getByRole<HTMLInputElement>('switch', { name: 'Auto-gather' })

    expect(auto.checked).toBe(false)
    expect(within(screen.getByRole('dialog')).getByText('Experimental')).toBeDefined()
    fireEvent.click(auto)
    expect(onAuto).toHaveBeenCalledWith(true)
  })
})
