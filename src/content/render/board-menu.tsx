import { BoardColumn } from 'content/column-visibility'
import { GatherProgress, looseCount, LooseGroup } from 'content/gather-all'
import { el } from 'content/render/dom'
import { Icon, IconName } from 'content/render/icons'
import { closePopover, openAnchorId, openPopover } from 'content/render/popover'
import { subtaskCount } from 'content/render/summary-text'
import { JSX, Ref, render } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { IconTheme } from 'shared/icon-themes'
import { logoSvg } from 'shared/logo-svgs'

import styles from 'content/render/styles.module.scss'

export interface BoardMenuState {
  columns: BoardColumn[]
  /** The visible parents with subtasks to gather. */
  groups: LooseGroup[]
  /** Set while "Gather visible subtasks" runs. */
  progress: GatherProgress | null
  /** True when subtasks are gathered by themselves on this board. */
  auto: boolean
  theme: IconTheme
}

interface BoardMenuActions {
  onGather: (groups: LooseGroup[]) => void
  onHide: (columns: string[], hidden: boolean) => void
  onAuto: (on: boolean) => void
}

export interface BoardMenu {
  /** Shows the button in this toolbar and brings an open menu up to date. Null takes the button away. */
  update: (toolbar: HTMLElement | null, state: BoardMenuState) => void
}

const ANCHOR = 'board-menu'
const NAME = 'Jiragami board controls'
const ORDER_NOTE = 'jiragami-order-note'
const COLUMNS_TITLE = 'jiragami-columns-title'

type GatherProps = Pick<BoardMenuState, 'groups' | 'progress'> & Pick<BoardMenuActions, 'onGather'>

/** The icon that the cards use for the same thing, next to the words that name it. */
function MenuIcon({ names, at }: { names: IconName[]; at: string }): JSX.Element {
  return (
    <span className={styles['menu-icon']} data-jiragami-icon={at}>
      {names.map((name) => (
        <Icon key={name} name={name} size={14} className={name === 'eye-slash' ? styles['eye-slash'] : undefined} />
      ))}
    </span>
  )
}

/** The question before a gather, in the place of the button. */
function GatherQuestion({
  groups,
  cancelRef,
  onCancel,
  onConfirm,
}: {
  groups: LooseGroup[]
  cancelRef: Ref<HTMLButtonElement>
  onCancel: () => void
  onConfirm: () => void
}): JSX.Element {
  return (
    <>
      <p className={styles['menu-text']}>
        Move {subtaskCount(looseCount(groups))} under {groups.length === 1 ? 'the parent' : `${groups.length} parents`}?
      </p>
      <div className={styles['menu-buttons']}>
        <button type="button" ref={cancelRef} className={styles.button} data-jiragami-nav="" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={`${styles.button} ${styles.primary}`} data-jiragami-nav="" onClick={onConfirm}>
          Gather
        </button>
      </div>
    </>
  )
}

/** The gather button. The first click only asks, because the new order is for everyone and has no undo. */
function GatherSection({ groups, progress, onGather }: GatherProps): JSX.Element {
  const [asked, setAsked] = useState(false)
  const mainRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef<HTMLParagraphElement>(null)
  const beforeRef = useRef(false)
  const count = looseCount(groups)
  const done = progress === null && count === 0
  const asking = asked && progress === null && !done
  const wasDoneRef = useRef(done)

  // The question takes the place of the button that had the focus, and the other way round.
  useLayoutEffect(() => {
    if (asking !== beforeRef.current) {
      beforeRef.current = asking
      ;(asking ? cancelRef : mainRef).current?.focus()
    }
  }, [asking])

  // The button that had the focus is gone when all is gathered. The focus stays in the menu, on the result.
  useLayoutEffect(() => {
    if (done && !wasDoneRef.current && document.activeElement === document.body) {
      doneRef.current?.focus()
    }
    wasDoneRef.current = done
  }, [done])

  if (done) {
    return (
      <p ref={doneRef} role="status" tabIndex={-1} className={styles['menu-done']}>
        <MenuIcon names={['check']} at="done" />
        All visible subtasks are gathered
      </p>
    )
  }
  if (asking) {
    return (
      <div className={styles['menu-section']}>
        <GatherQuestion
          groups={groups}
          cancelRef={cancelRef}
          onCancel={() => setAsked(false)}
          onConfirm={() => {
            setAsked(false)
            onGather(groups)
          }}
        />
      </div>
    )
  }

  return (
    <div className={styles['menu-section']}>
      <button
        type="button"
        ref={mainRef}
        className={`${styles.button} ${styles['menu-gather']}`}
        // Not `disabled`: that would drop the keyboard focus while Jira works.
        aria-disabled={progress !== null}
        aria-busy={progress !== null}
        aria-describedby={ORDER_NOTE}
        data-jiragami-nav=""
        onClick={() => progress === null && setAsked(true)}
      >
        {progress ? <span className={styles.spinner} /> : <MenuIcon names={['gather']} at="gather" />}
        {progress ? `Gathering parent ${progress.current} of ${progress.total}…` : `Gather visible subtasks (${count})`}
      </button>
      <p className={styles['menu-note']}>Loaded cards only. Scroll or open swimlanes for more.</p>
    </div>
  )
}

