import { LUCIDE, LucideName } from 'options/lucide-icons'

const SVG = 'http://www.w3.org/2000/svg'

export function byId<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id)

  if (!found) {
    throw new Error(`options: #${id} is missing`)
  }

  return found as T
}

/** An element with a class and plain text. Text is never read as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)

  if (className) {
    element.className = className
  }
  if (text !== undefined) {
    element.textContent = text
  }

  return element
}

/** A decorative Lucide icon. The text or the label next to it says the same. */
export function lucide(name: LucideName): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg')

  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '2')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  for (const [tag, attributes] of LUCIDE[name]) {
    const child = document.createElementNS(SVG, tag)

    for (const [key, value] of Object.entries(attributes)) {
      child.setAttribute(key, value)
    }
    svg.append(child)
  }

  return svg
}

/** Puts the icons of the static page in place: `<i data-icon="globe"></i>`. */
export function placeIcons(root: ParentNode = document): void {
  for (const slot of root.querySelectorAll<HTMLElement>('[data-icon]')) {
    const name = slot.dataset.icon as LucideName

    if (name in LUCIDE && !slot.querySelector('svg')) {
      slot.append(lucide(name))
    }
  }
}

export interface Switch {
  element: HTMLButtonElement
  set: (on: boolean) => void
}

/** An on/off switch. `set` shows a value from storage and does not call `change`. */
export function makeSwitch(label: string, change: (on: boolean) => void): Switch {
  const element = h('button', 'switch')

  element.type = 'button'
  element.setAttribute('role', 'switch')
  element.setAttribute('aria-label', label)
  element.setAttribute('aria-checked', 'false')
  element.addEventListener('click', () => {
    const on = element.getAttribute('aria-checked') !== 'true'

    element.setAttribute('aria-checked', String(on))
    change(on)
  })

  return { element, set: (on) => element.setAttribute('aria-checked', String(on)) }
}

export interface Segments<T extends string> {
  element: HTMLElement
  set: (value: T) => void
}

/** A group of pill buttons with one pressed button. */
export function makeSegments<T extends string>(
  label: string,
  options: readonly (readonly [T, string])[],
  change: (value: T) => void
): Segments<T> {
  const element = h('div', 'seg')
  const set = (value: T): void => {
    for (const button of element.querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.value === value))
    }
  }

  element.setAttribute('role', 'group')
  element.setAttribute('aria-label', label)
  for (const [value, text] of options) {
    const button = h('button', '', text)

    button.type = 'button'
    button.value = value
    button.addEventListener('click', () => {
      set(value)
      change(value)
    })
    element.append(button)
  }

  return { element, set }
}

/** A row with a title, a hint and a control on the right. */
export function settingRow(title: string, hint: string, control: HTMLElement): HTMLElement {
  const row = h('div', 'row')
  const text = h('div')

  text.append(h('strong', '', title), h('p', '', hint))
  row.append(text, control)

  return row
}

interface AskInput {
  title: string
  message: string
  /** The confirm button. Without it, the dialog only informs and has one Close button. */
  action?: string
}

/** A modal dialog. Resolves true when the user confirms. The focus goes back to where it was. */
export function ask({ title, message, action }: AskInput): Promise<boolean> {
  const dialog = byId<HTMLDialogElement>('dialog')
  const cancel = byId<HTMLButtonElement>('dialog-cancel')
  const confirm = byId<HTMLButtonElement>('dialog-confirm')
  const back = document.activeElement instanceof HTMLElement ? document.activeElement : null

  byId('dialog-title').textContent = title
  byId('dialog-message').textContent = message
  cancel.hidden = action === undefined
  confirm.textContent = action ?? 'Close'
  dialog.returnValue = ''

  return new Promise((resolve) => {
    dialog.addEventListener(
      'close',
      () => {
        back?.focus()
        resolve(action !== undefined && dialog.returnValue === 'yes')
      },
      { once: true }
    )
    dialog.showModal()
    ;(action === undefined ? confirm : cancel).focus()
  })
}

let toastTimer = 0

/** A short message at the bottom of the page. Screen readers read it. */
export function toast(message: string): void {
  const element = byId('toast')

  element.textContent = message
  element.hidden = false
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    element.hidden = true
  }, 2600)
}

/** Shows or clears the error of a field without moving the focus or the cursor. */
export function fieldError(field: HTMLInputElement, message: HTMLElement, error: string | null): void {
  message.textContent = error ?? ''
  message.hidden = error === null
  if (error === null) {
    field.removeAttribute('aria-invalid')
  } else {
    field.setAttribute('aria-invalid', 'true')
  }
}
