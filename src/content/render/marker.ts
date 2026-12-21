import { el, issueLink } from 'content/render/dom'
import { icon } from 'content/render/icons'

/**
 * The note on a subtask that stays in its own column or swimlane: a hierarchy icon and the key of the parent. The
 * card stays where Jira put it, so drag and drop works as before.
 */
export function makeMarker(parentKey: string, parentSummary: string | null): HTMLElement {
  const marker = el('div', 'jiragami-marker')
  const link = issueLink(parentKey, 'jiragami-marker-link')

  marker.dataset.jiragamiParent = parentKey
  link.textContent = parentKey
  link.title = parentSummary ? `${parentKey} ${parentSummary}` : parentKey
  link.setAttribute('aria-label', `Parent: ${parentSummary ? `${parentKey} ${parentSummary}` : parentKey}`)
  marker.append(icon('hierarchy', 14), el('span', 'jiragami-marker-text', 'Subtask of'), link)

  return marker
}
