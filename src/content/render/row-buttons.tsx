import { shieldProps, swallow } from 'content/render/dom'
import { Icon } from 'content/render/icons'
import { JSX } from 'preact'

import styles from 'content/render/styles.module.scss'

interface GatherProps {
  keys: string[]
  busy: boolean
  onGather: (keys: string[]) => void
}

const GATHERING = 'Gathering subtasks…'

/** The button that moves the subtasks under the parent. It sits after the summary, and shows while a subtask is loose. */
export function GatherButton({ keys, busy, onGather }: GatherProps): JSX.Element {
  return (
    <button
      type="button"
      className={styles.gather}
      aria-busy={busy}
      // Not `disabled`: that would drop the keyboard focus while Jira works.
      aria-disabled={busy}
      data-jiragami-own=""
      title={busy ? GATHERING : 'Gather subtasks'}
      aria-label={busy ? GATHERING : 'Gather subtasks'}
      {...shieldProps}
      onClick={(event) => {
        swallow(event)
        if (!busy) {
          onGather(keys)
        }
      }}
    >
      {busy ? <span className={styles.spinner} /> : <Icon name="gather" size={14} />}
    </button>
  )
}

/** The button was just pressed: `fold.ts` holds its icon so the hover preview does not hide the new state. */
const release = (event: Event): void => (event.currentTarget as HTMLElement).removeAttribute('data-jiragami-held')

/** Once every subtask stands under the parent, the same place hides those cards and shows them again. */
export function VisibilityButton({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }): JSX.Element {
  return (
    <button
      type="button"
      className={styles.gather}
      data-jiragami-own=""
      data-jiragami-toggle=""
      aria-expanded={!hidden}
      title={hidden ? 'Show subtasks' : 'Hide subtasks'}
      aria-label={hidden ? 'Show subtasks' : 'Hide subtasks'}
      {...shieldProps}
      onClick={(event) => {
        swallow(event)
        onToggle()
      }}
      onPointerLeave={release}
      onBlur={release}
    >
      <Icon name="eye" size={14} />
      <Icon name="eye-slash" size={14} className={styles['eye-slash']} />
    </button>
  )
}
