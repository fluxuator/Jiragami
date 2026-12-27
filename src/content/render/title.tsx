import { PrefixGlyph } from 'content/render/icons'
import { attachTitleDensity, DensityOptions, detachTitleDensity } from 'content/render/title-density'
import { JSX, render } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { badgeColorStyle } from 'shared/badge-colors'
import { compiledTitleTags, TitlePrefixMatch, TitleTags, TitleTagSettings } from 'shared/title-prefixes'

import tagStyles from 'content/render/title-tags.module.scss'

const ORIGINAL = 'jiragamiTitle'

/** The tags of a summary, or null when the settings are off or the summary has no tags. */
export function titleTagsOf(text: string, settings: TitleTagSettings): TitleTags | null {
  return compiledTitleTags(settings).extract(text)
}

interface BadgeProps {
  tags: TitleTags
  settings: TitleTagSettings
  rootRef?: (node: HTMLSpanElement | null) => void
}

/**
 * The badges of the tags. The badges repeat text that stays in the element: screen readers skip them, and CSS
 * draws their label (`data-jiragami-text`). The same view draws cards, table rows and every preview.
 */
export function TitleBadgesView({ tags, settings, rootRef }: BadgeProps): JSX.Element {
  const initial = settings.display === 'individual' ? 'full' : settings.display === 'compact' ? 'compact' : undefined

  return (
    <span
      className={tagStyles.tags}
      data-jiragami-tags=""
      aria-hidden="true"
      data-jiragami-own=""
      data-density={initial}
      data-size={settings.size}
      ref={rootRef}
    >
      <span className={tagStyles['tag-track']} data-jiragami-own="">
        {tags.badges.map((badge: TitlePrefixMatch) => (
          <span
            key={badge.id}
            className={tagStyles.badge}
            style={badgeColorStyle(badge.color)}
            data-jiragami-text={badge.label}
            data-jiragami-own=""
          >
            {settings.showIcons && badge.icon !== 'none' ? <PrefixGlyph name={badge.icon} /> : null}
          </span>
        ))}
        {/* Filled when the pill does not fit. It has no text of its own, so the summary text stays exact. */}
        <button
          type="button"
          className={tagStyles.more}
          data-jiragami-more=""
          data-jiragami-own=""
          hidden
          // The title is inside the card: a click here must not open the ticket.
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        />
      </span>
      <span className={tagStyles['more-list']} data-jiragami-more-list="" data-jiragami-own="" aria-hidden="true" />
    </span>
  )
}

/** The badges of one summary, with density tracking for the area around them. */
export function TitleBadges({ tags, settings }: { tags: TitleTags; settings: TitleTagSettings }): JSX.Element {
  const ref = useRef<HTMLSpanElement | null>(null)

  useLayoutEffect(() => {
    const root = ref.current

    return root ? attachTitleDensity(root, settings) : undefined
  }, [tags, settings])

  return <TitleBadgesView tags={tags} settings={settings} rootRef={(node) => (ref.current = node)} />
}

/** The rest of a formatted summary: the prefix is hidden visually unless the user keeps it, so the text stays exact. */
export function TitleRest({ tags, removePrefixes = true }: { tags: TitleTags; removePrefixes?: boolean }): JSX.Element {
  return (
    <>
      {removePrefixes ? (
        <span className={tagStyles.sr} data-jiragami-own="">
          {tags.prefix}
        </span>
      ) : (
        tags.prefix
      )}
      {tags.rest}
    </>
  )
}

/** True when this module has formatted the element and has not restored it. */
export const isTitleFormatted = (element: HTMLElement): boolean => element.dataset[ORIGINAL] !== undefined

/** True when the element still shows our formatting. React writes the plain text back when the summary changes. */
const formatted = (element: HTMLElement): boolean =>
  element.dataset[ORIGINAL] !== undefined && element.querySelector(':scope > [data-jiragami-tags]') !== null

/** Puts the exact original text back. React keeps no reference to the text of an element with one text child. */
export function restoreTitle(element: HTMLElement): void {
  const root = element.querySelector<HTMLElement>(':scope > [data-jiragami-tags]')

  if (root) {
    detachTitleDensity(root)
  }

  const original = element.dataset[ORIGINAL]

  if (original === undefined) {
    return
  }
  if (formatted(element)) {
    element.textContent = original
  }
  delete element.dataset[ORIGINAL]
  delete element.dataset.jiragamiTitleSig
}

/**
 * Shows "[API][Backend] Fix" as badges above "Fix". The exact text stays in the element. The transformed prefix is
 * only hidden visually. The accessible name, a text search and a copy of the card text do not change. Returns true
 * when the element is formatted after the call.
 */
export function formatTitle(element: HTMLElement, settings: TitleTagSettings, options: DensityOptions = {}): boolean {
  const signature = JSON.stringify(settings)

  if (formatted(element) && element.dataset.jiragamiTitleSig === signature) {
    return true
  }
  restoreTitle(element)

  // Only an element with exactly one text child is safe: React then writes the whole text back on its own update.
  const text =
    element.childNodes.length === 1 && element.firstChild?.nodeType === Node.TEXT_NODE ? element.textContent : null
  const tags = text !== null ? titleTagsOf(text, settings) : null

  if (text === null || !tags) {
    return false
  }

  element.dataset[ORIGINAL] = text
  element.dataset.jiragamiTitleSig = signature

  const host = document.createElement('div')

  render(
    <>
      <TitleBadgesView tags={tags} settings={settings} />
      <TitleRest tags={tags} removePrefixes={settings.removePrefixes} />
    </>,
    host
  )
  element.replaceChildren(...host.childNodes)

  const root = element.querySelector<HTMLSpanElement>(':scope > [data-jiragami-tags]')

  if (root) {
    attachTitleDensity(root, settings, options)
  }

  return true
}
