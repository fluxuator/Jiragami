import { syncAvailability } from 'background/availability'
import { IconState } from 'background/icon-animator'
import { animator, setAvailableIcon, setIconTheme, showAvailableIcon } from 'background/icons'
import { beginAccess, enabledPatterns, nextSiteSettings } from 'background/site-access'
import { iconState, parseTabRecords, TabRecord } from 'background/tab-state'
import { syncTabs } from 'background/tab-sync'
import { isListed, parseSite, toMatchPattern } from 'shared/domains'
import { isPageStateMessage } from 'shared/page-state'
import { isGranted } from 'shared/permissions'
import { loadSettings, saveSettings, Settings } from 'shared/settings'

const SCRIPT_ID = 'jiragami'

/** What the worker knows about each tab. Session storage keeps it while the browser runs. */
const records = new Map<number, TabRecord>()
let knownOrigins: string[] | null = null

const saveRecords = (): Promise<void> => chrome.storage.session.set({ tabs: Object.fromEntries(records) })

/**
 * A worker that restarts knows its tabs again, so it does not replay an animation. It paints each final state
 * again: when Chrome stopped the old worker during an animation, no frame of it stays on the toolbar.
 */
const ready: Promise<void> = (async () => {
  const [settings, { tabs }, permissions] = await Promise.all([
    loadSettings(),
    chrome.storage.session.get('tabs'),
    chrome.permissions.getAll(),
  ])

  knownOrigins = permissions.origins ?? []
  await setAvailableIcon().catch(() => undefined)
  setIconTheme(settings.iconTheme)
  await Promise.all(
    [...parseTabRecords(tabs)].map(async ([tabId, record]) => {
      if (!(await isGranted(record.host))) {
        void showAvailableIcon(tabId)

        return
      }
      records.set(tabId, record)
      animator.remember(tabId, iconState(settings, record))
      void animator.repaint(tabId)
    })
  )
})()

/** The animation plays only in the tab that the user looks at, and only when the user and the page allow motion. */
const mayAnimate = (settings: Settings, record: TabRecord | undefined, visible: boolean): boolean =>
  settings.animateIcon && visible && record?.reducedMotion !== true

/** The content script is registered for exactly the configured domains. No domain, no script. */
let scriptSync: Promise<void> = Promise.resolve()

function syncContentScript(settings: Settings): Promise<void> {
  const task = scriptSync.then(() => registerContentScript(settings))

  scriptSync = task.catch(() => undefined)

  return task
}

async function registerContentScript({ domains }: Settings): Promise<void> {
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] })

  if (registered.length > 0) {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] })
  }

  const granted = await Promise.all(
    domains.map(async (domain) => ({
      match: toMatchPattern(domain),
      ok: await chrome.permissions.contains({ origins: [toMatchPattern(domain)] }),
    }))
  )
  const matches = enabledPatterns(
    domains,
    granted.filter(({ ok }) => ok).map(({ match }) => match),
    (await chrome.permissions.getAll()).origins ?? []
  )

  if (matches.length === 0) {
    return
  }
  await chrome.scripting.registerContentScripts([
    { id: SCRIPT_ID, js: ['content.js'], matches, runAt: 'document_idle' },
  ])
}

const updateTabs = (settings: Settings, newColor: boolean): Promise<void> =>
  syncTabs(animator, records, settings, newColor)

async function install(): Promise<void> {
  const settings = await loadSettings()

  await ready
  await chrome.action.disable()
  await Promise.all([syncContentScript(settings), syncAvailability(settings)])
}

const hostOf = (url: string | undefined): string | null => {
  try {
    return url ? new URL(url).host : null
  } catch {
    return null
  }
}

/**
 * The toolbar button turns Jiragami on or off for the Jira site of the tab. Clicks run one after the other, so a
 * fast second click reads the result of the first one. Only the save waits in this queue, not the animation.
 */
let clicks: Promise<void> = Promise.resolve()

async function toggleSite(
  tab: chrome.tabs.Tab,
  host: string,
  permission: Promise<{ hadAccess: boolean; granted: boolean } | null>
): Promise<void> {
  const result = await permission

  if (!result?.granted || tab.id === undefined) {
    return
  }

  const settings = await loadSettings()

  await ready

  const next = nextSiteSettings(settings, host, result.hadAccess)

  if (!next) {
    if (!result.hadAccess) {
      await chrome.permissions.remove({ origins: [toMatchPattern(host)] })
    }

    return
  }

  const known = records.get(tab.id)
  const record = known?.host === host ? known : { host, found: false, reducedMotion: false }

  records.set(tab.id, record)
  // The new state of this tab is set before the save, so the storage change does not cancel this animation.
  void animator.show(tab.id, iconState(next, record), mayAnimate(next, record, true))
  await Promise.all([saveSettings({ domains: next.domains, disabledSites: next.disabledSites }), saveRecords()])
  if (!result.hadAccess) {
    await syncContentScript(next)
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] })
  }
}

