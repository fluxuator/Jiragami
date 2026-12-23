import { formatTitle, restoreTitle } from 'content/render/title'
import { byId, makeSegments } from 'options/ui'
import { TitleTagSettings } from 'shared/title-prefixes'

export type PreviewWidth = 'standard' | 'narrow'

const DEFAULT_SAMPLE = '[API][Backend] Improve validation'
let settings: TitleTagSettings | null = null
let sample = DEFAULT_SAMPLE
let width: PreviewWidth = 'standard'

const title = (): HTMLElement => byId('prefix-preview-title')
const card = (): HTMLElement => byId('prefix-preview-card')
const input = (): HTMLInputElement => byId('preview-summary')

/** Draws the live Jira card preview with the production parser and badge renderer. */
export function renderPreview(next: TitleTagSettings): void {
  settings = next

  const element = title()

  restoreTitle(element)
  element.textContent = sample
  if (settings.enabled) {
    formatTitle(element, settings, { card: card() })
  }
}

function applyWidth(): void {
  card().classList.toggle('narrow', width === 'narrow')
  card().dataset.width = width
}

export function initPreview(): void {
  const field = input()

  field.value = sample
  field.addEventListener('input', () => {
    sample = field.value
    if (settings) {
      renderPreview(settings)
    }
  })

  const segments = makeSegments<PreviewWidth>(
    'Preview card width',
    [
      ['standard', 'Standard'],
      ['narrow', 'Narrow'],
    ],
    (value) => {
      width = value
      applyWidth()
    }
  )

  byId('preview-width').append(segments.element)
  segments.set(width)
  applyWidth()
}
