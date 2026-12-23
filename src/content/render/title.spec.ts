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
  [...element.querySelectorAll<HTMLElement>('.jiragami-badge')].map((badge) => badge.dataset.jiragamiText ?? '')

describe('formatTitle', () => {
  it('shows rule labels and colors as badges and keeps the exact text', () => {
    const element = summary('[API][Backend] Replace the tracing library')
    const settings = enabled({
      rules: [
        { id: 'r-api', prefix: 'API', label: '', icon: 'none', color: 'blue' },
        { id: 'r-backend', prefix: 'Backend', label: 'Service', icon: 'none', color: 'green' },
      ],
    })

    expect(formatTitle(element, settings)).toBe(true)
    expect(visibleTags(element)).toEqual(['API', 'Service'])
    expect(element.querySelectorAll('.jiragami-badge')[0]?.classList).toContain('jiragami-color-blue')
    expect(element.querySelectorAll('.jiragami-badge')[1]?.classList).toContain('jiragami-color-green')
    expect(element.querySelector('.jiragami-tags')?.getAttribute('aria-hidden')).toBe('true')
    expect(element.textContent).toBe('[API][Backend] Replace the tracing library')
  })

  it('hides the extracted prefix visually unless the settings keep it', () => {
    const hidden = summary('[API] Fix')

    formatTitle(hidden, enabled())
    expect(hidden.querySelector('.jiragami-sr')?.textContent).toBe('[API] ')

    const shown = summary('[API] Fix')

    formatTitle(shown, enabled({ removePrefixes: false }))
    expect(shown.querySelector('.jiragami-sr')).toBeNull()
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

    const badge = element.querySelector('.jiragami-tags')

    formatTitle(element, settings)
    expect(element.querySelector('.jiragami-tags')).toBe(badge)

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
    expect(off.querySelector('.jiragami-tags')).toBeNull()
  })

  it('shows rule icons on badges and hides them when asked', () => {
    const withIcon = summary('[API] Train')
    const settings = enabled({
      rules: [{ id: 'r-api', prefix: 'API', label: '', icon: 'server', color: 'blue' }],
    })

    formatTitle(withIcon, settings)
    expect(withIcon.querySelector('.jiragami-badge svg')).not.toBeNull()

    const without = summary('[API] Train')

    formatTitle(without, { ...settings, showIcons: false })
    expect(without.querySelector('.jiragami-badge svg')).toBeNull()
  })

  it('keeps unknown prefixes in the summary when asked', () => {
    const element = summary('[API][Mystery] Train')
    const settings = enabled({
      unknown: 'keep',
      rules: [{ id: 'r-api', prefix: 'API', label: '', icon: 'none', color: 'blue' }],
    })

    expect(formatTitle(element, settings)).toBe(true)
    expect(visibleTags(element)).toEqual(['API'])
    expect(element.textContent).toBe('[API][Mystery] Train')
    expect(element.querySelector('.jiragami-sr')?.textContent).toBe('[API]')
  })

  it('does not touch an element that has more than plain text', () => {
    document.body.innerHTML = '<div id="s">[API] <b>Fix</b></div>'

    expect(formatTitle(document.getElementById('s') as HTMLElement, enabled())).toBe(false)
  })
})
