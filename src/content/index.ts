import { detectAdapter } from 'content/adapters'
import { createAutoGather } from 'content/auto-gather'
import { boardIdOf } from 'content/board-config'
import { changedBoardKeys } from 'content/board-mutations'
import { createBoardOrder } from 'content/board-order'
import { findToolbar } from 'content/board-toolbar'
import { createColumnVisibility } from 'content/column-visibility'
import { createDragGuard } from 'content/drag-guard'
import { fold, FoldResult, unfold } from 'content/fold'
import { createFreshness } from 'content/freshness'
import { createGatherAll } from 'content/gather-all'
import { showCards } from 'content/hidden-cards'
import { foldIssuePage, unfoldIssuePage } from 'content/issue-page'
import { childList, invalidate, issueInfo, loadChildren, loadIssues, markIssuesStale, markStale } from 'content/issues'
import { jiraFacts } from 'content/jira-facts'
import { createPendingMoves } from 'content/pending-moves'
import { createBoardMenu } from 'content/render/board-menu'
import { closePopover, repositionPopover } from 'content/render/popover'
import { showToast } from 'content/render/toast'
import { warnMissingTokens } from 'content/render/tokens'
import { createStatusActions } from 'content/status-actions'
import { createStatusColumns } from 'content/status-columns'
import { DEFAULT_ICON_THEME } from 'shared/icon-themes'
import { isFactsRequest } from 'shared/jira-facts'
import { isSiteEnabled, loadSettings, parseSettings, saveSettings, Settings } from 'shared/settings'
import { isPing } from 'shared/site-switch'

let settings: Settings | null = null
let last: FoldResult | null = null
let frame = 0
let lastFound: boolean | null = null
let warned = false
let failed = false

/** The key of this board in the settings. A board without a number in its address uses the address. */
const boardKey = (): string =>
  `${window.location.host}/${boardIdOf(window.location.pathname) ?? window.location.pathname}`

const autoHere = (): boolean => settings?.autoGatherBoards.includes(boardKey()) === true

const columns = createColumnVisibility({
  stored: () => settings?.hiddenColumns[boardKey()],
  save: (names) => {
    if (settings) {
      // Used at once: a second click must not start from the old list while Chrome saves this one.
      settings = { ...settings, hiddenColumns: { ...settings.hiddenColumns, [boardKey()]: names } }
      saveSettings({ hiddenColumns: settings.hiddenColumns }).catch(() =>
        showToast('Chrome could not save the columns.', 'error')
      )
      schedule()
    }
  },
})

const statusColumns = createStatusColumns({ redraw: () => schedule() })
const pending = createPendingMoves()
// Jira works out a drop place from the order of its nodes, so a drag shows that order again.
const order = createBoardOrder()
const drag = createDragGuard(
  () => schedule(),
  () => {
    order.clear()
    showCards()
  }
)
const actions = createStatusActions({
  info: issueInfo,
  statusChanges: () => settings?.statusChanges === true,
  pending,
  refresh: (keys) => {
    invalidate(keys)
    schedule()
  },
  boardId: () => boardIdOf(window.location.pathname),
  redraw: () => schedule(),
  gathered: (parent, keys) => {
    order.gathered(parent, keys)
    schedule()
  },
  hidesColumn: columns.hides,
})
const gatherAll = createGatherAll({ gather: actions.gather, redraw: () => schedule() })
const auto = createAutoGather({
  gather: (groups) => gatherAll.start(groups, { quiet: true }),
  // A card without its data looks like a stranger between two subtasks, so every card must be known first.
  ready: () =>
    autoHere() &&
    document.visibilityState === 'visible' &&
    !drag.active() &&
    gatherAll.progress() === null &&
    last?.keys.every((key) => issueInfo(key) !== undefined) === true,
})

function setAuto(on: boolean): void {
  if (settings) {
    const others = settings.autoGatherBoards.filter((board) => board !== boardKey())

    settings = { ...settings, autoGatherBoards: on ? [...others, boardKey()] : others }
    saveSettings({ autoGatherBoards: settings.autoGatherBoards }).catch(() =>
      showToast('Chrome could not save the switch.', 'error')
    )
    schedule()
  }
}

let autoBoard: string | null = null

/** Tells the automatic gather what the board shows. Another board, or the switch, starts it anew. */
function watchLoose(result: FoldResult | null): void {
  const board = result?.adapterId && autoHere() ? boardKey() : null

  if (board !== autoBoard) {
    autoBoard = board
    auto.reset()
  }
  if (board && result) {
    auto.see(result.groups)
  }
}

const menu = createBoardMenu({
  onGather: (groups) => void gatherAll.start(groups),
  onHide: (names, hidden) => {
    for (const column of columns.columns().filter((item) => names.includes(item.name))) {
      actions.resetHidden(String(column.index))
    }
    columns.set(names, hidden)
  },
  onAuto: setAuto,
})

