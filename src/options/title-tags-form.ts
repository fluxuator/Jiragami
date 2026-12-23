import { TitleBadgesView } from 'content/render/title'
import { initDevProfileAction } from 'options/dev-profile'
import { saveTags } from 'options/preferences'
import { colorPicker, iconPicker, Picker } from 'options/prefix-pickers'
import { renderPreview } from 'options/title-tags-preview'
import { ask, byId, fieldError, h, makeSegments, makeSwitch, Segments, settingRow, Switch } from 'options/ui'
import { createElement, render } from 'preact'
import {
  DEFAULT_TITLE_TAGS,
  newPrefixRuleId,
  normalizePrefix,
  PrefixColor,
  PrefixDetection,
  PrefixIconId,
  PrefixRule,
  prefixRuleError,
  regexError,
  TitlePrefixMatch,
  TitleTagDisplay,
  TitleTags,
  TitleTagSettings,
  UnknownPrefixMode,
} from 'shared/title-prefixes'

const SAVE_DELAY_MS = 400

interface RuleRow {
  item: HTMLElement
  prefix: HTMLInputElement
  label: HTMLInputElement
  error: HTMLElement
  icon: Picker<PrefixIconId>
  color: Picker<PrefixColor>
  preview: HTMLElement
}

const editor = byId<HTMLFieldSetElement>('tag-editor')
const rulesBox = byId('prefix-rules')
const regexRow = byId('prefix-regex-row')
const regexField = byId<HTMLInputElement>('prefix-regex')
const regexMessage = byId('regex-error')
let enableSwitch: Switch | null = null
let iconsSwitch: Switch | null = null
let removeSwitch: Switch | null = null
let detection: Segments<PrefixDetection> | null = null
let unknown: Segments<UnknownPrefixMode> | null = null
let display: Segments<TitleTagDisplay> | null = null
let tags: TitleTagSettings = DEFAULT_TITLE_TAGS
let saved = JSON.stringify(DEFAULT_TITLE_TAGS)
let saveTimer = 0
const rows = new Map<string, RuleRow>()

const signature = (value: TitleTagSettings): string => JSON.stringify(value)
const indexOfRule = (id: string): number => tags.rules.findIndex((rule) => rule.id === id)

function scheduleSave(): void {
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    saved = signature(tags)
    void saveTags(tags)
  }, SAVE_DELAY_MS)
}

function updateTags(patch: Partial<TitleTagSettings>): void {
  tags = { ...tags, ...patch }
  refreshPreviews()
  scheduleSave()
}

function updateRule(id: string, patch: Partial<PrefixRule>): void {
  tags = {
    ...tags,
    rules: tags.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
  }
  refreshPreviews()
  scheduleSave()
}

function matchOf(rule: PrefixRule): TitlePrefixMatch {
  return {
    id: rule.id,
    prefix: rule.prefix,
    label: rule.label || rule.prefix,
    icon: rule.icon,
    color: rule.color,
  }
}

function renderRulePreview(row: RuleRow, rule: PrefixRule): void {
  const tagsOfBadge: TitleTags = { prefix: '', rest: '', badges: [matchOf(rule)] }
  const previewSettings: TitleTagSettings = { ...tags, display: 'individual' }

  render(createElement(TitleBadgesView, { tags: tagsOfBadge, settings: previewSettings }), row.preview)
}

function refreshRulePreviews(): void {
  for (const rule of tags.rules) {
    const row = rows.get(rule.id)

    if (row) {
      renderRulePreview(row, rule)
    }
  }
}

function refreshPreviews(): void {
  refreshRulePreviews()
  renderPreview(tags)
}

function updateRuleField(row: RuleRow, id: string, patch: Partial<PrefixRule>): void {
  updateRule(id, patch)

  const rule = tags.rules.find((item) => item.id === id)

  if (rule) {
    renderRulePreview(row, rule)
  }
}

