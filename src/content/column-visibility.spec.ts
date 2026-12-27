import { createColumnVisibility } from 'content/column-visibility'

const column = (index: number, name?: string): string =>
  `<div>${name ? `<div role="heading" aria-level="4">${name}</div>` : ''}<div data-board-column-index="${index}"></div></div>`

function setup(stored?: string[]) {
  const save = vi.fn()
  const visibility = createColumnVisibility({ stored: () => stored, save })

  visibility.read(document)

  return { visibility, save }
}

describe('createColumnVisibility', () => {
  beforeEach(() => {
    // Two swimlanes repeat the columns.
    const lane = `<section>${column(0, 'To Do')}${column(1, 'Doing')}${column(2, 'Done')}</section>`

    document.body.innerHTML = lane + lane
  })

  it('lists each column once in board order, and hides only the last one at first', () => {
    expect(setup().visibility.columns()).toEqual([
      { index: 0, name: 'To Do', hidden: false },
      { index: 1, name: 'Doing', hidden: false },
      { index: 2, name: 'Done', hidden: true },
    ])
  })

  it('follows the stored choice, also when it is empty', () => {
    expect(setup([]).visibility.hides('2')).toBe(false)

    const { visibility } = setup(['Doing'])

    expect([visibility.hides('1'), visibility.hides('2'), visibility.hides(null)]).toEqual([true, false, false])
  })

  it('adds and removes one column, and keeps a stored column that the page does not show now', () => {
    const { visibility, save } = setup(['Review', 'Done'])

    visibility.set(['To Do'], true)
    expect(save).toHaveBeenLastCalledWith(['Review', 'Done', 'To Do'])
    visibility.set(['Done'], false)
    expect(save).toHaveBeenLastCalledWith(['Review'])
  })

  it('starts from the default when nothing is stored', () => {
    const { visibility, save } = setup()

    visibility.set(['To Do', 'Done'], true)
    expect(save).toHaveBeenCalledWith(['To Do', 'Done'])
  })

  it('gives a column without a name its number, so the last column stays the last', () => {
    document.body.innerHTML = `<section>${column(0, 'To Do')}${column(1)}</section>`
    expect(setup().visibility.columns()).toEqual([
      { index: 0, name: 'To Do', hidden: false },
      { index: 1, name: 'Column 2', hidden: true },
    ])
  })

  it('names a column from its heading, and says nothing about one without a heading', () => {
    document.body.innerHTML = `<section>${column(0, 'Zu erledigen')}${column(1)}</section>`

    const { visibility } = setup()

    expect(['0', '1', '7', null].map(visibility.nameOf)).toEqual(['Zu erledigen', null, null, null])
  })
})
