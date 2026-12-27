import { PrefItem, Segmented } from '@fluxuator/plugwright/settings'
import { DraftField } from 'options/draft-field'
import { UpdateTags } from 'options/use-title-tags'
import { JSX } from 'preact'
import { MAX_RULE_LABEL } from 'shared/title-prefix-types'
import { PREFIX_SEPARATORS, PrefixSeparator, regexError, TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

interface SectionProps {
  tags: TitleTagSettings
  update: UpdateTags
}

const FORMAT_LABELS: Record<PrefixSeparator, string> = {
  '[]': '[BE] Title',
  ':': 'BE: Title',
  '-': 'BE - Title',
  '|': 'BE | Title',
}

/** The marks that the standard detection reads. One stays on. */
function Formats({ tags, update }: SectionProps): JSX.Element {
  const toggle = (mark: PrefixSeparator, on: boolean): void =>
    update((current) => ({
      ...current,
      format: PREFIX_SEPARATORS.filter((item) => (item === mark ? on : current.format.includes(item))),
    }))

  return (
    <fieldset className={styles.formats}>
      <legend>A title marks a prefix as</legend>
      {PREFIX_SEPARATORS.map((mark) => (
        <label key={mark}>
          <input
            type="checkbox"
            checked={tags.format.includes(mark)}
            disabled={tags.format.length === 1 && tags.format[0] === mark}
            onChange={(event) => toggle(mark, event.currentTarget.checked)}
          />
          <code>{FORMAT_LABELS[mark]}</code>
        </label>
      ))}
      <p className="hint">Only at the start of the title. Without brackets, only a prefix in the list counts.</p>
    </fieldset>
  )
}

function Detection({ tags, update }: SectionProps): JSX.Element {
  return (
    <>
      <PrefItem
        title="How prefixes are read"
        hint="Standard reads one or more prefixes at the start of the summary."
        control={
          <Segmented
            label="Detection"
            name="detection"
            value={tags.detection}
            options={[
              { value: 'brackets', label: 'Standard' },
              { value: 'regex', label: 'Custom regex' },
            ]}
            onChange={(detection) => update((current) => ({ ...current, detection }))}
          />
        }
      />
      {tags.detection === 'brackets' && <Formats tags={tags} update={update} />}
      {tags.detection === 'regex' && (
        <div className={styles['regex-row']}>
          <strong>Custom pattern</strong>
          <DraftField
            id="prefix-regex"
            label="Custom pattern"
            describedBy="regex-hint"
            value={tags.regex}
            check={regexError}
            onSave={(regex) => update((current) => ({ ...current, regex }))}
          />
          <p id="regex-hint" className="hint">
            The first capture group extracts the prefix. It must match the start.
          </p>
        </div>
      )}
      <PrefItem
        title="Unknown prefixes"
        hint="Select the appearance of a prefix without a rule, and if it stays in the title."
        control={
          <Segmented
            label="Unknown prefix"
            name="unknown"
            value={tags.unknown}
            options={[
              { value: 'neutral', label: 'Neutral badge' },
              { value: 'keep', label: 'Keep in summary' },
            ]}
            onChange={(unknown) => update((current) => ({ ...current, unknown }))}
          />
        }
      />
    </>
  )
}

/** What the two sides of the colon are called here. */
function GroupNames({ tags, update }: SectionProps): JSX.Element {
  const rename = (index: 0 | 1, text: string): void =>
    update((current) => {
      const groupNames: [string, string] = [...current.groupNames]

      groupNames[index] = text.trim() || current.groupNames[index]

      return { ...current, groupNames }
    })

  return (
    <div className={styles['group-names']}>
      <strong>Group names</strong>
      {([0, 1] as const).map((index) => (
        <DraftField
          key={index}
          id={`group-name-${index}`}
          label={`Name of group ${index + 1}`}
          maxLength={MAX_RULE_LABEL}
          value={tags.groupNames[index]}
          onSave={(text) => rename(index, text)}
        />
      ))}
    </div>
  )
}

/** Section 1: the usual format with an example. All the other ways to read a title are under "Advanced". */
export function DetectionSection({ tags, update }: SectionProps): JSX.Element {
  const [first, second] = tags.groupNames
  const custom = tags.detection !== 'brackets' || tags.format.join() !== '[]'

  return (
    <section className={styles.step} aria-labelledby="step-detection">
      <h3 id="step-detection">1. Detection format</h3>
      <p className={styles.example}>
        <code>[WEB,API:BE] Fix validation</code>
      </p>
      <p className="hint">
        Square brackets at the start of the title. Commas separate values. A colon separates {first} from {second}. Jira
        keeps the original summary.
      </p>
      <details className={styles.advanced} open={custom}>
        <summary>Advanced detection</summary>
        <Detection tags={tags} update={update} />
        <GroupNames tags={tags} update={update} />
      </details>
    </section>
  )
}
