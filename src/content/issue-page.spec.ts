import { foldIssuePage, unfoldIssuePage } from 'content/issue-page'
import { parseTitleTagSettings } from 'shared/title-prefixes'

const settings = parseTitleTagSettings({ enabled: true })

const page = (): void => {
  document.body.innerHTML =
    '<h1>[Shared:Docs] Align the calendar screens</h1>' +
    '<table><tbody>' +
    '<tr><th><a href="/browse/DEMO-4017">DEMO-4017</a><div>[API:Docs] Align the date formats</div></th>' +
    '<td>Standard</td></tr>' +
    '<tr><th><a href="/browse/DEMO-4018">DEMO-4018</a><div>Plain title without tags</div></th><td>Standard</td></tr>' +
    '</tbody></table>'
}

afterEach(() => {
  unfoldIssuePage()
})

describe('issue page titles', () => {
  it('shows the tags of the heading and of the subtask summaries, and no others', () => {
    page()

    foldIssuePage(document, settings)

    expect(document.querySelector('h1 > .tags')).not.toBeNull()

    const rows = document.querySelectorAll('tbody tr')

    expect(rows[0]?.querySelector('.tags')).not.toBeNull()
    expect(rows[1]?.querySelector('.tags')).toBeNull()
  })

  it('loads the stylesheet, because the badges need it on the issue page', () => {
    page()

    foldIssuePage(document, settings)

    expect(document.getElementById('jiragami-style')).not.toBeNull()
  })

  it('puts the exact text back when the page is unfolded', () => {
    page()

    foldIssuePage(document, settings)
    unfoldIssuePage()

    expect(document.querySelector('h1')?.textContent).toBe('[Shared:Docs] Align the calendar screens')
    expect(document.querySelector('.tags')).toBeNull()
  })

  it('keeps the tags of a subtask summary when the page runs again', () => {
    page()

    foldIssuePage(document, settings)
    foldIssuePage(document, settings)

    expect(document.querySelector('tbody tr .tags')).not.toBeNull()
  })

  it('keeps the tags of a subtask summary when the row gets a hover icon', () => {
    page()

    foldIssuePage(document, settings)
    document.querySelector('tbody th')?.append(document.createElement('span'))
    foldIssuePage(document, settings)

    expect(document.querySelector('tbody tr .tags')).not.toBeNull()
  })

  it('is safe to run again on the same page', () => {
    page()

    foldIssuePage(document, settings)
    foldIssuePage(document, settings)

    expect(document.querySelectorAll('h1 > .tags')).toHaveLength(1)
  })
})
