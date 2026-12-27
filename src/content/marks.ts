/**
 * Moves an attribute from the elements in `marked` to the elements in `next`, and remembers those. An element that has it
 * already is not touched, so a second run with the same elements changes nothing in the page.
 */
export function syncMarks(marked: Set<HTMLElement>, next: ReadonlySet<HTMLElement>, attribute: string): void {
  for (const element of marked) {
    if (!next.has(element)) {
      element.removeAttribute(attribute)
      marked.delete(element)
    }
  }
  for (const element of next) {
    if (!marked.has(element)) {
      element.setAttribute(attribute, '')
      marked.add(element)
    }
  }
}
