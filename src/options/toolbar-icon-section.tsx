import { PrefItem, Toggle } from '@fluxuator/plugwright/settings'
import { JSX, TargetedKeyboardEvent } from 'preact'
import { ACTIVE_ICON_THEMES, ICON_THEME_LABELS, IconTheme, previewPath } from 'shared/icon-themes'
import { saveSettings, Settings } from 'shared/settings'

import styles from 'options/options.module.scss'

/** Arrow keys move through the radios and select the color, as a native radio group does. */
const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

export function ToolbarIconSection({ settings, play }: { settings: Settings; play: () => void }): JSX.Element {
  const theme = settings.iconTheme
  const legacy = !ACTIVE_ICON_THEMES.some((value) => value === theme)
  // A saved Mist stays as one more tile until the user chooses another color.
  const tiles: IconTheme[] = legacy ? [...ACTIVE_ICON_THEMES, theme] : [...ACTIVE_ICON_THEMES]
  const nameOf = (value: IconTheme): string =>
    legacy && value === theme ? `${ICON_THEME_LABELS[value]} (old)` : ICON_THEME_LABELS[value]
  const choose = (iconTheme: IconTheme): void => {
    if (iconTheme !== theme) {
      void saveSettings({ iconTheme })
    }
  }
  const move = (event: TargetedKeyboardEvent<HTMLButtonElement>): void => {
    const step = STEP[event.key]

    if (step === undefined) {
      return
    }

    const buttons = [...(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const current = buttons.findIndex((button) => button === document.activeElement)
    const index = (current + step + buttons.length) % buttons.length
    const next = tiles[index]

    event.preventDefault()
    if (next) {
      buttons[index]?.focus()
      choose(next)
    }
  }

  return (
    <section className={styles.section} aria-labelledby="toolbar-title">
      <h3 id="toolbar-title">Toolbar icon</h3>
      <div className={styles['picker-head']}>
        <span>
          <strong id="palette-label">Active icon color</strong>{' '}
          <span className="secondary" aria-live="polite">
            {nameOf(theme)}
          </span>
        </span>
        <button type="button" className={styles['text-button']} onClick={play}>
          Replay animation
        </button>
      </div>
      <div className={styles.picker}>
        <div
          className={`${styles.palette}${legacy ? ` ${styles['has-legacy']}` : ''}`}
          role="radiogroup"
          aria-labelledby="palette-label"
        >
          {tiles.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              value={value}
              aria-checked={value === theme}
              aria-label={nameOf(value)}
              data-name={nameOf(value)}
              // Roving tabindex: the tab key stops once in the group, on the selected color.
              tabIndex={value === theme ? 0 : -1}
              onClick={() => choose(value)}
              onKeyDown={move}
            >
              <img src={`/${previewPath(value)}`} alt="" width={24} height={24} />
            </button>
          ))}
        </div>
      </div>
      {legacy && <p className="hint">Mist is no longer offered. Jiragami keeps it until you choose another color.</p>}
      <PrefItem
        title="Animate toolbar icon"
        hint="Fold and unfold the icon when Jiragami turns on or off."
        control={
          <Toggle
            label="Animate toolbar icon"
            checked={settings.animateIcon}
            onChange={(animateIcon) => void saveSettings({ animateIcon })}
          />
        }
      />
    </section>
  )
}
