import { Category } from 'content/issue-info'
import { mount } from 'content/render/mount'
import { navigate, openPopover, Popover } from 'content/render/popover'
import { StatusActions } from 'content/status-actions'
import { Transition } from 'content/transitions'
import { JSX } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import styles from 'content/render/styles.module.scss'

type Actions = NonNullable<StatusActions['transitions']>

interface MenuProps {
  issueKey: string
  actions: Actions
  setBusy: (busy: boolean) => void
  close: () => void
  onSuccess: (destination: Transition['to']) => void
}

/** Jira's own order of the status categories: to do first, done last. */
const ORDER: Record<Category, number> = { todo: 0, progress: 1, done: 2 }

const rankOf = (item: Transition): number => (item.to?.category ? ORDER[item.to.category] : 3)

/** The status that the transition leads to, as the board names it. */
function label(item: Transition): string {
  return item.to?.name ?? item.name ?? item.id
}

function failure(action: string, error: unknown): string {
  return `Could not ${action}. ${error instanceof Error ? error.message : 'Try again.'}`
}

function TransitionMenu({ issueKey, actions, setBusy, close, onSuccess }: MenuProps): JSX.Element {
  const [choices, setChoices] = useState<Transition[]>()
  const [selected, setSelected] = useState<Transition>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    void actions.load(issueKey).then(
      (items) =>
        setChoices(items.filter((item) => item.available).sort((first, second) => rankOf(first) - rankOf(second))),
      (reason: unknown) => setError(failure('load Jira transitions', reason))
    )
  }, [actions, issueKey])

  useLayoutEffect(() => {
    menuRef.current?.querySelector('button')?.focus()
  }, [choices, selected, error])

  function onKeyDown(event: KeyboardEvent) {
    if (menuRef.current) {
      navigate(menuRef.current, event)
    }
  }

  async function confirm(item: Transition) {
    setSaving(true)
    setBusy(true)
    try {
      await actions.apply(issueKey, item.id)
      onSuccess(item.to)
      close()
    } catch (reason) {
      setError(failure('change status', reason))
    } finally {
      setSaving(false)
      setBusy(false)
    }
  }

  return (
    <div
      ref={menuRef}
      aria-label={`Transitions for ${issueKey}`}
      role="group"
      className={styles['status-menu']}
      data-jiragami-own=""
    >
      {error ? (
        <span role="alert">{error}</span>
      ) : !choices ? (
        <span role="status">Loading Jira transitions...</span>
      ) : selected ? (
        <>
          <span role="status">{saving ? 'Changing status...' : `${issueKey}: ${label(selected)}`}</span>
          <button
            type="button"
            data-jiragami-nav=""
            onKeyDown={onKeyDown}
            disabled={saving}
            onClick={() => void confirm(selected)}
          >
            Confirm
          </button>
          <button type="button" data-jiragami-nav="" onKeyDown={onKeyDown} disabled={saving} onClick={close}>
            Cancel
          </button>
        </>
      ) : (
        <>
          {choices.length === 0 && <span role="status">No available transitions here.</span>}
          {choices.map((item) =>
            item.requiredFields.length ? (
              <span key={item.id}>
                {label(item)} requires {item.requiredFields.join(', ')} in Jira.
              </span>
            ) : (
              <button
                type="button"
                data-jiragami-nav=""
                onKeyDown={onKeyDown}
                key={item.id}
                onClick={() => setSelected(item)}
              >
                {label(item)}
              </button>
            )
          )}
        </>
      )}
    </div>
  )
}

export interface StatusPopoverInput {
  anchor: HTMLElement
  issueKey: string
  actions: Actions
  onSuccess: (destination: Transition['to']) => void
}

/** Opens the status choices of one subtask in a popover at the status badge, never inside the card. */
export function openStatusPopover({ anchor, issueKey, actions, onSuccess }: StatusPopoverInput): Popover {
  let popover: Popover | null = null
  const content = mount(
    <TransitionMenu
      issueKey={issueKey}
      actions={actions}
      setBusy={(busy) => {
        if (popover) {
          popover.busy = busy
        }
      }}
      close={() => popover?.close()}
      onSuccess={onSuccess}
    />
  )

  popover = openPopover({ anchor, label: `Change status for ${issueKey}`, content })

  return popover
}
