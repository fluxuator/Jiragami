import { PrefItem, Segmented, SettingsCard, Toggle } from '@fluxuator/plugwright/settings'
import { Ask } from '@fluxuator/plugwright/ui'
import { DetectionSection } from 'options/detection-section'
import { PrefixRules } from 'options/prefix-rules'
import { RulesManagement } from 'options/rules-management'
import { TitlePreview } from 'options/title-preview'
import { UpdateTags, useTitleTags } from 'options/use-title-tags'
import { JSX } from 'preact'
import { BadgeSize } from 'shared/title-prefix-types'
import { TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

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

/** The chosen size, else the one that the layout has by itself. The automatic layout has both, so none. */
const sizeOf = ({ size, display }: TitleTagSettings): BadgeSize | undefined =>
  size ?? ({ individual: 'normal', compact: 'small', auto: undefined } as const)[display]

export function TitleTagsCard({ stored, ask }: { stored: TitleTagSettings; ask: Ask }): JSX.Element {
  const { tags, update, replace } = useTitleTags(stored)

  return (
    <SettingsCard title="Title prefixes" icon="tag" iconTone="inspect">
      <p className="hint">Turn prefixes at the start of a title into badges. Jira keeps the original summary.</p>
      <TagToggle
        tags={tags}
        update={update}
        field="enabled"
        title="Enable title prefixes"
        hint="Set prefix detection to on or off. In the two cases, Jira keeps the original summary."
      />
      {/* Off: the rows collapse, out of reach of keyboard and screen reader. Every value stays. */}
      <div className={`${styles.collapse} ${tags.enabled ? '' : styles.closed}`} inert={!tags.enabled}>
        <div>
          <div className={styles.split}>
            <div>
              <DetectionSection tags={tags} update={update} />
              <h3 className={styles['step-title']}>2. Badge rules</h3>
              <fieldset disabled={!tags.enabled}>
                <legend className={styles.sr}>Prefix rules</legend>
                <PrefixRules tags={tags} update={update} />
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
                    // The size on screen stays when the layout changes: the two settings are independent.
                    onChange={(display) => update((current) => ({ ...current, display, size: sizeOf(current) }))}
                  />
                }
              />
              <PrefItem
                title="Badge size"
                hint={
                  sizeOf(tags) ? 'Applies to both layouts.' : 'Automatic uses the size of each layout until you choose.'
                }
                control={
                  <Segmented
                    label="Badge size"
                    name="badge-size"
                    value={sizeOf(tags) ?? ''}
                    options={[
                      { value: 'small', label: 'Small' },
                      { value: 'normal', label: 'Normal' },
                    ]}
                    onChange={(size) => update((current) => ({ ...current, size: size || undefined }))}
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
              <RulesManagement tags={tags} update={update} replace={replace} ask={ask} />
            </div>
            <TitlePreview tags={tags} />
          </div>
        </div>
      </div>
    </SettingsCard>
  )
}
