import { GroupingMode } from 'shared/settings'

/** Messages from the popup to the content script of the active tab. */
export type PageCommand = { type: 'jiragami:get-view' }

/** The answer to `jiragami:get-view`. */
export interface ViewState {
  /** False when the page has no board that Jiragami knows. */
  found: boolean
  viewKey: string
  hasColumns: boolean
  /** The grouping that the page uses now, and whether it is chosen for this view. */
  mode: GroupingMode
  chosenForView: boolean
  parents: number
}

export function isPageCommand(value: unknown): value is PageCommand {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return (value as { type?: unknown }).type === 'jiragami:get-view'
}

export function isViewState(value: unknown): value is ViewState {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const state = value as Partial<ViewState>

  return (
    typeof state.found === 'boolean' &&
    typeof state.viewKey === 'string' &&
    typeof state.hasColumns === 'boolean' &&
    (state.mode === 'column' || state.mode === 'parent') &&
    typeof state.parents === 'number'
  )
}
