import { JSX } from 'preact'
import { useCallback, useEffect, useRef, useState } from 'preact/hooks'

import styles from 'options/options.module.scss'

export interface AskInput {
  title: string
  message: string
  /** The confirm button. Without it, the dialog only informs and has one Close button. */
  action?: string
}

export type Ask = (input: AskInput) => Promise<boolean>

interface Pending extends AskInput {
  resolve: (sure: boolean) => void
  back: HTMLElement | null
}

function ConfirmDialog({ pending, close }: { pending: Pending; close: (sure: boolean) => void }): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const firstRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
    firstRef.current?.focus()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="card"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-message"
      onClose={() => close(false)}
    >
      <h2 id="dialog-title">{pending.title}</h2>
      <p id="dialog-message">{pending.message}</p>
      <div className={styles['dialog-actions']}>
        {pending.action !== undefined && (
          <button ref={firstRef} type="button" className="button" onClick={() => close(false)}>
            Cancel
          </button>
        )}
        <button
          ref={pending.action === undefined ? firstRef : undefined}
          type="button"
          className="button primary"
          onClick={() => close(true)}
        >
          {pending.action ?? 'Close'}
        </button>
      </div>
    </dialog>
  )
}

/** A modal dialog. `ask` resolves true when the user confirms. The focus goes back to where it was. */
export function useConfirm(): { ask: Ask; dialog: JSX.Element | null } {
  const [pending, setPending] = useState<Pending | null>(null)
  const ask = useCallback<Ask>(
    (input) =>
      new Promise((resolve) => {
        const back = document.activeElement instanceof HTMLElement ? document.activeElement : null

        setPending({ ...input, resolve, back })
      }),
    []
  )
  const close = (sure: boolean): void => {
    setPending(null)
    pending?.resolve(sure && pending.action !== undefined)
    pending?.back?.focus()
  }

  return { ask, dialog: pending && <ConfirmDialog pending={pending} close={close} /> }
}
