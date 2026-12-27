import { findToolbar } from 'content/board-toolbar'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('findToolbar', () => {
  beforeEach(() => {
    document.body.innerHTML = readFileSync(join(import.meta.dirname, '__fixtures__/toolbar-2026-12.html'), 'utf8')
  })

  it('finds the icon buttons of the board, not the filters and not the site header', () => {
    expect(findToolbar(document)?.id).toBe('toolbar')
  })

  it('finds nothing without a board or without filters', () => {
    for (const input of document.querySelectorAll('main input')) {
      input.remove()
    }
    expect(findToolbar(document)).toBeNull()
    document.body.innerHTML = '<p>No board</p>'
    expect(findToolbar(document)).toBeNull()
  })
})
