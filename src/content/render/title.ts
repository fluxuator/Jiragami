import { el } from 'content/render/dom'
import { scopeIcon } from 'content/render/icons'
import { parseTitleTags, scopeStyle, TitleTagSettings } from 'shared/title-tags'

const ORIGINAL = 'jiragamiTitle'

/** The badge text is drawn by CSS (`content: attr()`), so it is not in the text of the page: copy and search stay. */
function cssText(badge: HTMLElement, text: string): HTMLElement {
  badge.dataset.jiragamiText = text

  return badge
}

function badges(projects: string[], scopes: string[], settings: TitleTagSettings): HTMLElement {
  const row = el('span', 'jiragami-tags')
  const group = el('span', 'jiragami-projects')

  // The badges repeat the text that stays in the element. Screen readers skip them, and CSS draws their text.
  row.setAttribute('aria-hidden', 'true')
  group.append(...projects.map((project) => cssText(el('span', 'jiragami-project'), project)))
  row.append(group)
  for (const scope of scopes) {
    const style = scopeStyle(scope, settings)
    const badge = el('span', `jiragami-scope jiragami-accent-${style.color}`)
    const glyph = settings.showIcons ? scopeIcon(style.icon) : null

    if (glyph) {
      badge.append(glyph)
    }
    row.append(cssText(badge, scope))
  }

  return row
}

/** True when this module has formatted the element and has not restored it. */
export const isTitleFormatted = (element: HTMLElement): boolean => element.dataset[ORIGINAL] !== undefined

/** True when the element still shows our formatting. React writes the plain text back when the summary changes. */
const formatted = (element: HTMLElement): boolean =>
  element.dataset[ORIGINAL] !== undefined && element.querySelector(':scope > .jiragami-tags') !== null

/** Puts the exact original text back. React keeps no reference to the text of an element with one text child. */
export function restoreTitle(element: HTMLElement): void {
  const original = element.dataset[ORIGINAL]

  if (original === undefined) {
    return
  }
  if (formatted(element)) {
    element.textContent = original
  }
  delete element.dataset[ORIGINAL]
  delete element.dataset.jiragamiTitleSig
}

/**
 * Shows "[WEB,API:BE] Fix" as badges above "Fix". The exact text stays in the element. The prefix is only visually
 * hidden. The accessible name, a text search and a copy of the card text do not change. Returns true
 * when the element is formatted after the call.
 */
export function formatTitle(element: HTMLElement, settings: TitleTagSettings): boolean {
  const signature = JSON.stringify(settings)

  if (formatted(element) && element.dataset.jiragamiTitleSig === signature) {
    return true
  }
  restoreTitle(element)

  // Only an element with exactly one text child is safe: React then writes the whole text back on its own update.
  const text =
    element.childNodes.length === 1 && element.firstChild?.nodeType === Node.TEXT_NODE ? element.textContent : null
  const tags = text !== null && settings.enabled ? parseTitleTags(text, settings) : null

  if (text === null || !tags) {
    return false
  }

  const prefix = el('span', 'jiragami-sr', tags.prefix)

  element.dataset[ORIGINAL] = text
  element.dataset.jiragamiTitleSig = signature
  element.replaceChildren(badges(tags.projects, tags.scopes, settings), prefix, document.createTextNode(tags.rest))

  return true
}
