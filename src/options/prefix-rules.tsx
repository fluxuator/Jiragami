import { RemoveButton } from '@fluxuator/plugwright/ui'
import { TitleBadgesView } from 'content/render/title'
import { DraftField } from 'options/draft-field'
import { ColorPicker, IconPicker } from 'options/prefix-picker'
import { UpdateTags } from 'options/use-title-tags'
import { JSX } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { newPrefixRuleId, normalizePrefix, PrefixRule, prefixRuleError, TitleTagSettings } from 'shared/title-prefixes'

interface RowProps {
  rule: PrefixRule
  index: number
  tags: TitleTagSettings
  change: (patch: Partial<PrefixRule>) => void
  remove: () => void
}

function RuleRow({ rule, index, tags, change, remove }: RowProps): JSX.Element {
  const badge = {
    id: rule.id,
    prefix: rule.prefix,
    label: rule.label || rule.prefix,
    icon: rule.icon,
    color: rule.color,
  }

  return (
    <div className="rule-item" data-rule-id={rule.id}>
      <div className="grid rule">
        <div>
          <DraftField
            id={`prefix-${rule.id}`}
            label={`Prefix of rule ${index + 1}`}
            maxLength={48}
            value={rule.prefix}
            check={(text) => prefixRuleError(text, tags.rules, index)}
            onSave={(text) => change({ prefix: text.trim() })}
          />
        </div>
        <div>
          <DraftField
            id={`label-${rule.id}`}
            label={`Label of rule ${normalizePrefix(rule.prefix) || 'new'}`}
            maxLength={48}
            placeholder="Optional label"
            value={rule.label}
            onSave={(text) => change({ label: text.trim() })}
          />
        </div>
        <IconPicker value={rule.icon} onChange={(icon) => change({ icon })} />
        <ColorPicker value={rule.color} onChange={(color) => change({ color })} />
        <RemoveButton label={`Remove rule ${rule.prefix}`} onRemove={remove} />
      </div>
      <span className="rule-preview-badge">
        <TitleBadgesView
          tags={{ prefix: '', rest: '', badges: [badge] }}
          settings={{ ...tags, display: 'individual' }}
        />
      </span>
    </div>
  )
}

function freeRule(rules: PrefixRule[]): PrefixRule {
  let number = 1

  while (prefixRuleError(`NEW${number}`, rules, -1) !== null) {
    number += 1
  }

  return { id: newPrefixRuleId(rules), prefix: `NEW${number}`, label: '', icon: 'none', color: 'neutral' }
}

export function PrefixRules({ tags, update }: { tags: TitleTagSettings; update: UpdateTags }): JSX.Element {
  const listRef = useRef<HTMLDivElement>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const [added, setAdded] = useState<string | null>(null)
  const inputOf = (id: string): HTMLInputElement | null =>
    listRef.current?.querySelector<HTMLInputElement>(`#prefix-${CSS.escape(id)}`) ?? null

  // A new rule starts with its prefix selected, ready to type over.
  useEffect(() => {
    if (added !== null) {
      inputOf(added)?.focus()
      inputOf(added)?.select()
      setAdded(null)
    }
  }, [added])

  const remove = (id: string, index: number): void => {
    const next = tags.rules[index + 1] ?? tags.rules[index - 1]

    ;((next && inputOf(next.id)) ?? addButtonRef.current)?.focus()
    update((current) => ({ ...current, rules: current.rules.filter((rule) => rule.id !== id) }))
  }

  return (
    <>
      <div className="grid labels" aria-hidden="true">
        <span>Prefix</span>
        <span>Label</span>
        <span>Icon</span>
        <span>Color</span>
        <span />
      </div>
      <div ref={listRef}>
        {tags.rules.map((rule, index) => (
          <RuleRow
            key={rule.id}
            rule={rule}
            index={index}
            tags={tags}
            change={(patch) =>
              update((current) => ({
                ...current,
                rules: current.rules.map((item) => (item.id === rule.id ? { ...item, ...patch } : item)),
              }))
            }
            remove={() => remove(rule.id, index)}
          />
        ))}
      </div>
      <button
        ref={addButtonRef}
        type="button"
        className="button"
        onClick={() => {
          const rule = freeRule(tags.rules)

          update((current) => ({ ...current, rules: [...current.rules, rule] }))
          setAdded(rule.id)
        }}
      >
        + Add rule
      </button>
    </>
  )
}
