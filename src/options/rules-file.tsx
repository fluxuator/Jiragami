import { Ask } from '@fluxuator/plugwright/ui'
import { JSX } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { parseTitleTagFile, titleTagFile } from 'shared/title-prefix-file'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

interface RulesFileProps {
  tags: TitleTagSettings
  ask: Ask
  replace: (next: TitleTagSettings) => Promise<void>
}

const FILE_NAME = 'jiragami-settings.json'
const TOO_LARGE = 'The rules do not fit in Chrome sync storage. The current rules stay.'
const NOT_SAVED = 'Chrome did not save the rules. The current rules stay. Try again in a minute.'

/** Chrome names the size limits QUOTA_BYTES and QUOTA_BYTES_PER_ITEM. Its other limits are about too many writes. */
const saveError = (error: unknown): string => (String(error).includes('QUOTA_BYTES') ? TOO_LARGE : NOT_SAVED)

function parseFile(text: string): TitleTagSettings {
  let raw: unknown

  try {
    raw = JSON.parse(text) as unknown
  } catch {
    throw new Error('The file is not valid JSON.')
  }

  return parseTitleTagFile(raw)
}

function download(tags: TitleTagSettings): void {
  const link = document.createElement('a')

  link.href = URL.createObjectURL(new Blob([titleTagFile(tags)], { type: 'application/json' }))
  link.download = FILE_NAME
  link.click()
  URL.revokeObjectURL(link.href)
}

function UploadIcon(): JSX.Element {
  return (
    <svg
      className="button-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  )
}

function DownloadIcon(): JSX.Element {
  return (
    <svg
      className="button-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

/** Loads and saves the title prefix settings as a file, so a team can share rules outside the repository. */
export function RulesFile({ tags, ask, replace }: RulesFileProps): JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  const load = async (file: File): Promise<void> => {
    setError('')

    let next: TitleTagSettings

    try {
      next = parseFile(await file.text())
    } catch (caught) {
      setError((caught as Error).message)

      return
    }

    const sure = await ask({
      title: 'Replace title prefix rules?',
      message: `The file has ${next.rules.length} ${next.rules.length === 1 ? 'rule' : 'rules'}. It replaces the current rules and settings.`,
      action: 'Replace',
    })

    if (sure) {
      await replace(next).catch((caught: unknown) => setError(saveError(caught)))
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Settings file"
        hidden
        onChange={(event) => {
          const input = event.currentTarget
          const file = input.files?.[0]

          // A cleared value lets the user pick the same file again.
          input.value = ''

          if (file) {
            void load(file)
          }
        }}
      />
      <button type="button" className={`button ${styles['rules-button']}`} onClick={() => inputRef.current?.click()}>
        <UploadIcon />
        Import settings
      </button>
      <button type="button" className={`button ${styles['rules-button']}`} onClick={() => download(tags)}>
        <DownloadIcon />
        Export settings
      </button>
      {error && (
        <p role="alert" className={`hint ${styles['rules-error']}`}>
          {error}
        </p>
      )}
    </>
  )
}
