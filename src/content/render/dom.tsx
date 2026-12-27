import { onIssueClick } from 'content/issue-view'
import { Icon } from 'content/render/icons'
import { ComponentChildren, JSX } from 'preact'

import styles from 'content/render/styles.module.scss'

/** Small helpers to build our elements. Every element that we add carries `data-jiragami-own`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)

  element.className = className
  element.dataset.jiragamiOwn = ''
  if (text !== undefined) {
    element.textContent = text
  }

  return element
}

/** Stops a click from opening the card, and from following an outer link. */
export function swallow(event: Event): void {
  event.preventDefault()
  event.stopPropagation()
}

/** Keeps Jira's own handlers away from an element: no card drag, no card click, no card keyboard action. */
export const shieldProps = {
  onPointerDown: (event: Event) => event.stopPropagation(),
  onMouseDown: (event: Event) => event.stopPropagation(),
  onKeyDown: (event: Event) => event.stopPropagation(),
  onKeyUp: (event: Event) => event.stopPropagation(),
}

/**
 * A link to a ticket. On a board, a plain click opens the Jira issue view, as a click on a Jira card does. Ctrl or
 * Cmd click and a middle click work as on any link. The click does not reach the card, so the card under it does not
 * open, and the link cannot be dragged instead of the card.
 */
export function IssueLink({
  issueKey,
  className,
  nav = false,
  ariaLabel,
  onActivate,
  children,
}: {
  issueKey: string
  className: string
  /** A row of a popover: the arrow keys move between the rows. */
  nav?: boolean
  ariaLabel?: string
  onActivate?: () => void
  children?: ComponentChildren
}): JSX.Element {
  const stop = (event: Event): void => event.stopPropagation()

  return (
    <a
      className={className}
      href={`/browse/${issueKey}`}
      draggable={false}
      data-jiragami-own=""
      data-jiragami-nav={nav ? '' : undefined}
      aria-label={ariaLabel}
      onClick={(event) => {
        event.stopPropagation()
        onIssueClick(event, issueKey)
        onActivate?.()
      }}
      onAuxClick={stop}
      onPointerDown={stop}
      onMouseDown={stop}
    >
      {children}
    </a>
  )
}

export function Avatar({ person }: { person: { name: string; avatarUrl: string | null } | null }): JSX.Element {
  if (!person?.avatarUrl) {
    return (
      <span
        className={`${styles.avatar} ${styles.unassigned}`}
        data-jiragami-own=""
        title={person?.name ?? 'Unassigned'}
      >
        <Icon name="person" size={14} />
      </span>
    )
  }

  return (
    <img
      className={styles.avatar}
      data-jiragami-own=""
      src={person.avatarUrl}
      alt=""
      title={person.name}
      width={20}
      height={20}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  )
}
