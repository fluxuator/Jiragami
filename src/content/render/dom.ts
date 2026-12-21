import { onIssueClick } from 'content/issue-view'

/** Small helpers to build our elements. Every element that we add carries `data-jiragami-own`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)

  element.className = className
  element.dataset.jiragamiOwn = ''
  if (text !== undefined) {
    element.textContent = text
  }

  return element
}

/**
 * A link to a ticket. On a board, a plain click opens the Jira issue view, as a click on a Jira card does. Ctrl or
 * Cmd click and a middle click work as on any link. The click does not reach the card, so the card under it does not
 * open, and the link cannot be dragged instead of the card.
 */
export function issueLink(key: string, className: string): HTMLAnchorElement {
  const link = el('a', className)

  link.href = `/browse/${key}`
  link.draggable = false
  for (const type of ['click', 'auxclick', 'pointerdown', 'mousedown']) {
    link.addEventListener(type, (event) => event.stopPropagation())
  }
  link.addEventListener('click', (event) => onIssueClick(event, key))

  return link
}

/** Stops a click from opening the card, and from following an outer link. */
export function swallow(event: Event): void {
  event.preventDefault()
  event.stopPropagation()
}

export function avatar(
  person: { name: string; avatarUrl: string | null } | null,
  unassigned: HTMLElement
): HTMLElement {
  if (!person?.avatarUrl) {
    unassigned.title = person?.name ?? 'Unassigned'

    return unassigned
  }

  const image = el('img', 'jiragami-avatar')

  image.src = person.avatarUrl
  image.alt = ''
  image.title = person.name
  image.width = 20
  image.height = 20
  image.loading = 'lazy'
  image.referrerPolicy = 'no-referrer'

  return image
}
