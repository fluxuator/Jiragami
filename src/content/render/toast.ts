import { el } from 'content/render/dom'

import styles from 'content/render/styles.module.scss'

export type ToastTone = 'success' | 'warning' | 'error'

const DURATION_MS: Record<ToastTone, number> = { success: 5000, warning: 9000, error: 9000 }
let current: { element: HTMLElement; timer: ReturnType<typeof setTimeout> } | null = null

/** A short message at the bottom of the page. Screen readers read it. A new message replaces the old one. */
export function showToast(text: string, tone: ToastTone = 'success'): void {
  if (current) {
    clearTimeout(current.timer)
    current.element.remove()
  }

  const element = el('div', `${styles.toast} ${styles[`toast-${tone}`]}`)
  const close = el('button', styles['toast-close']!, '×')

  element.setAttribute('role', 'status')
  element.setAttribute('aria-live', 'polite')
  close.type = 'button'
  close.setAttribute('aria-label', 'Close the message')
  close.addEventListener('click', () => {
    element.remove()
  })
  element.append(el('span', styles['toast-text']!, text), close)
  document.body.append(element)
  current = { element, timer: setTimeout(() => element.remove(), DURATION_MS[tone]) }
}
