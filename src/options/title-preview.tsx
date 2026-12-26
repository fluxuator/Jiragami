import { Segmented } from '@fluxuator/plugwright/settings'
import { formatTitle, restoreTitle } from 'content/render/title'
import { JSX } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { TitleTagSettings } from 'shared/title-prefixes'

type PreviewWidth = 'standard' | 'narrow'

/** The live Jira card preview, with the parser and the badge renderer of the board. */
export function TitlePreview({ tags }: { tags: TitleTagSettings }): JSX.Element {
  const [sample, setSample] = useState('[API][Backend] Improve validation')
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
    <div className="preview">
      <div className="picker-head">
        <strong>Live preview</strong>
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
      <label className="preview-sample">
        <span>Example summary</span>
        <input
          className="text-field"
          spellcheck={false}
          value={sample}
          onInput={(event) => setSample(event.currentTarget.value)}
        />
      </label>
      <div className="prefix-preview-frame">
        <div ref={cardRef} className={`prefix-preview-card ${width}`} data-width={width}>
          <div className="prefix-preview-meta">
            <span className="prefix-preview-key">ABC-123</span>
            <span className="prefix-preview-status">In progress</span>
          </div>
          <div ref={titleRef} className="prefix-preview-title" />
        </div>
      </div>
      <p className="hint">Only the display changes. Jira keeps the original title.</p>
    </div>
  )
}
