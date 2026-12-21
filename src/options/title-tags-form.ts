import { scopeIcon } from 'content/render/icons'
import { formatTitle } from 'content/render/title'
import { saveTags } from 'options/preferences'
import { ask, byId, fieldError, h, lucide } from 'options/ui'
import { Settings } from 'shared/settings'
import {
  DEFAULT_TITLE_TAGS,
  SCOPE_COLORS,
  SCOPE_ICONS,
  ScopeColor,
  ScopeIcon,
  scopeNameError,
  ScopeStyle,
  TitleTagSettings,
} from 'shared/title-tags'

const SAVE_DELAY_MS = 400
const SAMPLE_PROJECTS = ['WEB', 'API', 'APP', 'CLI']
const SAMPLE_TEXT = 'Replace the logger with a tracing module'
const capital = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1)

const editor = byId<HTMLFieldSetElement>('tag-editor')
const rows = byId('scopes')
const projectField = byId<HTMLInputElement>('project-separator')
const scopeField = byId<HTMLInputElement>('scope-separator')
const separatorError = byId('separator-error')

/** The settings from storage, with the valid edits of this page. Invalid input stays in its field only. */
let tags: TitleTagSettings = DEFAULT_TITLE_TAGS
/** The scope that the preview shows: the row that the user changed last. */
let previewIndex = 0
let saveTimer = 0
/** The editor part of the last value that this page saved. Its echo from storage does not redraw the rows. */
let saved = ''

const editorPart = (value: TitleTagSettings): string =>
  JSON.stringify([value.projectSeparator, value.scopeSeparator, value.scopes])

/** The preview uses the parser and the badge renderer of the board. */
function renderSample(): void {
  const scope = tags.scopes[previewIndex] ?? tags.scopes[0]
  const title = h('div', 'sample-title')
  const projects = SAMPLE_PROJECTS.join(tags.projectSeparator)

  title.textContent = `[${projects}${scope ? `${tags.scopeSeparator}${scope.name}` : ''}] ${SAMPLE_TEXT}`
  formatTitle(title, tags)
  byId('tag-sample').replaceChildren(title)
}

function scheduleSave(): void {
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    saved = editorPart(tags)
    void saveTags({
      projectSeparator: tags.projectSeparator,
      scopeSeparator: tags.scopeSeparator,
      scopes: tags.scopes,
    })
  }, SAVE_DELAY_MS)
}

function change(index: number, patch: Partial<ScopeStyle>): void {
  tags = { ...tags, scopes: tags.scopes.map((scope, other) => (other === index ? { ...scope, ...patch } : scope)) }
  previewIndex = index
  renderSample()
  scheduleSave()
}

/** The scope rows. Each row has its error line after it, so `rows.children` holds both. */
const scopeRows = (): HTMLElement[] => [...rows.querySelectorAll<HTMLElement>(':scope > .scope')]
const indexOf = (row: HTMLElement): number => scopeRows().indexOf(row)

function glyphSlot(icon: ScopeIcon): HTMLElement {
  const slot = h('span', 'glyph')
  const glyph = scopeIcon(icon)

  if (glyph) {
    slot.append(glyph)
  }

  return slot
}

function picker<T extends string>(values: readonly T[], selected: T, label: string): HTMLSelectElement {
  const field = h('select')

  field.name = label.toLowerCase().replaceAll(' ', '-')
  field.setAttribute('aria-label', label)
  for (const value of values) {
    field.append(new Option(capital(value), value, false, value === selected))
  }

  return field
}

function nameField(row: HTMLElement, scope: ScopeStyle, number: number): HTMLInputElement {
  const field = h('input')
  const message = h('p', 'error')

  message.id = `scope-error-${number}-${Math.random().toString(36).slice(2, 8)}`
  message.hidden = true
  message.setAttribute('role', 'alert')
  field.value = scope.name
  field.name = `scope-${number}`
  field.maxLength = 24
  field.spellcheck = false
  field.setAttribute('aria-label', `Scope ${number}`)
  field.setAttribute('aria-describedby', message.id)
  field.addEventListener('input', () => {
    const index = indexOf(row)
    const error = scopeNameError(field.value.trim(), tags.scopes, index)

    fieldError(field, message, error)
    if (error === null) {
      change(index, { name: field.value.trim() })
      row.querySelector('button')?.setAttribute('aria-label', `Remove scope ${field.value.trim()}`)
    }
  })
  // The field keeps a wrong value while the user types. It goes back to the saved name when the user leaves it.
  field.addEventListener('blur', () => {
    const current = tags.scopes[indexOf(row)]

    if (current && field.getAttribute('aria-invalid') === 'true') {
      field.value = current.name
      fieldError(field, message, null)
    }
  })
  row.after(message)

  return field
}