function drawMenu(result: FoldResult | null): void {
  menu.update(result?.adapterId ? findToolbar(document) : null, {
    columns: columns.columns(),
    groups: result?.groups.filter(({ loose }) => loose.length > 0) ?? [],
    progress: gatherAll.progress(),
    auto: autoHere(),
    theme: settings?.iconTheme ?? DEFAULT_ICON_THEME,
  })
}

// Subtasks change outside the board too: in the Jira issue view or in another tab. Then the data is asked again.
const freshness = createFreshness({
  refresh: () => {
    markStale()
    schedule()
  },
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    freshness.visible()
    // The automatic gather waits while nobody looks at the page.
    schedule()
  }
})
window.addEventListener('focus', () => freshness.visible())

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const observer = new MutationObserver((records) => {
  // Our own parts change only inside `apply`, while the observer is off. Text that Jira writes into them later (none
  // today) and changes inside them are not a reason to run again.
  if (records.some((record) => !(record.target instanceof Element && record.target.closest('[data-jiragami-own]')))) {
    markIssuesStale(changedBoardKeys(records))
    schedule()
  }
})

// A changed motion setting goes to the worker with the next report.
reducedMotion.addEventListener('change', () => {
  lastFound = null
  schedule()
})

function observe(): void {
  observer.observe(document.body, { childList: true, subtree: true })
}

const enabledHere = (): boolean => settings !== null && isSiteEnabled(settings, window.location.host)

/** The toolbar icon follows this. A message is sent on a change only, and once when the page starts. */
function report(found: boolean, adapterId: string | null): void {
  if (found !== lastFound) {
    lastFound = found
    void chrome.runtime
      .sendMessage({ type: 'jiragami:page-state', found, reducedMotion: reducedMotion.matches })
      .catch(() => undefined)
  }
  if (adapterId) {
    document.documentElement.dataset.jiragamiAdapter = adapterId
  } else {
    delete document.documentElement.dataset.jiragamiAdapter
    if (found === false && !warned && /\/boards?\//.test(window.location.pathname) && enabledHere()) {
      warned = true
      console.warn('Jiragami: no board adapter matched this page, Jira may have changed its markup')
    }
  }
}

/** Cards that Jira added need their data. When it arrives, the page is drawn again. */
function requestData(result: FoldResult): void {
  if (result.moved.length > 0) {
    // A card that moved has a new status. Its parent's list and counts must be asked again.
    markIssuesStale(result.moved)
  }
  void Promise.all([loadIssues(result.keys), loadChildren(result.keys)]).then((changed) => {
    if (changed.some(Boolean)) {
      schedule()
    }
  })
}

/** Brings the page to the state that the settings ask for. */
function draw(settings: Settings): void {
  if (enabledHere()) {
    // Jira removes the issue view from the page when it closes, so this run sees the new address.
    freshness.url(window.location.search)
    columns.read(document)
    last = fold({
      settings,
      info: issueInfo,
      children: childList,
      actions,
      placeOf: pending.placeOf,
      order,
      columnName: columns.nameOf,
      statusColumns: statusColumns(boardIdOf(window.location.pathname), columns.columns()),
    })
    foldIssuePage(document, settings.titleTags)
    // Jira may have drawn the card again: the open popover follows its badge, or closes without it.
    repositionPopover()
    report(last.adapterId !== null, last.adapterId)
    warnMissingTokens()
    requestData(last)
    watchLoose(last)
    // Last: the board works without the button when Jira changes its toolbar.
    drawMenu(last)
  } else {
    // Off for this site: the page is as Jira drew it. The worker still learns whether it has a board.
    unfold()
    unfoldIssuePage()
    last = null
    watchLoose(null)
    drawMenu(null)
    report(detectAdapter(document) !== null, null)
  }
}

function apply(): void {
  frame = 0
  if (drag.active() || !settings) {
    return
  }
  // Our own DOM changes must not wake the observer again, or it would loop.
  observer.disconnect()
  try {
    draw(settings)
  } catch (error) {
    if (!failed) {
      failed = true
      console.warn('Jiragami: could not draw the board, it tries again on the next change', error)
    }
  } finally {
    // Always: without the observer, one failed run would stop the extension until a reload.
    observe()
  }
}

function schedule(): void {
  if (frame === 0) {
    frame = requestAnimationFrame(apply)
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync') {
    void chrome.storage.sync.get(null).then((raw) => {
      settings = parseSettings(raw)
      if ('statusChanges' in changes) {
        // A popover with move controls must not stay open when the user turns status changes off.
        closePopover()
      }
      schedule()
    })
  }
})

// The worker asks before it starts the script in an open tab, so one page never gets two.
chrome.runtime.onMessage.addListener((message: unknown, _sender, answer) => {
  if (isPing(message)) {
    answer(true)
  } else if (isFactsRequest(message)) {
    answer(jiraFacts(window.location.hostname))
  }
})

void (async () => {
  settings = await loadSettings()
  observe()
  schedule()
})()