function prefixInput(row: RuleRow, rule: PrefixRule): HTMLInputElement {
  const field = h('input')
  const index = (): number => indexOfRule(rule.id)

  field.value = rule.prefix
  field.maxLength = 48
  field.spellcheck = false
  field.setAttribute('aria-label', `Prefix of rule ${index() + 1}`)
  field.setAttribute('aria-describedby', row.error.id)
  field.addEventListener('input', () => {
    const current = indexOfRule(rule.id)
    const error = prefixRuleError(field.value, tags.rules, current)

    fieldError(field, row.error, error)
    if (error === null) {
      const trimmed = field.value.trim()

      updateRuleField(row, rule.id, { prefix: trimmed })
      row.item.dataset.normalized = normalizePrefix(trimmed)
    }
  })
  field.addEventListener('blur', () => {
    const current = tags.rules.find((item) => item.id === rule.id)

    if (current && field.getAttribute('aria-invalid') === 'true') {
      field.value = current.prefix
      fieldError(field, row.error, null)
    } else if (current) {
      field.value = current.prefix
    }
  })

  return field
}

function labelInput(rule: PrefixRule): HTMLInputElement {
  const field = h('input')

  field.value = rule.label
  field.maxLength = 48
  field.spellcheck = false
  field.placeholder = 'Optional label'
  field.setAttribute('aria-label', `Label of rule ${normalizePrefix(rule.prefix) || 'new'}`)
  field.addEventListener('input', () => updateRule(rule.id, { label: field.value.trim() }))

  return field
}

function removeRule(row: RuleRow, id: string): void {
  const index = indexOfRule(id)
  const nextId = tags.rules[index + 1]?.id ?? tags.rules[index - 1]?.id

  rows.delete(id)
  row.item.remove()
  tags = { ...tags, rules: tags.rules.filter((rule) => rule.id !== id) }
  refreshPreviews()
  scheduleSave()

  const nextRow = nextId ? rows.get(nextId) : undefined

  ;(nextRow?.prefix ?? byId<HTMLButtonElement>('add-rule')).focus()
}

function ruleRow(rule: PrefixRule): RuleRow {
  const item = h('div', 'rule-item')
  const grid = h('div', 'grid rule')
  const error = h('p', 'error')
  const preview = h('span', 'rule-preview-badge')
  const icon = iconPicker(rule.icon, (value) => updateRuleField(row, rule.id, { icon: value }))
  const color = colorPicker(rule.color, (value) => updateRuleField(row, rule.id, { color: value }))
  const remove = h('button', 'bare')
  const row = {
    item,
    prefix: document.createElement('input'),
    label: document.createElement('input'),
    error,
    icon,
    color,
    preview,
  }

  error.id = `prefix-error-${rule.id}`
  error.hidden = true
  error.setAttribute('role', 'alert')
  item.dataset.ruleId = rule.id
  row.prefix = prefixInput(row, rule)
  row.label = labelInput(rule)
  remove.type = 'button'
  remove.setAttribute('aria-label', `Remove rule ${rule.prefix}`)
  remove.textContent = 'x'
  remove.addEventListener('click', () => removeRule(row, rule.id))
  grid.append(row.prefix, row.label, icon.element, color.element, remove)
  item.append(grid, preview, error)
  rulesBox.append(item)
  rows.set(rule.id, row)
  renderRulePreview(row, rule)

  return row
}

function drawRules(): void {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const activeRow = active?.closest<HTMLElement>('.rule-item')
  const focusedId = activeRow?.dataset.ruleId
  const controlIndex =
    activeRow && active ? [...activeRow.querySelectorAll<HTMLElement>('input, button')].indexOf(active) : -1

  rows.clear()
  rulesBox.replaceChildren()
  for (const rule of tags.rules) {
    ruleRow(rule)
  }
  if (focusedId && controlIndex >= 0) {
    const row = rows.get(focusedId)
    const controls = row ? [...row.item.querySelectorAll<HTMLElement>('input, button')] : []

    controls[controlIndex]?.focus()
  }
}

function addRule(): void {
  let number = 1

  while (prefixRuleError(`NEW${number}`, tags.rules, -1) !== null) {
    number += 1
  }

  const rule: PrefixRule = {
    id: newPrefixRuleId(tags.rules),
    prefix: `NEW${number}`,
    label: '',
    icon: 'none',
    color: 'neutral',
  }

  tags = { ...tags, rules: [...tags.rules, rule] }

  const row = ruleRow(rule)
  const input = row.prefix

  refreshRulePreviews()
  renderPreview(tags)
  scheduleSave()
  input.focus()
  input.select()
}

