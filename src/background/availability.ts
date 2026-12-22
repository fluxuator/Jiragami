import { WILDCARD } from 'shared/domains'
import { Settings } from 'shared/settings'

const RULE_ID = 'jiragami-sites'
let pending: Promise<void> = Promise.resolve()

/** Chrome can enable the action on matching pages without reading the user's browsing history. */
export function syncAvailability({ domains }: Settings): Promise<void> {
  const task = pending.then(() => update(domains))

  pending = task.catch(() => undefined)

  return task
}

async function update(domains: string[]): Promise<void> {
  const sites = [...new Set(['*.atlassian.net', ...domains])]
  const conditions = sites.flatMap((site) => {
    const host = site.startsWith(WILDCARD) ? { hostSuffix: `.${site.slice(WILDCARD.length)}` } : { hostEquals: site }
    const pageUrl = { ...host, schemes: ['https'] }

    return [
      new chrome.declarativeContent.PageStateMatcher({ pageUrl: { ...pageUrl, pathContains: '/board' } }),
      new chrome.declarativeContent.PageStateMatcher({ pageUrl, css: ['[data-board-card-link]'] }),
    ]
  })

  await new Promise<void>((resolve, reject) => {
    chrome.declarativeContent.onPageChanged.removeRules([RULE_ID], () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else {
        resolve()
      }
    })
  })
  await new Promise<void>((resolve, reject) => {
    chrome.declarativeContent.onPageChanged.addRules(
      [{ id: RULE_ID, conditions, actions: [new chrome.declarativeContent.ShowAction()] }],
      () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
        } else {
          resolve()
        }
      }
    )
  })
}
