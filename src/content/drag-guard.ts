import { COLUMN } from 'content/adapters/types'

/** Defer extension redraws while Jira measures and drags a native board card. */
export function createDragGuard(
  resume: () => void,
  started: () => void = () => undefined
): { active: () => boolean; dispose: () => void } {
  let source: HTMLElement | null = null

  const end = (): void => {
    if (!source) {
      return
    }
    source.removeEventListener('dragend', end)
    source = null
    resume()
  }
  const start = (event: Event): void => {
    const target = event.target

    if (!(target instanceof HTMLElement)) {
      return
    }

    const link = target.closest<HTMLElement>('a[data-board-card-link][draggable="true"]')

    if (!link?.closest(COLUMN)) {
      return
    }
    if (source) {
      source.removeEventListener('dragend', end)
    }
    source = link
    source.addEventListener('dragend', end, { once: true })
    // A layout change during `dragstart` can cancel the drag, so this waits one task.
    setTimeout(() => {
      if (source === link) {
        started()
      }
    })
    queueMicrotask(() => {
      if (event.defaultPrevented && source === link) {
        end()
      }
    })
  }

  window.addEventListener('dragstart', start, true)
  window.addEventListener('dragend', end, true)
  window.addEventListener('drop', end, true)

  return {
    active: () => source !== null,
    dispose: () => {
      source?.removeEventListener('dragend', end)
      source = null
      window.removeEventListener('dragstart', start, true)
      window.removeEventListener('dragend', end, true)
      window.removeEventListener('drop', end, true)
    },
  }
}
