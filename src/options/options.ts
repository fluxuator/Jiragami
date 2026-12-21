import { normalizeDomain, toMatchPattern } from 'shared/domains'
import { ICON_THEME_LABELS, ICON_THEMES, iconPath } from 'shared/icon-themes'
import { loadSettings, saveSettings } from 'shared/settings'

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id)

  if (!found) {
    throw new Error(`options: #${id} is missing`)
  }

  return found as T
}

const list = element<HTMLUListElement>('domains')
const message = element<HTMLElement>('message')
const input = element<HTMLInputElement>('domain-input')
const collapseDefault = element<HTMLInputElement>('collapse-default')

function renderThemes(selected: string): void {
  const group = element<HTMLElement>('icon-themes')

  group.querySelectorAll('label').forEach((label) => label.remove())
  for (const theme of ICON_THEMES) {
    const label = document.createElement('label')
    const radio = document.createElement('input')
    const image = document.createElement('img')

    radio.type = 'radio'
    radio.name = 'icon-theme'
    radio.value = theme
    radio.checked = theme === selected
    radio.addEventListener('change', () => void saveSettings({ iconTheme: theme }))
    image.src = `/${iconPath(theme, 48)}`
    image.alt = ''
    image.width = 48
    image.height = 48
    label.append(image, radio, document.createTextNode(ICON_THEME_LABELS[theme]))
    group.append(label)
  }
}

async function render(): Promise<void> {
  const settings = await loadSettings()

  collapseDefault.checked = settings.collapseByDefault
  renderThemes(settings.iconTheme)
  list.replaceChildren(
    ...settings.domains.map((domain) => {
      const item = document.createElement('li')
      const remove = document.createElement('button')

      remove.type = 'button'
      remove.textContent = 'Remove'
      remove.addEventListener('click', () => {
        void saveSettings({ domains: settings.domains.filter((other) => other !== domain) }).then(render)
      })
      item.append(document.createTextNode(domain), remove)

      return item
    })
  )
}

async function addDomain(raw: string): Promise<void> {
  const domain = normalizeDomain(raw)

  if (!domain) {
    message.textContent = 'That is not a domain, for example your-team.atlassian.net.'

    return
  }

  // Must run inside the click handler's user gesture, before any other await.
  const granted = await chrome.permissions.request({ origins: [toMatchPattern(domain)] })

  if (!granted) {
    message.textContent = 'Chrome did not grant access to that domain.'

    return
  }

  const settings = await loadSettings()

  await saveSettings({ domains: [...new Set([...settings.domains, domain])] })
  message.textContent = ''
  input.value = ''
  await render()
}

element<HTMLFormElement>('add-form').addEventListener('submit', (event) => {
  event.preventDefault()
  void addDomain(input.value)
})
collapseDefault.addEventListener('change', () => {
  void saveSettings({ collapseByDefault: collapseDefault.checked })
})
void render()
