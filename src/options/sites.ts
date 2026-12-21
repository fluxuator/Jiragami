import { ask, byId, fieldError, h, lucide, makeSwitch } from 'options/ui'
import { readSite } from 'shared/domains'
import { isGranted, requestAccess, revokeAccess } from 'shared/permissions'
import { isSiteEnabled, loadSettings, saveSettings, Settings, withSite } from 'shared/settings'

const list = byId('sites')
const input = byId<HTMLInputElement>('site-input')
const add = byId<HTMLButtonElement>('site-add')
const error = byId('site-error')

/** One row: the entry, its state, the switch (the same as the toolbar button) and the remove button. */
function siteRow(entry: string, settings: Settings, granted: boolean): HTMLElement {
  const enabled = isSiteEnabled(settings, entry)
  const row = h('div', 'row site')
  const text = h('div', 'space')
  const state = h('div', `state${granted ? (enabled ? '' : ' off') : ' blocked'}`)
  const toggle = makeSwitch(`Enable Jiragami on ${entry}`, (on) => {
    void loadSettings().then((fresh) => saveSettings({ disabledSites: withSite(fresh.disabledSites, entry, on) }))
  })
  const remove = h('button', 'bare')

  state.textContent = granted ? (enabled ? 'Enabled' : 'Disabled') : 'No access. Chrome blocks this site.'
  text.append(h('code', '', entry), state)
  if (!granted) {
    const grant = h('button', 'bare link', 'Allow access')

    grant.type = 'button'
    // The request must run in the click, before any other await.
    grant.addEventListener('click', () => void requestAccess(entry).then(refresh))
    text.append(grant)
  }
  toggle.set(enabled)
  remove.type = 'button'
  remove.setAttribute('aria-label', `Remove ${entry}`)
  remove.append(lucide('trash2'))
  remove.addEventListener('click', () => void removeSite(entry))
  row.dataset.host = entry
  row.append(text, toggle.element, remove)

  return row
}

async function removeSite(entry: string): Promise<void> {
  const sure = await ask({
    title: 'Remove this site?',
    message: `${entry}\n\nJiragami stops running on it and Chrome access is revoked. You can add it again later.`,
    action: 'Remove',
  })

  if (!sure) {
    return
  }

  const settings = await loadSettings()
  const domains = settings.domains.filter((domain) => domain !== entry)

  await saveSettings({
    domains,
    disabledSites: settings.disabledSites.filter((domain) => domain !== entry),
  })
  await revokeAccess(entry, domains)
  await refresh()
}

let shown = ''
/** The entries on the page. The add button reads them without an await, so Chrome sees the click. */
let entries: string[] = []

/** Draws the list again only when the entries, their states or their access changed. */
export async function renderSites(settings: Settings): Promise<void> {
  const access = await Promise.all(settings.domains.map((entry) => isGranted(entry)))
  const signature = JSON.stringify([settings.domains, settings.disabledSites, access])

  entries = settings.domains
  byId('site-count').textContent = String(settings.domains.length)
  byId('no-sites').hidden = settings.domains.length > 0
  if (signature === shown) {
    return
  }
  shown = signature

  const focused = document.activeElement?.closest<HTMLElement>('.site')
  const focusHost = focused?.dataset.host
  const focusIndex = focused ? [...focused.querySelectorAll('button')].indexOf(document.activeElement as never) : -1

  list.replaceChildren(...settings.domains.map((entry, index) => siteRow(entry, settings, access[index] === true)))
  // A redraw keeps the focus on the same control of the same site.
  if (focusHost) {
    list
      .querySelector(`[data-host="${CSS.escape(focusHost)}"]`)
      ?.querySelectorAll('button')
      [focusIndex]?.focus()
  }
}

const refresh = (): Promise<void> => loadSettings().then(renderSites)

/** A wildcard grant reaches every site under the parent, so the user confirms it in words first. */
const confirmWide = (entry: string): Promise<boolean> =>
  ask({
    title: `Allow every site under ${entry.slice(2)}?`,
    message:
      `${entry} covers every host under that domain. Jiragami will run on all of them, and Chrome will ask for ` +
      'access to the whole range. You can remove the entry at any time.',
    action: 'Allow',
  })

async function addSite(): Promise<void> {
  const read = readSite(input.value, entries)

  if ('error' in read) {
    fieldError(input, error, read.error)

    return
  }

  // Jiragami asks for this entry only, never for all sites. For a wildcard the confirm dialog comes first.
  if (read.broad && !(await confirmWide(read.entry))) {
    return
  }

  const granted = await requestAccess(read.entry)

  if (!granted) {
    fieldError(input, error, 'Chrome did not allow access to this site. Jiragami did not add it.')

    return
  }

  const fresh = await loadSettings()

  await saveSettings({ domains: [...new Set([...fresh.domains, read.entry])] })
  input.value = ''
  add.disabled = true
  fieldError(input, error, null)
}

export function initSites(): void {
  input.addEventListener('input', () => {
    add.disabled = input.value.trim() === ''
    fieldError(input, error, null)
  })
  byId<HTMLFormElement>('add-site').addEventListener('submit', (event) => {
    event.preventDefault()
    void addSite()
  })
  byId('sites-help').addEventListener('click', () => {
    void ask({
      title: 'Allowed websites',
      message:
        'Add one Jira site, for example your-team.atlassian.net, or a wildcard such as *.atlassian.net for every ' +
        'site under that domain. A wildcard reaches more sites, so Jiragami asks you to confirm it.\n\nThe switch ' +
        'turns Jiragami off for the entry and keeps it in the list. The toolbar button does the same for the open site.',
    })
  })
  chrome.permissions.onAdded.addListener(() => void refresh())
  chrome.permissions.onRemoved.addListener(() => void refresh())
}
