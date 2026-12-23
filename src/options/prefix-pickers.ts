import { prefixIcon } from 'content/render/icons'
import { h } from 'options/ui'
import { PREFIX_ICON_IDS, PREFIX_ICON_LABELS, PrefixIconId } from 'shared/prefix-icons'
import { PREFIX_COLOR_LABELS, PREFIX_COLORS, PrefixColor } from 'shared/title-prefixes'

export interface Picker<T extends string> {
  element: HTMLButtonElement
  set: (value: T) => void
}

const ARROW_STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
}
const ARROW_KEYS = new Set(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'Escape'])

let closeCurrent: (() => void) | null = null

function closePopover(): void {
  closeCurrent?.()
  closeCurrent = null
}

function moveFocus(event: KeyboardEvent, buttons: HTMLButtonElement[], trigger: HTMLButtonElement): void {
  if (!ARROW_KEYS.has(event.key)) {
    return
  }
  event.preventDefault()
  if (event.key === 'Escape') {
    closePopover()
    trigger.focus()

    return
  }

  const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
  let next = current

  if (event.key === 'Home') {
    next = 0
  } else if (event.key === 'End') {
    next = buttons.length - 1
  } else if (current >= 0) {
    next = (current + (ARROW_STEP[event.key] ?? 0) + buttons.length) % buttons.length
  }
  buttons[next]?.focus()
}

function placePopover(popover: HTMLElement, trigger: HTMLElement): void {
  const rect = trigger.getBoundingClientRect()
  const width = popover.offsetWidth || 260
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))

  popover.style.left = `${left}px`
  popover.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - popover.offsetHeight - 8)}px`
}

function attachPopover(trigger: HTMLButtonElement, popover: HTMLElement, label: string): void {
  closePopover()
  popover.className = `prefix-picker-popover ${label === 'Choose icon' ? 'icon-grid' : 'color-grid'}`
  popover.setAttribute('role', 'dialog')
  popover.setAttribute('aria-label', label)
  document.body.append(popover)
  placePopover(popover, trigger)
  trigger.setAttribute('aria-expanded', 'true')

  const outside = (event: PointerEvent): void => {
    if (!popover.contains(event.target as Node) && !trigger.contains(event.target as Node)) {
      closePopover()
    }
  }
  const reposition = (): void => placePopover(popover, trigger)
  const cleanup = (): void => {
    popover.remove()
    trigger.setAttribute('aria-expanded', 'false')
    document.removeEventListener('pointerdown', outside, true)
    window.removeEventListener('resize', reposition)
    window.removeEventListener('scroll', reposition, true)
  }

  closeCurrent = cleanup
  document.addEventListener('pointerdown', outside, true)
  window.addEventListener('resize', reposition)
  window.addEventListener('scroll', reposition, true)
}

function optionButton(label: string, selected: boolean, content: Node): HTMLButtonElement {
  const button = h('button', `prefix-picker-option${selected ? ' selected' : ''}`)

  button.type = 'button'
  button.setAttribute('aria-pressed', String(selected))
  button.setAttribute('aria-label', label)
  button.title = label
  button.append(content)

  return button
}

interface PopoverOptions<T extends string> {
  values: readonly T[]
  selected: T
  option: (value: T) => { label: string; content: Node }
  choose: (value: T) => void
  trigger: HTMLButtonElement
  label: string
}

function popoverGrid<T extends string>({ values, selected, option, choose, trigger, label }: PopoverOptions<T>): void {
  const popover = h('div')
  const buttons: HTMLButtonElement[] = []

  for (const value of values) {
    const { label: optionLabel, content } = option(value)
    const button = optionButton(optionLabel, value === selected, content)

    button.addEventListener('click', () => {
      choose(value)
      closePopover()
      trigger.focus()
    })
    buttons.push(button)
    popover.append(button)
  }
  popover.addEventListener('keydown', (event) => moveFocus(event, buttons, trigger))
  attachPopover(trigger, popover, label)
  buttons.find((button) => button.getAttribute('aria-pressed') === 'true')?.focus()
}

function pickerButton(change: () => void): HTMLButtonElement {
  const element = h('button', 'prefix-picker-button')

  element.type = 'button'
  element.setAttribute('aria-haspopup', 'dialog')
  element.setAttribute('aria-expanded', 'false')
  element.addEventListener('click', () => {
    if (element.getAttribute('aria-expanded') === 'true') {
      closePopover()
    } else {
      change()
    }
  })

  return element
}

/** A compact icon picker: a button with the current icon and a grid popover with the static registry. */
export function iconPicker(initial: PrefixIconId, onChange: (value: PrefixIconId) => void): Picker<PrefixIconId> {
  let value = initial
  const element = pickerButton(() => {
    popoverGrid({
      values: PREFIX_ICON_IDS,
      selected: value,
      option: (icon) => {
        const content = h('span', 'prefix-picker-icon')

        if (icon === 'none') {
          content.textContent = '-'
        } else {
          const glyph = prefixIcon(icon, 16)

          if (glyph) {
            content.append(glyph)
          }
        }

        return { label: PREFIX_ICON_LABELS[icon], content }
      },
      choose: (chosen) => {
        value = chosen
        show()
        onChange(chosen)
      },
      trigger: element,
      label: 'Choose icon',
    })
  })
  const show = (): void => {
    const glyph = value === 'none' ? null : prefixIcon(value, 16)

    element.replaceChildren()
    if (glyph) {
      element.append(glyph)
    } else {
      element.append(h('span', 'prefix-picker-none', '-'))
    }
    element.setAttribute('aria-label', `Icon: ${PREFIX_ICON_LABELS[value]}`)
    element.title = PREFIX_ICON_LABELS[value]
  }

  show()

  return {
    element,
    set: (next) => {
      value = next
      show()
    },
  }
}

function swatch(color: PrefixColor): HTMLElement {
  const dot = h('span', `prefix-picker-swatch jiragami-color-${color}`)

  dot.setAttribute('aria-hidden', 'true')

  return dot
}

/** A compact color picker: a swatch button with the current name and a popover with the semantic palette. */
export function colorPicker(initial: PrefixColor, onChange: (value: PrefixColor) => void): Picker<PrefixColor> {
  let value = initial
  const element = pickerButton(() => {
    popoverGrid({
      values: PREFIX_COLORS,
      selected: value,
      option: (color) => {
        const content = h('span', 'prefix-picker-color')

        content.append(swatch(color), h('span', 'prefix-picker-color-label', PREFIX_COLOR_LABELS[color]))

        return { label: PREFIX_COLOR_LABELS[color], content }
      },
      choose: (chosen) => {
        value = chosen
        show()
        onChange(chosen)
      },
      trigger: element,
      label: 'Choose color',
    })
  })
  const show = (): void => {
    element.replaceChildren(swatch(value), h('span', 'prefix-picker-color-name', PREFIX_COLOR_LABELS[value]))
    element.setAttribute('aria-label', `Color: ${PREFIX_COLOR_LABELS[value]}`)
    element.title = PREFIX_COLOR_LABELS[value]
  }

  show()

  return {
    element,
    set: (next) => {
      value = next
      show()
    },
  }
}
