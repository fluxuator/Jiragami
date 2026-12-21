import { fold, unfold } from 'content/fold'

function table(): void {
  document.body.innerHTML = `<table><tbody>
    <tr data-testid="native-issue-table.ui.issue-row" id="r1"><td data-testid="x.issue-key"><a href="/browse/ABC-1">ABC-1</a></td><td data-testid="x.parent"></td></tr>
    <tr data-testid="native-issue-table.ui.issue-row" id="r2"><td data-testid="x.issue-key"><a href="/browse/ABC-2">ABC-2</a></td><td data-testid="x.parent"><a href="/browse/ABC-1">ABC-1</a></td></tr>
    <tr data-testid="native-issue-table.ui.issue-row" id="r3"><td data-testid="x.issue-key"><a href="/browse/ABC-3">ABC-3</a></td><td data-testid="x.parent"></td></tr>
  </tbody></table>`
}

const row = (id: string): HTMLElement => document.getElementById(id) as HTMLElement

describe('fold', () => {
  beforeEach(table)

  it('hides sub-tickets of a parent when folded by default', () => {
    fold({ collapseByDefault: true })

    expect(row('r2').hasAttribute('data-jiragami-hidden')).toBe(true)
    expect(row('r2').getAttribute('data-jiragami-depth')).toBe('1')
    expect(row('r3').hasAttribute('data-jiragami-depth')).toBe(false)
  })

  it('shows sub-tickets when not folded by default, indented', () => {
    fold({ collapseByDefault: false })

    expect(row('r2').hasAttribute('data-jiragami-hidden')).toBe(false)
    expect(row('r2').getAttribute('data-jiragami-depth')).toBe('1')
  })

  it('toggles with the button and is safe to run twice', () => {
    fold({ collapseByDefault: true })
    fold({ collapseByDefault: true })

    const toggles = document.querySelectorAll<HTMLButtonElement>('.jiragami-toggle')

    expect(toggles).toHaveLength(1)
    toggles[0]?.click()
    expect(row('r2').hasAttribute('data-jiragami-hidden')).toBe(false)
  })

  it('removes everything on unfold', () => {
    fold({ collapseByDefault: true })
    unfold()

    expect(document.querySelector('[data-jiragami-depth], .jiragami-toggle, #jiragami-style')).toBeNull()
  })
})
