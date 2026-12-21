import { isViewState, PageCommand, ViewState } from 'shared/messages'
import { GroupingMode, loadSettings, saveSettings } from 'shared/settings'

/**
 * The context menu of the toolbar button. It holds the board actions, because a click on the button turns the site
 * on and off. Chrome adds "Options" to this menu itself.
 */
const ITEMS: chrome.contextMenus.CreateProperties[] = [
  { id: 'grouping', title: 'Group subtasks on this board' },
  { id: 'group-default', parentId: 'grouping', title: 'Default' },
  { id: 'group-column', parentId: 'grouping', title: 'Within column' },
  { id: 'group-parent', parentId: 'grouping', title: 'Under parent (also subtasks from other columns)' },
]

export async function createMenu(): Promise<void> {
  await chrome.contextMenus.removeAll()
  for (const item of ITEMS) {
    chrome.contextMenus.create({ ...item, contexts: ['action'] })
  }
}

/** Sends a command to the page. Null when the tab has no Jiragami content script. */
async function send(tabId: number, command: PageCommand): Promise<ViewState | null> {
  try {
    const answer: unknown = await chrome.tabs.sendMessage(tabId, command)

    return isViewState(answer) ? answer : null
  } catch {
    return null
  }
}

async function chooseGrouping(tabId: number, mode: GroupingMode | null): Promise<void> {
  const view = await send(tabId, { type: 'jiragami:get-view' })

  if (!view?.found) {
    return
  }

  const { boardGrouping } = await loadSettings()
  const next = { ...boardGrouping }

  if (mode) {
    next[view.viewKey] = mode
  } else {
    delete next[view.viewKey]
  }
  await saveSettings({ boardGrouping: next })
}

const GROUPING: Record<string, GroupingMode | null> = {
  'group-default': null,
  'group-column': 'column',
  'group-parent': 'parent',
}

export async function onMenuClick(id: string, tabId: number | undefined): Promise<void> {
  if (tabId !== undefined && id in GROUPING) {
    await chooseGrouping(tabId, GROUPING[id] ?? null)
  }
}
