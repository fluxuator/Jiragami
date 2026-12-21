import { toMatchPattern } from 'shared/domains'
import { iconPath } from 'shared/icon-themes'
import { loadSettings, saveSettings, Settings } from 'shared/settings'

const SCRIPT_ID = 'jiragami'

function renderBadge({ enabled, iconTheme }: Settings): Promise<void[]> {
  return Promise.all([
    chrome.action.setIcon({ path: { 16: iconPath(iconTheme, 16), 32: iconPath(iconTheme, 32) } }),
    chrome.action.setBadgeText({ text: enabled ? '' : 'off' }),
    chrome.action.setTitle({ title: `Jiragami: ${enabled ? 'on' : 'off'}` }),
  ])
}

/** The content script is registered for exactly the configured domains. No domain, no script. */
async function syncContentScript({ domains }: Settings): Promise<void> {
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
  const matches = granted.filter(({ ok }) => ok).map(({ match }) => match)

  if (matches.length === 0) {
    return
  }
  await chrome.scripting.registerContentScripts([
    { id: SCRIPT_ID, js: ['content.js'], matches, runAt: 'document_idle' },
  ])
}

async function refresh(): Promise<void> {
  const settings = await loadSettings()

  await Promise.all([renderBadge(settings), syncContentScript(settings)])
}

chrome.runtime.onInstalled.addListener(() => void refresh())
chrome.runtime.onStartup.addListener(() => void refresh())
chrome.permissions.onAdded.addListener(() => void refresh())
chrome.storage.onChanged.addListener(() => void refresh())

chrome.action.onClicked.addListener(() => {
  void loadSettings().then((settings) => saveSettings({ enabled: !settings.enabled }))
})
