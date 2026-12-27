import { syncAvailability } from 'background/availability'
import { IconState } from 'background/icon-animator'
import { animator, setIconTheme, showAvailableIcon } from 'background/icons'
import { enabledPatterns, nextSiteSettings } from 'background/site-access'
import { iconState, parseTabRecords, TabRecord } from 'background/tab-state'
import { syncTabs } from 'background/tab-sync'
import { createToolbarClick } from 'background/toolbar-click'
import { isListed, toMatchPattern } from 'shared/domains'
import { isPageStateMessage } from 'shared/page-state'
import { isGranted } from 'shared/permissions'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, Settings } from 'shared/settings'
import { AWAITING_SITE, isSetSiteMessage, isSiteTab, PING, SiteTab } from 'shared/site-switch'

const SCRIPT_ID = 'jiragami'

/** What the worker knows about each tab. Session storage keeps it while the browser runs. */
const records = new Map<number, TabRecord>()

const saveRecords = (): Promise<void> => chrome.storage.session.set({ tabs: Object.fromEntries(records) })

/** The last settings that the worker read, for the click that cannot wait for them. */
let known: Settings = DEFAULT_SETTINGS

/**
 * A worker that restarts knows its tabs again, so it does not replay an animation. It paints each final state
 * again: when Chrome stopped the old worker during an animation, no frame of it stays on the toolbar.
 */
const ready: Promise<void> = (async () => {
  const [settings, { tabs }] = await Promise.all([loadSettings(), chrome.storage.session.get('tabs')])

  known = settings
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
  await chrome.scripting.registerContentScripts([{ id: SCRIPT_ID, js: ['jira.js'], matches, runAt: 'document_idle' }])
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

/** Starts the content script in a tab that was open before the site was allowed. Never a second time in one page. */
async function startScript(tabId: number): Promise<void> {
  const running: unknown = await chrome.tabs.sendMessage(tabId, PING).catch(() => false)

  if (running !== true) {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['jira.js'] })
  }
}

/** Turns Jiragami on or off for a Jira site. False when Chrome gives no access to it, or it is no Jira site. */
async function setSite({ host, tabId }: SiteTab, enabled: boolean): Promise<boolean> {
  if (enabled && !(await isGranted(host))) {
    return false
  }

  const settings = await loadSettings()

  await ready

  const next = nextSiteSettings(settings, host, enabled)

  if (!next) {
    return false
  }

  const known = records.get(tabId)
  const record = known?.host === host ? known : { host, found: false, reducedMotion: false }

  records.set(tabId, record)
  // The new state of this tab is set before the save, so the storage change does not cancel this animation.
  void animator.show(tabId, iconState(next, record), mayAnimate(next, record, true))
  await Promise.all([saveSettings({ domains: next.domains, disabledSites: next.disabledSites }), saveRecords()])
  if (enabled) {
    await syncContentScript(next)
    // The site is on, also when this tab is gone or shows another page now.
    await startScript(tabId).catch(() => undefined)
  }

  return true
}

/** Changes run one after the other, so a fast second click reads the result of the first one. */
let changes: Promise<unknown> = Promise.resolve()

function queueSite(site: SiteTab, enabled: boolean): Promise<boolean> {
  const task = changes.then(() => setSite(site, enabled))

  changes = task.catch(() => undefined)

  return task
}

/** Chrome may close the popup when it asks for access. Then the worker finishes what the user started there. */
async function finishAwaitingSite(): Promise<void> {
  const site: unknown = (await chrome.storage.session.get(AWAITING_SITE))[AWAITING_SITE]

  if (isSiteTab(site) && (await isGranted(site.host))) {
    await chrome.storage.session.remove(AWAITING_SITE)
    await queueSite(site, true)
  }
}

chrome.runtime.onMessage.addListener((message: unknown, sender, answer) => {
  // Only a page of the extension may change a site. A content script has a tab.
  if (sender.tab || !isSetSiteMessage(message)) {
    return false
  }
  queueSite(message, message.enabled).then(answer, () => answer(false))

  // Chrome keeps the channel open for the later answer.
  return true
})

const toolbar = createToolbarClick({ settings: () => known, enable: (site) => queueSite(site, true) })

chrome.action.onClicked.addListener((tab) => void toolbar.click(tab))
void toolbar.syncAll()
chrome.runtime.onInstalled.addListener(() => {
  void install()
})
chrome.runtime.onStartup.addListener(() => void install())
chrome.permissions.onAdded.addListener(() => {
  void toolbar.syncAll()
  void loadSettings().then(syncContentScript).then(finishAwaitingSite)
})
chrome.permissions.onRemoved.addListener(() => {
  void toolbar.syncAll()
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
    known = settings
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
  if (change.status) {
    void toolbar.sync(tabId, tab.url)
  }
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
