import { foldIssuePage, unfoldIssuePage } from 'content/issue-page'
import { parseTitleTagSettings } from 'shared/title-prefixes'

const settings = parseTitleTagSettings({ enabled: true })

const page = (): void => {
  document.body.innerHTML =
    '<h1>[Cross-Project:Infra] Standardize CI pipelines</h1>' +
    '<table><tbody>' +
    '<tr><th><a href="/browse/SHOP-4017">SHOP-4017</a><div>[BR:Infra] Standardize environment names</div></th>' +
    '<td>Standard</td></tr>' +
    '<tr><th><a href="/browse/SHOP-4018">SHOP-4018</a><div>Plain title without tags</div></th><td>Standard</td></tr>' +
    '</tbody></table>'
}

afterEach(() => {
  unfoldIssuePage()
})

describe('issue page titles', () => {
  it('shows the tags of the heading and of the subtask summaries, and no others', () => {
    page()

    foldIssuePage(document, settings)

    expect(document.querySelector('h1 > .jiragami-tags')).not.toBeNull()

    const rows = document.querySelectorAll('tbody tr')

    expect(rows[0]?.querySelector('.jiragami-tags')).not.toBeNull()
    expect(rows[1]?.querySelector('.jiragami-tags')).toBeNull()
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

    expect(document.querySelector('h1')?.textContent).toBe('[Cross-Project:Infra] Standardize CI pipelines')
    expect(document.querySelector('.jiragami-tags')).toBeNull()
  })

  it('keeps the tags of a subtask summary when the page runs again', () => {
    page()

    foldIssuePage(document, settings)
    foldIssuePage(document, settings)

    expect(document.querySelector('tbody tr .jiragami-tags')).not.toBeNull()
  })

  it('keeps the tags of a subtask summary when the row gets a hover icon', () => {
    page()

    foldIssuePage(document, settings)
    document.querySelector('tbody th')?.append(document.createElement('span'))
    foldIssuePage(document, settings)

    expect(document.querySelector('tbody tr .jiragami-tags')).not.toBeNull()
  })

  it('is safe to run again on the same page', () => {
    page()

    foldIssuePage(document, settings)
    foldIssuePage(document, settings)

    expect(document.querySelectorAll('h1 > .jiragami-tags')).toHaveLength(1)
  })
})
