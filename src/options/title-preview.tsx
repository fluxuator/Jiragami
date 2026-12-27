import { Segmented } from '@fluxuator/plugwright/settings'
import { formatTitle, restoreTitle } from 'content/render/title'
import { PreviewCard, PreviewWidth } from 'options/preview-card'
import { JSX } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

/** An example title from the rules: up to three values of the first group, and one of the second. */
function exampleOf({ rules }: TitleTagSettings): string {
  const first = rules.filter((rule) => rule.group === 'application').slice(0, 3)
  const second = rules.find((rule) => rule.group === undefined)
  const groups = [first.map((rule) => rule.prefix).join(','), second?.prefix ?? ''].filter(Boolean)

  return `[${groups.join(':') || 'WEB,API,IOS:BE'}] Fix validation`
}

/** The live Jira card preview, with the parser and the badge renderer of the board. */
export function TitlePreview({ tags }: { tags: TitleTagSettings }): JSX.Element {
  // Until the user types an own title, the example follows the rules.
  const [typed, setTyped] = useState<string | null>(null)
  const sample = typed ?? exampleOf(tags)
  const [width, setWidth] = useState<PreviewWidth>('standard')
  const titleRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = titleRef.current

    if (!element || !cardRef.current) {
      return
    }
    restoreTitle(element)
    element.textContent = sample
    if (tags.enabled) {
      formatTitle(element, tags, { card: cardRef.current })
    }
  }, [tags, sample, width])

  return (
    <div className={styles.preview} role="region" aria-label="Live preview">
      <div className={styles['picker-head']}>
        <h3>3. Live preview</h3>
        <Segmented
          label="Preview width"
          name="preview-width"
          value={width}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'narrow', label: 'Narrow' },
          ]}
          onChange={setWidth}
        />
      </div>
      <label className={styles['preview-sample']}>
        <span>Example summary</span>
        <input
          className={styles['text-field']}
          spellcheck={false}
          value={sample}
          onInput={(event) => setTyped(event.currentTarget.value)}
        />
      </label>
      <PreviewCard width={width} cardRef={cardRef} titleRef={titleRef} />
      <p className="hint">Only the display changes. Jira keeps the original title.</p>
    </div>
  )
}
