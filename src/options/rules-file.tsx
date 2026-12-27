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

const FILE_NAME = 'jiragami-rules.json'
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
    <div className={styles['rule-actions']}>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Rules file"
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
      <button type="button" className={styles['text-button']} onClick={() => inputRef.current?.click()}>
        Import rules
      </button>
      <button type="button" className={styles['text-button']} onClick={() => download(tags)}>
        Export rules
      </button>
      {error && (
        <p role="alert" className="hint">
          {error}
        </p>
      )}
    </div>
  )
}
