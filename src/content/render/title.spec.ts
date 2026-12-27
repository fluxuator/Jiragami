import { formatTitle, restoreTitle } from 'content/render/title'
import { DEFAULT_TITLE_TAGS, TitleTagSettings } from 'shared/title-prefixes'

const enabled = (patch: Partial<TitleTagSettings> = {}): TitleTagSettings => ({
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  ...patch,
})

function summary(text: string): HTMLElement {
  document.body.innerHTML = '<div id="s"></div>'

  const element = document.getElementById('s') as HTMLElement

  element.textContent = text

  return element
}

const visibleTags = (element: HTMLElement): string[] =>
  [...element.querySelectorAll<HTMLElement>('.badge')].map((badge) => badge.dataset.jiragamiText ?? '')

describe(formatTitle, () => {
  it('shows rule labels and colors as badges and keeps the exact text', () => {
    const element = summary('[API][Backend] Replace the date picker')
    const settings = enabled({
      rules: [
        { id: 'r-api', prefix: 'API', label: '', icon: 'none', color: '#bfdbfe' },
        { id: 'r-backend', prefix: 'Backend', label: 'Service', icon: 'none', color: '#86efac' },
      ],
    })

    expect(formatTitle(element, settings)).toBe(true)
    expect(visibleTags(element)).toEqual(['API', 'Service'])
    expect(element.querySelectorAll('.badge')[0]?.getAttribute('style')).toContain('--badge-light-bg: #bfdbfe')
    expect(element.querySelectorAll('.badge')[1]?.getAttribute('style')).toContain('--badge-light-bg: #86efac')
    expect(element.querySelector('.tags')?.getAttribute('aria-hidden')).toBe('true')
    expect(element.textContent).toBe('[API][Backend] Replace the date picker')
  })

  it.each([undefined, 'small', 'normal'] as const)('marks the badges with the size %s, for any layout', (size) => {
    for (const display of ['individual', 'compact'] as const) {
      const element = summary('[API] Fix')

      formatTitle(element, enabled({ display, size }))
      expect(element.querySelector<HTMLElement>('.tags')?.dataset.size).toBe(size)
    }
  })

  it('hides the extracted prefix visually unless the settings keep it', () => {
    const hidden = summary('[API] Fix')

    formatTitle(hidden, enabled())
    expect(hidden.querySelector('.sr')?.textContent).toBe('[API] ')

    const shown = summary('[API] Fix')

    formatTitle(shown, enabled({ removePrefixes: false }))
    expect(shown.querySelector('.sr')).toBeNull()
    expect(shown.textContent).toBe('[API] Fix')
  })

  it('restores the original text', () => {
    const element = summary('[API][Backend] Fix')

    formatTitle(element, enabled())
    restoreTitle(element)

    expect(element.childNodes).toHaveLength(1)
    expect(element.textContent).toBe('[API][Backend] Fix')
  })

  it('is idempotent and formats again after React wrote the text back', () => {
    const element = summary('[API] Fix')
    const settings = enabled()

    formatTitle(element, settings)

    const badge = element.querySelector('.tags')

    formatTitle(element, settings)
    expect(element.querySelector('.tags')).toBe(badge)

    element.textContent = '[API][DB] Fix more'
    expect(formatTitle(element, settings)).toBe(true)
    expect(visibleTags(element)).toEqual(['API', 'DB'])
  })

  it('leaves text with other brackets alone, and does nothing when it is off', () => {
    const plain = summary('Fix [API] later')

    expect(formatTitle(plain, enabled())).toBe(false)
    expect(plain.textContent).toBe('Fix [API] later')

    const off = summary('[API] Fix')

    expect(formatTitle(off, enabled({ enabled: false }))).toBe(false)
    expect(off.querySelector('.tags')).toBeNull()
  })

  it('shows rule icons on badges and hides them when asked', () => {
    const withIcon = summary('[API] Train')
    const settings = enabled({
      rules: [{ id: 'r-api', prefix: 'API', label: '', icon: 'server', color: '#bfdbfe' }],
    })

    formatTitle(withIcon, settings)
    expect(withIcon.querySelector('.badge svg')).not.toBeNull()

    const without = summary('[API] Train')

    formatTitle(without, { ...settings, showIcons: false })
    expect(without.querySelector('.badge svg')).toBeNull()
  })

  it('keeps unknown prefixes in the summary when asked', () => {
    const element = summary('[API][Mystery] Train')
    const settings = enabled({
      unknown: 'keep',
      rules: [{ id: 'r-api', prefix: 'API', label: '', icon: 'none', color: '#bfdbfe' }],
    })

    expect(formatTitle(element, settings)).toBe(true)
    expect(visibleTags(element)).toEqual(['API'])
    expect(element.textContent).toBe('[API][Mystery] Train')
    expect(element.querySelector('.sr')?.textContent).toBe('[API]')
  })

  it('does not touch an element that has more than plain text', () => {
    document.body.innerHTML = '<div id="s">[API] <b>Fix</b></div>'

    expect(formatTitle(document.getElementById('s') as HTMLElement, enabled())).toBe(false)
  })
})