function resetTo(next: TitleTagSettings): void {
  tags = next
  drawRules()
  syncControls()
  refreshPreviews()
  scheduleSave()
}

function resetTags(): void {
  resetTo({ ...DEFAULT_TITLE_TAGS, rules: [] })
}

function onRegexInput(): void {
  const error = regexError(regexField.value)

  fieldError(regexField, regexMessage, error)
  if (error === null) {
    updateTags({ regex: regexField.value })
  }
}

function onRegexBlur(): void {
  if (regexField.getAttribute('aria-invalid') === 'true') {
    regexField.value = tags.regex
    fieldError(regexField, regexMessage, null)
  }
}

function syncControls(): void {
  enableSwitch?.set(tags.enabled)
  iconsSwitch?.set(tags.showIcons)
  removeSwitch?.set(tags.removePrefixes)
  detection?.set(tags.detection)
  unknown?.set(tags.unknown)
  display?.set(tags.display)
  editor.disabled = !tags.enabled
  regexRow.hidden = tags.detection !== 'regex'
  if (document.activeElement !== regexField) {
    regexField.value = tags.regex
    fieldError(regexField, regexMessage, null)
  }
}

function syncFromStorage(next: TitleTagSettings): void {
  const text = signature(next)

  if (text !== saved && text !== signature(tags)) {
    tags = next
    saved = text
    drawRules()
  }
  syncControls()
  refreshPreviews()
}

export function renderTitleTags(settings: { titleTags: TitleTagSettings }): void {
  syncFromStorage(settings.titleTags)
}

function initControls(): void {
  enableSwitch = makeSwitch('Enable title prefixes', (on) => updateTags({ enabled: on }))
  iconsSwitch = makeSwitch('Show icons', (on) => updateTags({ showIcons: on }))
  removeSwitch = makeSwitch('Hide prefixes in titles', (on) => updateTags({ removePrefixes: on }))
  detection = makeSegments<PrefixDetection>(
    'Detection format',
    [
      ['brackets', 'Brackets'],
      ['regex', 'Custom regex'],
    ],
    (value) => {
      updateTags({ detection: value })
      syncControls()
    }
  )
  unknown = makeSegments<UnknownPrefixMode>(
    'Unknown prefix',
    [
      ['neutral', 'Neutral badge'],
      ['keep', 'Keep in summary'],
    ],
    (value) => updateTags({ unknown: value })
  )
  display = makeSegments<TitleTagDisplay>(
    'Badge appearance',
    [
      ['auto', 'Automatic'],
      ['individual', 'Individual'],
      ['compact', 'Compact'],
    ],
    (value) => updateTags({ display: value })
  )
  byId('prefix-enable-row').replaceWith(
    settingRow(
      'Enable title prefixes',
      'Turn prefix detection on or off. Jira keeps the original summary either way.',
      enableSwitch.element
    )
  )
  byId('prefix-detection-row').append(detection.element)
  byId('prefix-unknown-row').append(unknown.element)
  byId('prefix-display-row').append(display.element)
  byId('prefix-icons-row').replaceWith(
    settingRow('Show icons', 'Add the rule icon to each matching badge.', iconsSwitch.element)
  )
  byId('prefix-remove-row').replaceWith(
    settingRow(
      'Hide prefixes in titles',
      'Visually hide the prefix text. The exact Jira summary stays in the page.',
      removeSwitch.element
    )
  )
  regexField.addEventListener('input', onRegexInput)
  regexField.addEventListener('blur', onRegexBlur)
  byId('add-rule').addEventListener('click', addRule)
  byId('reset-tags').addEventListener('click', () => {
    void ask({
      title: 'Reset title prefixes?',
      message: 'This puts back the default detection and appearance. The rules are removed.',
      action: 'Reset',
    }).then((sure) => {
      if (sure) {
        resetTags()
      }
    })
  })
}

export function initTitleTags(): void {
  initControls()
  syncControls()
  drawRules()
  refreshPreviews()
  initDevProfileAction(resetTo)
}
