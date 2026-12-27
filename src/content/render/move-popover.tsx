import { Destination, TransitionsOf } from 'content/move-plan'
import { mount } from 'content/render/mount'
import {
  chooseDestination,
  initialMoveState,
  loadedState,
  MoveScope,
  MoveState,
  RowView,
  rowViews,
  settled,
  transitionItems,
  withChecked,
} from 'content/render/move-state'
import { RowLink } from 'content/render/rows'
import { subtaskCount } from 'content/render/summary-text'
import { MoveResult } from 'content/transitions'
import { JSX } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import styles from 'content/render/styles.module.scss'

export interface MoveInput extends MoveScope {
  title: string
  parentKey: string
  load: () => Promise<{ transitions: Map<string, TransitionsOf>; columnStatuses: Set<string> | null }>
  submit: (items: { key: string; transitionId: string }[]) => Promise<MoveResult[]>
  onDone: (results: MoveResult[], destination: Destination) => void
  onCancel: () => void
  setBusy: (busy: boolean) => void
}

const NO_STATUS_CHANGE = 'Jira offers no status change for these subtasks.'
const LOAD_FAILED = 'Jira did not give the transitions. Try again later.'

function noteText(state: MoveState): string {
  if (state.failed) {
    return LOAD_FAILED
  }
  if (!state.transitions) {
    return 'Jiragami gets the transitions'
  }

  return state.list.some((destination) => destination.reachable > 0) ? '' : NO_STATUS_CHANGE
}

function optionOf(destination: Destination): JSX.Element {
  const blocked = destination.reachable === 0

  return (
    <option key={destination.id} value={destination.id} disabled={blocked}>
      {`${destination.name}${blocked ? ' (not available)' : ''}`}
    </option>
  )
}

function DestinationSelect({
  list,
  destination,
  onChange,
}: {
  list: Destination[]
  destination: Destination | null
  onChange: (id: string) => void
}): JSX.Element {
  const inColumn = list.filter((item) => item.inColumn)
  const other = list.filter((item) => !item.inColumn)

  return (
    <select
      id="jiragami-destination"
      className={styles.destination}
      aria-label="Destination status"
      data-jiragami-own=""
      data-jiragami-nav=""
      value={destination?.id ?? ''}
      onChange={(event) => onChange(event.currentTarget.value)}
    >
      {destination ? null : <option value="">Select a status</option>}
      {inColumn.length > 0 && other.length > 0 ? (
        <>
          <optgroup label="In this column">{inColumn.map(optionOf)}</optgroup>
          <optgroup label="Other statuses">{other.map(optionOf)}</optgroup>
        </>
      ) : (
        list.map(optionOf)
      )}
    </select>
  )
}

function MoveRow({
  row,
  input,
  onToggle,
}: {
  row: RowView
  input: MoveInput
  onToggle: (key: string, checked: boolean) => void
}): JSX.Element {
  return (
    <li className={`${styles['move-row']}${row.failed ? ` ${styles.failed}` : ''}`} data-jiragami-own="">
      <label className={styles.pick} data-jiragami-own="">
        <input
          type="checkbox"
          className={styles.check}
          aria-label={`Select ${row.key}`}
          data-jiragami-own=""
          data-jiragami-nav=""
          disabled={row.disabled}
          checked={row.checked}
          onChange={(event) => onToggle(row.key, event.currentTarget.checked)}
        />
      </label>
      <RowLink issueKey={row.key} input={{ info: input.info, parentKey: input.parentKey, showStatus: true }} />
      <span className={styles.reason} data-jiragami-own="" hidden={row.reason === ''}>
        {row.reason}
      </span>
    </li>
  )
}

/**
 * The move popover: check subtasks, choose the destination status, confirm. Nothing changes in Jira before the
 * confirm click, and the result of each subtask comes from Jira.
 */
function MovePopover({ input }: { input: MoveInput }): JSX.Element {
  const [state, setState] = useState(initialMoveState)
  // Set before the first render after a click, so a second click in the same tick cannot send the moves again.
  const sendingRef = useRef(false)
  const rows = rowViews(state, input)
  const usable = rows.filter((row) => !row.disabled)
  const picked = usable.filter((row) => row.checked).length
  const destination = state.list.find((item) => item.id === state.destinationId) ?? null

  useLayoutEffect(() => {
    input
      .load()
      .then(({ transitions, columnStatuses }) => {
        setState((current) => loadedState(current, input, transitions, columnStatuses))
      })
      .catch(() => {
        setState((current) => ({ ...current, failed: true }))
      })
  }, [input])

  const choose = (id: string): void => {
    setState((current) => chooseDestination(current, input, id))
  }

  const toggle = (keys: string[], checked: boolean): void => {
    setState((current) => ({ ...current, selected: withChecked(current.selected, keys, checked) }))
  }

  const submit = async (): Promise<void> => {
    if (sendingRef.current || state.busy || !destination || !state.transitions) {
      return
    }

    const items = transitionItems(
      rows.filter((row) => row.checked).map((row) => row.key),
      input,
      state,
      destination.id
    )

    if (items.length === 0) {
      return
    }
    sendingRef.current = true
    input.setBusy(true)
    setState((current) => ({ ...current, busy: true }))

    const results = await input.submit(items)

    sendingRef.current = false
    setState((current) => ({ ...settled(current, results), busy: false }))
    input.setBusy(false)
    input.onDone(results, destination)
  }

  const allChecked = usable.length > 0 && picked === usable.length
  const noteHidden = noteText(state) === ''

  return (
    <div className={styles['popover-body']} data-jiragami-own="">
      <div className={styles['popover-header']} data-jiragami-own="">
        <div className={styles['popover-title']} data-jiragami-own="">
          {input.title}
        </div>
        <label className={styles['select-all']} data-jiragami-own="">
          <input
            type="checkbox"
            className={styles.check}
            data-jiragami-own=""
            data-jiragami-nav=""
            disabled={usable.length === 0}
            checked={allChecked}
            ref={(element) => {
              if (element) {
                element.indeterminate = picked > 0 && picked < usable.length
              }
            }}
            onChange={(event) =>
              toggle(
                usable.map((row) => row.key),
                event.currentTarget.checked
              )
            }
          />
          Select all
        </label>
      </div>
      <ul className={styles['popover-list']} data-jiragami-own="">
        {rows.map((row) => (
          <MoveRow key={row.key} row={row} input={input} onToggle={(key, checked) => toggle([key], checked)} />
        ))}
      </ul>
      <label className={styles['destination-label']} htmlFor="jiragami-destination" data-jiragami-own="">
        Destination
        <DestinationSelect list={state.list} destination={destination} onChange={choose} />
      </label>
      <p className={styles['move-note']} data-jiragami-own="" hidden={noteHidden}>
        {noteText(state)}
      </p>
      <div className={styles['popover-footer']} data-jiragami-own="">
        <span className={styles.selected} data-jiragami-own="">
          {`${picked} selected`}
        </span>
        <button
          type="button"
          className={styles.button}
          data-jiragami-own=""
          data-jiragami-nav=""
          onClick={() => input.onCancel()}
        >
          Cancel
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.primary}`}
          data-jiragami-own=""
          data-jiragami-nav=""
          disabled={state.busy || !destination || picked === 0}
          onClick={() => void submit()}
        >
          {state.busy ? 'Moving' : destination ? `Move to ${destination.name}` : 'Move'}
        </button>
      </div>
    </div>
  )
}

export function makeMoveContent(input: MoveInput): HTMLElement {
  return mount(<MovePopover input={input} />)
}

export const moveTitle = (count: number): string => `Move ${subtaskCount(count)}`
