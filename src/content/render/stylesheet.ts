import CSS from 'content/render/styles.css?inline'

const STYLE_ID = 'jiragami-style'

/** Adds the Jiragami stylesheet to the page once. The board and the issue page both need it. */
export function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) {
    return
  }

  const style = document.createElement('style')

  style.id = STYLE_ID
  style.textContent = CSS
  document.head.append(style)
}

export function removeStyle(): void {
  document.getElementById(STYLE_ID)?.remove()
}
