import { HelpIcon, HelpPopover, RemoveButton } from '@fluxuator/plugwright/ui'
import { TitleBadgesView } from 'content/render/title'
import { DraftField } from 'options/draft-field'
import { ColorPicker, IconPicker } from 'options/prefix-picker'
import { UpdateTags } from 'options/use-title-tags'
import { JSX } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { MAX_RULE_PREFIX } from 'shared/title-prefix-types'
import {
  DEFAULT_AREA_COLOR,
  NEUTRAL_COLOR,
  newPrefixRuleId,
  normalizePrefix,
  PrefixRule,
  prefixRuleError,
  SHORT_PREFIX,
  TitlePrefixMatch,
  TitleTagSettings,
} from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

interface GroupProps {
  tags: TitleTagSettings
  update: UpdateTags
  group: PrefixRule['group']
}

interface RowProps {
  rule: PrefixRule
  index: number
  tags: TitleTagSettings
  change: (patch: Partial<PrefixRule>) => void
  remove: () => void
}

const badgeOfRule = (rule: PrefixRule): TitlePrefixMatch => ({
  id: rule.id,
  prefix: rule.prefix,
  label: rule.label || rule.prefix,
  icon: rule.icon,
  color: rule.color,
})

/** One rule in the table: every field is edited where it stands, and the badge follows. */
function RuleRow({ rule, index, tags, change, remove }: RowProps): JSX.Element {
  return (
    <tr data-rule-id={rule.id}>
      <td>
        <DraftField
          id={`prefix-${rule.id}`}
          label={`Prefix of rule ${index + 1}`}
          maxLength={MAX_RULE_PREFIX}
          value={rule.prefix}
          check={(text) => prefixRuleError(text, tags.rules, index)}
          onSave={(text) => change({ prefix: text.trim() })}
        />
      </td>
      <td>
        <DraftField
          id={`label-${rule.id}`}
          label={`Label of rule ${normalizePrefix(rule.prefix) || 'new'}`}
          maxLength={48}
          placeholder="Optional"
          value={rule.label}
          onSave={(text) => change({ label: text.trim() })}
        />
      </td>
      <td>
        <IconPicker value={rule.icon} onChange={(icon) => change({ icon })} />
      </td>
      <td>
        <ColorPicker value={rule.color} onChange={(color) => change({ color })} />
      </td>
      <td className={styles['rule-badge']}>
        <TitleBadgesView
          tags={{ prefix: '', rest: '', badges: [badgeOfRule(rule)] }}
          settings={{ ...tags, display: 'individual' }}
        />
      </td>
      <td>
        <RemoveButton label={`Remove rule ${rule.prefix}`} onRemove={remove} />
      </td>
    </tr>
  )
}

/** The new row of a table. It becomes a rule with Enter, or when the focus leaves it with a value that can be saved. */
function NewRow({ tags, update, group, close }: GroupProps & { close: (refocus: boolean) => void }): JSX.Element {
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  // Enter closes the row, and Chrome then reports the lost focus: the rule must not be added twice.
  const doneRef = useRef(false)
  const name = tags.groupNames[group === 'application' ? 0 : 1]
  const prefix = draft.trim()
  const error = prefix === '' ? null : prefixRuleError(draft, tags.rules, tags.rules.length)

  useLayoutEffect(() => inputRef.current?.focus(), [])

  function finish(refocus: boolean): void {
    if (doneRef.current || error !== null) {
      return
    }
    doneRef.current = true
    if (prefix !== '') {
      update((current) => ({ ...current, rules: [...current.rules, newRule(current.rules, prefix, group)] }))
    }
    close(refocus)
  }

  function keys(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault()
      finish(true)
    } else if (event.key === 'Escape') {
      doneRef.current = true
      close(true)
    }
  }

  return (
    <tr>
      <td colSpan={6}>
        <input
          ref={inputRef}
          className={styles['text-field']}
          aria-label={`New value in ${name}`}
          aria-invalid={error === null ? undefined : true}
          aria-describedby="new-prefix-hint"
          placeholder="New value, then Enter"
          maxLength={MAX_RULE_PREFIX}
          spellcheck={false}
          value={draft}
          onInput={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={keys}
          onBlur={() => finish(false)}
        />
        <p id="new-prefix-hint" className={error === null ? 'hint' : 'field-error'} aria-live="polite">
          {error ?? (prefix.length > SHORT_PREFIX ? `Over ${SHORT_PREFIX} characters: the badge takes much room.` : '')}
        </p>
      </td>
    </tr>
  )
}