function scopeRow(scope: ScopeStyle, number: number): HTMLElement {
  const row = h('div', 'grid scope')
  const iconLabel = h('label', 'with-glyph')
  const colorLabel = h('label', 'with-glyph')
  const icon = picker(SCOPE_ICONS, scope.icon, `Icon of scope ${number}`)
  const color = picker(SCOPE_COLORS, scope.color, `Color of scope ${number}`)
  const dot = h('span', `dot jiragami-accent-${scope.color}`)
  const remove = h('button', 'bare')

  iconLabel.append(glyphSlot(scope.icon), icon)
  colorLabel.append(dot, color)
  icon.addEventListener('change', () => {
    iconLabel.firstElementChild?.replaceWith(glyphSlot(icon.value as ScopeIcon))
    change(indexOf(row), { icon: icon.value as ScopeIcon })
  })
  color.addEventListener('change', () => {
    dot.className = `dot jiragami-accent-${color.value}`
    change(indexOf(row), { color: color.value as ScopeColor })
  })
  remove.type = 'button'
  remove.setAttribute('aria-label', `Remove scope ${scope.name}`)
  remove.append(lucide('trash2'))
  remove.addEventListener('click', () => removeRow(row))
  row.append(iconLabel, colorLabel, remove)
  rows.append(row)
  row.prepend(nameField(row, scope, number))

  return row
}

function removeRow(row: HTMLElement): void {
  const index = indexOf(row)

  tags = { ...tags, scopes: tags.scopes.filter((_scope, other) => other !== index) }
  row.nextElementSibling?.remove()
  row.remove()
  previewIndex = Math.min(previewIndex, Math.max(tags.scopes.length - 1, 0))

  // The focus goes to the next row, or to the add button when the last row is gone.
  const next = rows.querySelectorAll<HTMLButtonElement>('.scope button')[index] ?? byId('add-scope')

  next.focus()
  renderSample()
  scheduleSave()
}

function drawRows(): void {
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const row = focused?.closest<HTMLElement>('.scope') ?? null
  const controls = (element: HTMLElement): HTMLElement[] => [
    ...element.querySelectorAll<HTMLElement>('input, select, button'),
  ]
  const rowIndex = row ? scopeRows().indexOf(row) : -1
  const controlIndex = row && focused ? controls(row).indexOf(focused) : -1

  rows.replaceChildren()
  tags.scopes.forEach((scope, index) => scopeRow(scope, index + 1))

  // A redraw from another tab keeps the focus on the same control of the same row.
  const again = scopeRows()[rowIndex]

  if (again && controlIndex >= 0) {
    controls(again)[controlIndex]?.focus()
  }
}

function separatorInput(): void {
  const project = projectField.value
  const scope = scopeField.value
  const bad = (value: string): boolean => value.length !== 1 || /[\s[\]]/.test(value)
  let error: string | null = null

  if (bad(project) || bad(scope)) {
    error = 'Each separator is one character: no space and no bracket.'
  } else if (project === scope) {
    error = 'Choose two different separators.'
  }
  fieldError(projectField, separatorError, error)
  fieldError(scopeField, separatorError, error)
  if (error === null) {
    tags = { ...tags, projectSeparator: project, scopeSeparator: scope }
    renderSample()
    scheduleSave()
  }
}

export function renderTitleTags(settings: Settings): void {
  const external = editorPart(settings.titleTags) !== editorPart(tags) && editorPart(settings.titleTags) !== saved

  tags = { ...settings.titleTags, ...(external || rows.childElementCount === 0 ? {} : pick(tags)) }
  editor.disabled = !settings.titleTags.enabled
  if (external || rows.childElementCount === 0) {
    projectField.value = tags.projectSeparator
    scopeField.value = tags.scopeSeparator
    fieldError(projectField, separatorError, null)
    previewIndex = Math.min(previewIndex, Math.max(tags.scopes.length - 1, 0))
    drawRows()
  }
  renderSample()
}

const pick = (value: TitleTagSettings): Partial<TitleTagSettings> => ({
  projectSeparator: value.projectSeparator,
  scopeSeparator: value.scopeSeparator,
  scopes: value.scopes,
})

function addScope(): void {
  let number = 1

  while (scopeNameError(`NEW${number}`, tags.scopes, -1) !== null) {
    number += 1
  }

  const scope: ScopeStyle = { name: `NEW${number}`, icon: 'tag', color: 'gray' }

  tags = { ...tags, scopes: [...tags.scopes, scope] }
  previewIndex = tags.scopes.length - 1

  const field = scopeRow(scope, tags.scopes.length).querySelector('input')

  field?.focus()
  field?.select()
  renderSample()
  scheduleSave()
}

export function initTitleTags(): void {
  projectField.addEventListener('input', separatorInput)
  scopeField.addEventListener('input', separatorInput)
  byId('add-scope').addEventListener('click', addScope)
  byId('reset-tags').addEventListener('click', () => {
    void ask({
      title: 'Reset title tags?',
      message: 'This puts back the default scopes and separators. The two switches stay as they are.',
      action: 'Reset',
    }).then((sure) => {
      if (sure) {
        void saveTags(pick(DEFAULT_TITLE_TAGS))
      }
    })
  })
}
