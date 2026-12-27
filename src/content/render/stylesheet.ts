import CSS from 'content/render/styles.module.scss?inline'
import TAGS_CSS from 'content/render/title-tags.module.scss?inline'

const STYLE_ID = 'jiragami-style'

/** Adds the Jiragami stylesheet to the page once. The board and the issue page both need it. */
export function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) {
    return
  }

  const style = document.createElement('style')

  style.id = STYLE_ID
  style.textContent = `${TAGS_CSS}\n${CSS}`
  document.head.append(style)
}

export function removeStyle(): void {
  document.getElementById(STYLE_ID)?.remove()
}