/** The opt-in to gather without a click. */
function AutoSection({ auto, onAuto }: { auto: boolean } & Pick<BoardMenuActions, 'onAuto'>): JSX.Element {
  return (
    <div className={`${styles['menu-section']} ${styles['menu-divided']}`}>
      <label className={styles['menu-row']}>
        <MenuIcon names={['gather']} at="auto" />
        Auto-gather
        <span className={styles['menu-tag']}>Experimental</span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Auto-gather"
          className={styles['menu-switch']}
          checked={auto}
          aria-describedby={ORDER_NOTE}
          data-jiragami-nav=""
          onChange={(event) => onAuto(event.currentTarget.checked)}
        />
      </label>
    </div>
  )
}

function Menu({ state, actions }: { state: BoardMenuState; actions: BoardMenuActions }): JSX.Element {
  return (
    <>
      <div className={styles['popover-title']}>{NAME}</div>
      <p id={ORDER_NOTE} className={styles['menu-warning']}>
        Gathering changes the order in Jira for the whole team. No undo.
      </p>
      <GatherSection groups={state.groups} progress={state.progress} onGather={actions.onGather} />
      <AutoSection auto={state.auto} onAuto={actions.onAuto} />
      <ColumnsSection columns={state.columns} onHide={actions.onHide} />
    </>
  )
}

type ColumnsProps = Pick<BoardMenuState, 'columns'> & Pick<BoardMenuActions, 'onHide'>

/** Which columns start with their gathered subtasks hidden. It changes what is shown, never the order in Jira. */
function ColumnsSection({ columns, onHide }: ColumnsProps): JSX.Element {
  const all = (label: string, hidden: boolean): JSX.Element => {
    const names = columns.filter((column) => column.hidden !== hidden).map((column) => column.name)

    return (
      <button
        type="button"
        className={styles['menu-all']}
        // Not `disabled`: that would drop the keyboard focus after the click.
        aria-disabled={names.length === 0}
        data-jiragami-nav=""
        onClick={() => names.length > 0 && onHide(names, hidden)}
      >
        {label}
      </button>
    )
  }

  return (
    <div role="group" className={styles['menu-columns']} aria-labelledby={COLUMNS_TITLE}>
      <div className={styles['menu-heading']}>
        <MenuIcon names={['eye', 'eye-slash']} at="hide" />
        <span id={COLUMNS_TITLE}>Hide gathered subtasks in</span>
        <span className={styles['menu-alls']}>
          {all('Hide all', true)}
          {all('Show all', false)}
        </span>
      </div>
      {columns.map(({ index, name, hidden }) => (
        <label key={index} className={styles['menu-column']}>
          <input
            type="checkbox"
            className={styles.check}
            checked={hidden}
            data-jiragami-nav=""
            onChange={(event) => onHide([name], event.currentTarget.checked)}
          />
          {name}
        </label>
      ))}
    </div>
  )
}

/** The file is part of this project, so its markup is safe to parse. */
function Logo({ theme }: { theme: IconTheme }): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const template = document.createElement('template')

    template.innerHTML = logoSvg(theme).trim()
    ref.current?.replaceChildren(template.content)
  }, [theme])

  return <span ref={ref} className={styles['menu-logo']} aria-hidden="true" />
}

interface MenuButtonProps {
  busy: boolean
  /** The visible subtasks that stand away from their parent. */
  loose: number
  theme: IconTheme
  onToggle: (anchor: HTMLElement) => void
}

function MenuButton({ busy, loose, theme, onToggle }: MenuButtonProps): JSX.Element {
  return (
    <button
      type="button"
      className={styles['menu-button']}
      aria-haspopup="dialog"
      aria-label={NAME}
      aria-description={loose > 0 ? `${subtaskCount(loose)} to gather` : undefined}
      aria-busy={busy}
      title={NAME}
      data-jiragami-anchor={ANCHOR}
      onClick={(event) => onToggle(event.currentTarget)}
    >
      {busy ? <span className={styles.spinner} /> : <Logo theme={theme} />}
      {loose > 0 && !busy ? (
        <span className={styles['menu-count']} aria-hidden="true">
          {loose > 99 ? '99+' : loose}
        </span>
      ) : null}
    </button>
  )
}

/** The Jiragami button in the toolbar of the board, and its menu. */
export function createBoardMenu(actions: BoardMenuActions): BoardMenu {
  const slot = el('span', styles['menu-slot']!)
  let content: HTMLElement | null = null
  let state: BoardMenuState | null = null

  function draw(): void {
    if (content && state) {
      render(<Menu state={state} actions={actions} />, content)
    }
  }

  function toggle(anchor: HTMLElement): void {
    if (openAnchorId() === ANCHOR) {
      closePopover()

      return
    }
    // A new element for each opening, so an old question does not come back.
    content = el('div', styles['popover-body']!)
    draw()
    openPopover({ anchor, label: NAME, content })
  }

  return {
    update(toolbar, next) {
      state = next
      if (!toolbar) {
        if (openAnchorId() === ANCHOR) {
          closePopover()
        }
        slot.remove()

        return
      }
      if (slot.parentElement !== toolbar) {
        toolbar.prepend(slot)
      }
      render(
        <MenuButton
          busy={next.progress !== null}
          loose={looseCount(next.groups)}
          theme={next.theme}
          onToggle={toggle}
        />,
        slot
      )
      if (openAnchorId() === ANCHOR) {
        draw()
      }
    },
  }
}
