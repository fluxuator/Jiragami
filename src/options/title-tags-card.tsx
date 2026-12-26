import { PrefItem, Segmented, SettingsCard, Toggle } from '@fluxuator/plugwright/settings'
import { Ask } from 'options/confirm-dialog'
import { DevProfileAction } from 'options/dev-profile'
import { DraftField } from 'options/draft-field'
import { PrefixRules } from 'options/prefix-rules'
import { TitlePreview } from 'options/title-preview'
import { UpdateTags, useTitleTags } from 'options/use-title-tags'
import { JSX } from 'preact'
import { DEFAULT_TITLE_TAGS, regexError, TitleTagSettings } from 'shared/title-prefixes'

interface SectionProps {
  tags: TitleTagSettings
  update: UpdateTags
}

type BooleanKey = 'enabled' | 'showIcons' | 'removePrefixes'

function TagToggle({
  tags,
  update,
  field,
  title,
  hint,
}: SectionProps & { field: BooleanKey; title: string; hint: string }) {
  return (
    <PrefItem
      title={title}
      hint={hint}
      control={
        <Toggle
          label={title}
          checked={tags[field]}
          onChange={(on) => update((current) => ({ ...current, [field]: on }))}
        />
      }
    />
  )
}

function Detection({ tags, update }: SectionProps): JSX.Element {
  return (
    <>
      <PrefItem
        title="Detection format"
        hint="Brackets reads one or more prefixes in square brackets at the start of the summary."
        control={
          <Segmented
            label="Detection format"
            name="detection"
            value={tags.detection}
            options={[
              { value: 'brackets', label: 'Brackets' },
              { value: 'regex', label: 'Custom regex' },
            ]}
            onChange={(detection) => update((current) => ({ ...current, detection }))}
          />
        }
      />
      {tags.detection === 'regex' && (
        <div className="regex-row">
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

export function TitleTagsCard({ stored, ask }: { stored: TitleTagSettings; ask: Ask }): JSX.Element {
  const { tags, update } = useTitleTags(stored)
  const reset = async (): Promise<void> => {
    const sure = await ask({
      title: 'Reset title prefixes?',
      message: 'This sets the default detection and appearance again. It removes the rules.',
      action: 'Reset',
    })

    if (sure) {
      update(() => ({ ...DEFAULT_TITLE_TAGS, rules: [] }))
    }
  }

  return (
    <SettingsCard title="Title prefixes" icon="tag" iconTone="inspect">
      <p className="hint">
        Turn prefixes at the start of a summary, such as [API][Backend], into badges. Jira keeps the original summary.
      </p>
      <TagToggle
        tags={tags}
        update={update}
        field="enabled"
        title="Enable title prefixes"
        hint="Set prefix detection to on or off. In the two cases, Jira keeps the original summary."
      />
      <Detection tags={tags} update={update} />
      <fieldset disabled={!tags.enabled}>
        <legend className="sr">Prefix rules</legend>
        <PrefixRules tags={tags} update={update} />
        <div className="rule-actions">
          <button type="button" className="text-button" onClick={() => void reset()}>
            Reset title prefixes
          </button>
          <DevProfileAction ask={ask} reset={(next) => update(() => next)} />
        </div>
      </fieldset>
      <PrefItem
        title="Badge appearance"
        hint="Automatic selects the best layout for the card width."
        control={
          <Segmented
            label="Badge appearance"
            name="display"
            value={tags.display}
            options={[
              { value: 'auto', label: 'Automatic' },
              { value: 'individual', label: 'Individual' },
              { value: 'compact', label: 'Compact' },
            ]}
            onChange={(display) => update((current) => ({ ...current, display }))}
          />
        }
      />
      <TagToggle
        tags={tags}
        update={update}
        field="showIcons"
        title="Show icons"
        hint="Add the rule icon to each matching badge."
      />
      <TagToggle
        tags={tags}
        update={update}
        field="removePrefixes"
        title="Hide prefixes in titles"
        hint="Hide the prefix text on the screen only. The page keeps the exact Jira summary."
      />
      <TitlePreview tags={tags} />
    </SettingsCard>
  )
}