/** The first group stays quiet on a card. The second one stands out. */
const newRule = (rules: readonly PrefixRule[], prefix: string, group: PrefixRule['group']): PrefixRule => ({
  id: newPrefixRuleId(rules),
  prefix,
  label: '',
  ...(group === 'application'
    ? { icon: 'none', color: NEUTRAL_COLOR, group }
    : { icon: 'tag', color: DEFAULT_AREA_COLOR }),
})

const PlusIcon = (): JSX.Element => (
  <svg
    className="button-icon"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    aria-hidden="true"
  >
    <path d="M6 2v8M2 6h8" />
  </svg>
)

const APPLICATION_HELP =
  'The product or app of a ticket, such as WEB or API. In [WEB,API:BE] these stand before the colon. A new rule here ' +
  'gets a quiet gray badge without an icon.'
const AREA_HELP =
  'The part of the work, such as BE, FE or QA. In [WEB,API:BE] this stands after the colon. A new rule here gets a ' +
  'blue badge with an icon, so it stands out.'

const COLUMNS = ['Prefix', 'Label', 'Icon', 'Color', 'Preview', 'Delete']

/** The table of one group, and the button that adds a row to it. */
function RuleGroup({ tags, update, group }: GroupProps): JSX.Element {
  const [adding, setAdding] = useState(false)
  const tableRef = useRef<HTMLTableElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const name = tags.groupNames[group === 'application' ? 0 : 1]
  const rules = tags.rules.filter((rule) => rule.group === group)

  const remove = (id: string): void => {
    const at = rules.findIndex((rule) => rule.id === id)
    const next = rules[at + 1] ?? rules[at - 1]
    const field = next && tableRef.current?.querySelector<HTMLElement>(`#prefix-${CSS.escape(next.id)}`)

    ;(field ?? addRef.current)?.focus()
    update((current) => ({ ...current, rules: current.rules.filter((rule) => rule.id !== id) }))
  }

  return (
    <div className={styles['rule-group']}>
      <div className={styles['group-head']}>
        <span className={styles['group-title']}>
          <h4>{name}</h4>
          <HelpPopover
            id={`group-${group ?? 'area'}-help`}
            dialogLabel={name}
            heading={name}
            triggerClassName="help-trigger"
            triggerLabel={`About ${name}`}
            triggerContent={<HelpIcon size="inline" />}
          >
            <p>{group === 'application' ? APPLICATION_HELP : AREA_HELP}</p>
            <p>The rule of a prefix sets its group. You can change the group name under Advanced detection.</p>
          </HelpPopover>
        </span>
        <button
          ref={addRef}
          type="button"
          className="button compact"
          aria-label={`Add rule to ${name}`}
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
          Add rule
        </button>
      </div>
      {rules.length === 0 && !adding ? (
        <p className="hint">No rules in {name} yet.</p>
      ) : (
        <div className={styles['table-scroll']}>
          <table ref={tableRef} className={styles['rule-table']} aria-label={name}>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col">
                    <span className={column === 'Delete' ? styles.sr : undefined}>{column}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <RuleRow
                  key={rule.id}
                  rule={rule}
                  index={tags.rules.indexOf(rule)}
                  tags={tags}
                  change={(patch) =>
                    update((current) => ({
                      ...current,
                      rules: current.rules.map((item) => (item.id === rule.id ? { ...item, ...patch } : item)),
                    }))
                  }
                  remove={() => remove(rule.id)}
                />
              ))}
              {adding && (
                <NewRow
                  tags={tags}
                  update={update}
                  group={group}
                  close={(refocus) => {
                    setAdding(false)
                    if (refocus) {
                      addRef.current?.focus()
                    }
                  }}
                />
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function PrefixRules({ tags, update }: { tags: TitleTagSettings; update: UpdateTags }): JSX.Element {
  return (
    <>
      <RuleGroup tags={tags} update={update} group="application" />
      <RuleGroup tags={tags} update={update} group={undefined} />
      <p className="hint">A value is read only at the start of a title. Keep it up to {SHORT_PREFIX} characters.</p>
    </>
  )
}