chrome.action.onClicked.addListener((tab) => {
  const parsed = tab.url ? parseSite(tab.url) : null

  if (!parsed || 'error' in parsed || parsed.broad || tab.id === undefined) {
    return
  }

  const permission = beginAccess(parsed.entry, knownOrigins).catch(() => null)

  clicks = clicks.then(() => toggleSite(tab, parsed.entry, permission)).catch(() => undefined)
})
chrome.runtime.onInstalled.addListener(() => {
  void install()
})
chrome.runtime.onStartup.addListener(() => void install())
chrome.permissions.onAdded.addListener((permissions) => {
  if (knownOrigins) {
    knownOrigins = [...new Set([...knownOrigins, ...(permissions.origins ?? [])])]
  }
  void loadSettings().then(syncContentScript)
})
chrome.permissions.onRemoved.addListener((permissions) => {
  if (knownOrigins) {
    const removed = new Set(permissions.origins ?? [])

    knownOrigins = knownOrigins.filter((origin) => !removed.has(origin))
  }
  void (async () => {
    await ready
    await syncContentScript(await loadSettings())
    await Promise.all(
      [...records].map(async ([tabId, record]) => {
        if (!(await isGranted(record.host))) {
          records.delete(tabId)
          animator.forget(tabId)
          await showAvailableIcon(tabId).catch(() => undefined)
        }
      })
    )
    await saveRecords()
  })()
})
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') {
    return
  }
  void (async () => {
    const settings = await loadSettings()

    await ready
    setIconTheme(settings.iconTheme)
    if ('domains' in changes) {
      await Promise.all([syncContentScript(settings), syncAvailability(settings)])
    }
    if ('disabledSites' in changes || 'domains' in changes || 'iconTheme' in changes) {
      // Other tabs of the same site follow at once, without animation.
      await updateTabs(settings, 'iconTheme' in changes)
    }
  })()
})

chrome.runtime.onMessage.addListener((message: unknown, sender) => {
  const tab = sender.tab
  const host = hostOf(sender.url ?? tab?.url)

  if (!isPageStateMessage(message) || tab?.id === undefined || !host) {
    return
  }

  const tabId = tab.id
  const record: TabRecord = { host, found: message.found, reducedMotion: message.reducedMotion }

  void (async () => {
    const settings = await loadSettings()

    await ready
    records.set(tabId, record)

    const state = iconState(settings, record)

    // Only the change to active animates here. A board that goes away, or a disabled page, switches at once.
    await Promise.all([
      saveRecords(),
      animator.show(tabId, state, state === 'active' && mayAnimate(settings, record, tab.active)),
    ])
  })()
})

/** The state of a tab whose page starts to load. */
async function onLoading(tabId: number, url: string | undefined): Promise<void> {
  const host = hostOf(url)
  const settings = await loadSettings()

  await ready
  if (!host || !isListed(settings.domains, host)) {
    // A tab that leaves a known site returns to the access cue, or to Chrome's disabled state.
    if (records.delete(tabId)) {
      await saveRecords()
    }
    if (animator.stateOf(tabId) !== undefined) {
      animator.forget(tabId)
      await showAvailableIcon(tabId)
    }

    return
  }

  const known = records.get(tabId)
  // A reload keeps what the page found, so its report does not replay the animation. Another site starts again.
  const record = known?.host === host ? known : { host, found: false, reducedMotion: known?.reducedMotion ?? false }
  const state: IconState = iconState(settings, record)

  records.set(tabId, record)
  await saveRecords()
  if (animator.stateOf(tabId) === undefined && state === 'inactive') {
    // A new Jira page starts gray (the default icon). Its first "found" is a real change and animates.
    animator.remember(tabId, 'inactive')
    await animator.repaint(tabId)
  } else {
    await animator.show(tabId, state, false)
  }
}

// `tab.url` is set only for the hosts that the extension may access, which are exactly the configured domains.
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status === 'loading') {
    void onLoading(tabId, tab.url)
  }
  // The worker keeps the state of a tab, so it does not paint an unchanged state again. Chrome may have dropped the
  // tab's own icon while the page loaded, so the cached state is painted once the page is complete.
  if (change.status === 'complete') {
    void animator.repaint(tabId)
  }
})
chrome.tabs.onRemoved.addListener((tabId) => {
  animator.forget(tabId)
  if (records.delete(tabId)) {
    void saveRecords()
  }
})
