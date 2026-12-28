import { PrefItem } from '@fluxuator/plugwright/settings'
import { Ask, HelpIcon, HelpPopover, Icon } from '@fluxuator/plugwright/ui'
import { DevProfileAction, DevProfileHelp } from 'options/dev-profile'
import { RulesFile } from 'options/rules-file'
import { UpdateTags } from 'options/use-title-tags'
import { JSX } from 'preact'
import { DEFAULT_TITLE_TAGS, TitleTagSettings } from 'shared/title-prefixes'

import styles from 'options/options.module.scss'

interface RulesManagementProps {
  tags: TitleTagSettings
  update: UpdateTags
  replace: (next: TitleTagSettings) => Promise<void>
  ask: Ask
}

/** Backup and reset of the title prefix rules, as two rows of the settings list. */
export function RulesManagement({ tags, update, replace, ask }: RulesManagementProps): JSX.Element {
  const reset = async (): Promise<void> => {
    const sure = await ask({
      title: 'Reset to defaults?',
      message: 'This sets the default detection and appearance again. It removes the rules.',
      action: 'Reset',
    })

    if (sure) {
      update(() => ({ ...DEFAULT_TITLE_TAGS, rules: [] }))
    }
  }

  return (
    <section aria-labelledby="rules-management-title">
      <h3 id="rules-management-title" className={styles['step-title']}>
        Rules management
      </h3>
      <PrefItem
        title={
          <span className={styles['group-title']}>
            Backup &amp; restore
            <HelpPopover
              id="rules-backup-help"
              dialogLabel="Backup and restore"
              heading="Backup & restore"
              triggerClassName="help-trigger"
              triggerLabel="About backup and restore"
              triggerContent={<HelpIcon size="inline" />}
            >
              <p>
                Export saves your title prefix settings to a JSON file. Share it with your team or keep it as a copy.
              </p>
              <p>
                Import replaces the current rules and settings with the rules from a file, after a confirmation. Chrome
                sync storage has a size limit. A file that is too large is refused, and your rules stay as they are.
              </p>
            </HelpPopover>
          </span>
        }
        hint="Save or restore your title prefix settings using a JSON file."
        control={
          <div className={styles['rules-actions']}>
            <RulesFile tags={tags} ask={ask} replace={replace} />
          </div>
        }
      />
      <PrefItem
        title={
          <span className={styles['group-title']}>
            Reset rules
            <HelpPopover
              id="rules-reset-help"
              dialogLabel="Reset rules"
              heading="Reset rules"
              triggerClassName="help-trigger"
              triggerLabel="About reset rules"
              triggerContent={<HelpIcon size="inline" />}
            >
              <p>
                <strong>Defaults</strong> removes all rules and restores the default format, group names and badge
                appearance. Title prefixes are turned off as well. Export your rules first if you want to keep them.
              </p>
              <DevProfileHelp />
            </HelpPopover>
          </span>
        }
        hint="Replace your current rules with a predefined configuration."
        control={
          <div className={styles['rules-actions']}>
            <button
              type="button"
              className={`button ${styles['rules-button']} ${styles['rules-reset']}`}
              onClick={() => void reset()}
            >
              <Icon name="refresh" className="button-icon" />
              Defaults
            </button>
            <DevProfileAction ask={ask} reset={(next) => update(() => next)} />
          </div>
        }
      />
    </section>
  )
}
