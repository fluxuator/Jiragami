import { navigate } from 'content/render/popover'
import { StatusActions } from 'content/status-actions'
import { Transition } from 'content/transitions'
import { JSX } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import styles from 'content/render/styles.module.scss'

interface MenuProps {
  issueKey: string
  actions: NonNullable<StatusActions['transitions']>
  saving: boolean
  setSaving: (value: boolean) => void
  close: () => void
  onFailure: () => void
  onSuccess: (destination: Transition['to']) => void
}

function label(item: Transition): string {
  const name = item.name ?? item.to?.name ?? item.id

  return item.to && item.to.name !== name ? `${name} - ${item.to.name}` : name
}

function failure(action: string, error: unknown): string {
  return `Could not ${action}. ${error instanceof Error ? error.message : 'Try again.'}`
}

export function TransitionMenu({
  issueKey,
  actions,
  saving,
  setSaving,
  close,
  onFailure,
  onSuccess,
}: MenuProps): JSX.Element {
  const [choices, setChoices] = useState<Transition[]>()
  const [selected, setSelected] = useState<Transition>()
  const [error, setError] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    void actions.load(issueKey).then(
      (items) => setChoices(items.filter((item) => item.available)),
      (reason: unknown) => setError(failure('load Jira transitions', reason))
    )
  }, [actions, issueKey])

  useLayoutEffect(() => {
    const menu = menuRef.current

    if (menu?.isConnected && !saving) {
      menu.querySelector('button')?.focus()
    }
  }, [choices, selected, saving, error])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      event.preventDefault()
      if (!saving) {
        close()
      }

      return
    }

    if (menuRef.current) {
      navigate(menuRef.current, event)
    }
  }

  async function confirm(item: Transition) {
    setSaving(true)
    try {
      await actions.apply(issueKey, item.id)
      onSuccess(item.to)
      close()
    } catch (reason) {
      setError(failure('change status', reason))
      onFailure()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      ref={menuRef}
      aria-label={`Transitions for ${issueKey}`}
      role={choices?.some((item) => !item.requiredFields.length) && !error ? 'group' : 'region'}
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
            aria-disabled={saving}
            onClick={() => {
              if (!saving) {
                void confirm(selected)
              }
            }}
          >
            Confirm
          </button>
          <button type="button" data-jiragami-nav="" onKeyDown={onKeyDown} disabled={saving} onClick={close}>
            Cancel
          </button>
        </>
      ) : (
        <>
          {!choices.some((item) => !item.requiredFields.length) && (
            <span role="status">No available transitions here.</span>
          )}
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
