import { detectAdapter } from 'content/adapters'
import { boardIdOf } from 'content/board-config'
import { fold, FoldResult, unfold } from 'content/fold'
import { createFreshness } from 'content/freshness'
import { childList, invalidate, issueInfo, loadChildren, loadIssues, markStale } from 'content/issues'
import { createPendingMoves } from 'content/pending-moves'
import { closePopover, repositionPopover } from 'content/render/popover'
import { createStatusActions } from 'content/status-actions'
import { viewKey } from 'content/view'
import { isPageCommand, ViewState } from 'shared/messages'
import { isSiteEnabled, loadSettings, parseSettings, Settings } from 'shared/settings'

let settings: Settings | null = null
let last: FoldResult | null = null
let frame = 0
let lastFound: boolean | null = null
let warned = false

const pending = createPendingMoves()
const actions = createStatusActions({
  info: issueInfo,
  statusChanges: () => settings?.statusChanges === true,
  pending,
  refresh: (keys) => {
    invalidate(keys)
    schedule()
  },
  boardId: () => boardIdOf(window.location.pathname),
})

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
  }
})
window.addEventListener('focus', () => freshness.visible())

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const observer = new MutationObserver((records) => {
  // Our own parts change only inside `apply`, while the observer is off. Text that Jira writes into them later (none
  // today) and changes inside them are not a reason to run again.
  if (records.some((record) => !(record.target instanceof Element && record.target.closest('[data-jiragami-own]')))) {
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

const currentView = (): string => viewKey(window.location)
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
    invalidate(result.moved)
  }
  void Promise.all([loadIssues(result.keys), loadChildren(result.keys)]).then((changed) => {
    if (changed.some(Boolean)) {
      schedule()
    }
  })
}

function apply(): void {
  frame = 0
  if (!settings) {
    return
  }
  // Our own DOM changes must not wake the observer again, or it would loop.
  observer.disconnect()
  if (enabledHere()) {
    // Jira removes the issue view from the page when it closes, so this run sees the new address.
    freshness.url(window.location.search)
    last = fold({
      view: currentView(),
      settings,
      info: issueInfo,
      children: childList,
      actions,
      placeOf: pending.placeOf,
    })
    // Jira may have drawn the card again: the open popover follows its badge, or closes without it.
    repositionPopover()
    report(last.adapterId !== null, last.adapterId)
    requestData(last)
  } else {
    // Off for this site: the page is as Jira drew it. The worker still learns whether it has a board.
    unfold()
    last = null
    report(detectAdapter(document) !== null, null)
  }
  observe()
}

function schedule(): void {
  if (frame === 0) {
    frame = requestAnimationFrame(apply)
  }
}

function viewState(): ViewState {
  const view = currentView()

  return {
    found: last?.adapterId != null,
    viewKey: view,
    hasColumns: last?.hasColumns ?? false,
    mode: last?.mode ?? 'column',
    chosenForView: settings?.boardGrouping[view] !== undefined,
    parents: last?.parents.length ?? 0,
  }
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, reply) => {
  if (!isPageCommand(message)) {
    return false
  }
  reply(viewState())

  return false
})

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

void (async () => {
  settings = await loadSettings()
  observe()
  schedule()
})()
