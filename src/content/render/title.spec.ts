import { formatTitle, restoreTitle } from 'content/render/title'
import { DEFAULT_TITLE_TAGS } from 'shared/title-tags'

function summary(text: string): HTMLElement {
  document.body.innerHTML = '<div id="s"></div>'

  const element = document.getElementById('s') as HTMLElement

  element.textContent = text

  return element
}

const visibleTags = (element: HTMLElement): string[] =>
  [...element.querySelectorAll<HTMLElement>('.jiragami-project, .jiragami-scope')].map(
    (badge) => badge.dataset.jiragamiText ?? ''
  )

describe('formatTitle', () => {
  it('shows the projects and the scope as badges and keeps the exact text', () => {
    const element = summary('[WEB,API,APP,CLI:BE] Replace the tracing library with an own module')

    expect(formatTitle(element, DEFAULT_TITLE_TAGS)).toBe(true)
    expect(visibleTags(element)).toEqual(['WEB', 'API', 'APP', 'CLI', 'BE'])
    expect(element.querySelector('.jiragami-scope')?.classList).toContain('jiragami-accent-blue')
    expect(element.querySelector('.jiragami-tags')?.getAttribute('aria-hidden')).toBe('true')

    // The badges draw their text with CSS: a copy and a text search see the original summary only once.
    expect(element.textContent).toBe('[WEB,API,APP,CLI:BE] Replace the tracing library with an own module')
  })

  it('restores the original text', () => {
    const element = summary('[CLI:BE,FE] Fix')

    formatTitle(element, DEFAULT_TITLE_TAGS)
    restoreTitle(element)

    expect(element.childNodes).toHaveLength(1)
    expect(element.textContent).toBe('[CLI:BE,FE] Fix')
  })

  it('is idempotent and formats again after React wrote the text back', () => {
    const element = summary('[CLI] Fix')

    formatTitle(element, DEFAULT_TITLE_TAGS)

    const badge = element.querySelector('.jiragami-tags')

    formatTitle(element, DEFAULT_TITLE_TAGS)
    expect(element.querySelector('.jiragami-tags')).toBe(badge)

    element.textContent = '[CLI:QA] Fix more'
    expect(formatTitle(element, DEFAULT_TITLE_TAGS)).toBe(true)
    expect(visibleTags(element)).toEqual(['CLI', 'QA'])
  })

  it('leaves text with other brackets alone, and does nothing when it is off', () => {
    const plain = summary('Fix [CLI:BE] later')

    expect(formatTitle(plain, DEFAULT_TITLE_TAGS)).toBe(false)
    expect(plain.textContent).toBe('Fix [CLI:BE] later')

    const off = summary('[CLI:BE] Fix')

    expect(formatTitle(off, { ...DEFAULT_TITLE_TAGS, enabled: false })).toBe(false)
    expect(off.querySelector('.jiragami-tags')).toBeNull()
  })

  it('hides the scope icons when asked, and draws an unknown scope in gray', () => {
    const element = summary('[CLI:ML] Train')

    formatTitle(element, { ...DEFAULT_TITLE_TAGS, showIcons: false })

    expect(element.querySelector('.jiragami-scope svg')).toBeNull()
    expect(element.querySelector('.jiragami-scope')?.classList).toContain('jiragami-accent-gray')
  })

  it('does not touch an element that has more than plain text', () => {
    document.body.innerHTML = '<div id="s">[CLI] <b>Fix</b></div>'

    expect(formatTitle(document.getElementById('s') as HTMLElement, DEFAULT_TITLE_TAGS)).toBe(false)
  })
})
