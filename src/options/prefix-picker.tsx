import { PrefixGlyph } from 'content/render/icons'
import { ComponentChildren, JSX, TargetedKeyboardEvent } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { PREFIX_ICON_IDS, PREFIX_ICON_LABELS, PrefixIconId } from 'shared/prefix-icons'
import { PREFIX_COLOR_LABELS, PREFIX_COLORS, PrefixColor } from 'shared/title-prefixes'

import tagStyles from 'content/render/title-tags.module.scss'
import styles from 'options/options.module.scss'

const ARROW_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
const KEYS = new Set([...Object.keys(ARROW_STEP), 'Home', 'End', 'Escape'])

interface PickerProps<T extends string> {
  value: T
  values: readonly T[]
  labels: Record<T, string>
  /** "Icon" or "Color": the accessible names of the button and the popover start with it. */
  kind: 'Icon' | 'Color'
  option: (value: T) => ComponentChildren
  button: ComponentChildren
  onChange: (value: T) => void
}

function nextIndex(key: string, current: number, length: number): number {
  if (key === 'Home') {
    return 0
  }
  if (key === 'End') {
    return length - 1
  }

  return current < 0 ? current : (current + (ARROW_STEP[key] ?? 0) + length) % length
}

function place(popover: HTMLElement, trigger: HTMLElement): void {
  const rect = trigger.getBoundingClientRect()
  const width = popover.offsetWidth || 260

  popover.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`
  popover.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - popover.offsetHeight - 8)}px`
}

/** A compact picker: a button with the current value and a grid popover. */
function Picker<T extends string>(props: PickerProps<T>): JSX.Element {
  const { value, values, labels, kind, option, button, onChange } = props
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const close = (): void => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  useLayoutEffect(() => {
    if (open && popoverRef.current && triggerRef.current) {
      place(popoverRef.current, triggerRef.current)
      popoverRef.current.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }

    const outside = (event: PointerEvent): void => {
      const target = event.target as Node

      if (!popoverRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    const reposition = (): void => {
      if (popoverRef.current && triggerRef.current) {
        place(popoverRef.current, triggerRef.current)
      }
    }

    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)

    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open])

  const move = (event: TargetedKeyboardEvent<HTMLButtonElement>): void => {
    if (!KEYS.has(event.key)) {
      return
    }
    event.preventDefault()
    if (event.key === 'Escape') {
      close()

      return
    }

    const buttons = [...(popoverRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const current = buttons.findIndex((item) => item === document.activeElement)

    buttons[nextIndex(event.key, current, buttons.length)]?.focus()
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles['prefix-picker-button']} ${kind === 'Color' ? styles.color : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${kind}: ${labels[value]}`}
        title={labels[value]}
        onClick={() => setOpen(!open)}
      >
        {button}
      </button>
      {open && (
        <div
          ref={popoverRef}
          className={`${styles['prefix-picker-popover']} ${styles[kind === 'Color' ? 'color-grid' : 'icon-grid']}`}
          role="dialog"
          aria-label={`Choose ${kind.toLowerCase()}`}
        >
          {values.map((item) => (
            <button
              key={item}
              type="button"
              className={styles['prefix-picker-option']}
              aria-pressed={item === value}
              onKeyDown={move}
              aria-label={labels[item]}
              title={labels[item]}
              onClick={() => {
                onChange(item)
                close()
              }}
            >
              {option(item)}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

const glyph = (icon: PrefixIconId): JSX.Element =>
  icon === 'none' ? <span className={styles['prefix-picker-none']}>-</span> : <PrefixGlyph name={icon} size={16} />

export function IconPicker(props: { value: PrefixIconId; onChange: (value: PrefixIconId) => void }): JSX.Element {
  return (
    <Picker
      {...props}
      kind="Icon"
      values={PREFIX_ICON_IDS}
      labels={PREFIX_ICON_LABELS}
      option={glyph}
      button={glyph(props.value)}
    />
  )
}

const swatch = (color: PrefixColor): JSX.Element => (
  <span className={`${styles['prefix-picker-swatch']} ${tagStyles[`color-${color}`]}`} aria-hidden="true" />
)

export function ColorPicker(props: { value: PrefixColor; onChange: (value: PrefixColor) => void }): JSX.Element {
  return (
    <Picker
      {...props}
      kind="Color"
      values={PREFIX_COLORS}
      labels={PREFIX_COLOR_LABELS}
      option={(color) => (
        <span className={styles['prefix-picker-color']}>
          {swatch(color)}
          <span>{PREFIX_COLOR_LABELS[color]}</span>
        </span>
      )}
      button={
        <>
          {swatch(props.value)}
          <span className="secondary">{PREFIX_COLOR_LABELS[props.value]}</span>
        </>
      }
    />
  )
}
