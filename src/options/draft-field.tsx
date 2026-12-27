import { JSX } from 'preact'
import { useState } from 'preact/hooks'

import styles from 'options/options.module.scss'

interface DraftFieldProps {
  value: string
  /** Returns why the text cannot be saved, or null. */
  check?: (text: string) => string | null
  onSave: (text: string) => void
  id: string
  label: string
  describedBy?: string
  maxLength?: number
  placeholder?: string
}

/**
 * A text field that keeps what the user types, also while it is wrong. It saves only a valid value. On blur it shows
 * the saved value again.
 */
export function DraftField({ value, check, onSave, id, label, describedBy, ...rest }: DraftFieldProps): JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)
  const error = draft === null ? null : (check?.(draft) ?? null)

  return (
    <>
      <input
        {...rest}
        id={id}
        className={styles['text-field']}
        aria-label={label}
        aria-invalid={error === null ? undefined : true}
        aria-describedby={[error === null ? null : `${id}-error`, describedBy].filter(Boolean).join(' ') || undefined}
        spellcheck={false}
        value={draft ?? value}
        onInput={(event) => {
          const text = event.currentTarget.value

          setDraft(text)
          if ((check?.(text) ?? null) === null) {
            onSave(text)
          }
        }}
        onBlur={() => setDraft(null)}
      />
      {error !== null && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
