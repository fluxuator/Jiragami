import { SettingsCard, Toggle } from '@fluxuator/plugwright/settings'
import { FieldError, RemoveButton } from '@fluxuator/plugwright/ui'
import { Ask } from 'options/confirm-dialog'
import { JSX } from 'preact'
import { useState } from 'preact/hooks'
import { readSite } from 'shared/domains'
import { requestAccess, revokeAccess } from 'shared/permissions'
import { isSiteEnabled, loadSettings, saveSettings, Settings, withSite } from 'shared/settings'

const HELP =
  'Add one Jira site, for example your-team.atlassian.net, or a wildcard such as *.atlassian.net for every site ' +
  'in that domain. A wildcard includes more sites. Thus, Jiragami asks you to confirm it.\n\nThe switch sets ' +
  'Jiragami to off for the entry. The entry stays in the list. The toolbar button does the same for the open site.'

interface CardProps {
  settings: Settings
  access: boolean[]
  ask: Ask
  refresh: () => Promise<void>
}

interface RowProps extends Omit<CardProps, 'access'> {
  entry: string
  granted: boolean
}

async function removeSite(entry: string, ask: Ask): Promise<void> {
  const sure = await ask({
    title: 'Remove this site?',
    message: `${entry}\n\nJiragami stops running on it and Chrome removes the access. You can add it again later.`,
    action: 'Remove',
  })

  if (!sure) {
    return
  }

  const settings = await loadSettings()
  const domains = settings.domains.filter((domain) => domain !== entry)

  await saveSettings({ domains, disabledSites: settings.disabledSites.filter((domain) => domain !== entry) })
  await revokeAccess(entry, domains)
}

/** One row: the entry, its state, the switch (the same as the toolbar button) and the remove button. */
function SiteRow({ entry, granted, settings, ask, refresh }: RowProps): JSX.Element {
  const enabled = isSiteEnabled(settings, entry)
  const tone = granted ? (enabled ? '' : ' off') : ' blocked'
  const state = granted ? (enabled ? 'Enabled' : 'Disabled') : 'No access. Chrome blocks this site.'

  return (
    <li className="site">
      <div className="site-text">
        <code>{entry}</code>
        <div className={`state${tone}`}>{state}</div>
        {!granted && (
          // The request must run in the click, before any other await.
          <button type="button" className="text-button" onClick={() => void requestAccess(entry).then(refresh)}>
            Allow access
          </button>
        )}
      </div>
      <Toggle
        label={`Enable Jiragami on ${entry}`}
        checked={enabled}
        onChange={(on) =>
          void loadSettings().then((fresh) => saveSettings({ disabledSites: withSite(fresh.disabledSites, entry, on) }))
        }
      />
      <RemoveButton label={`Remove ${entry}`} onRemove={() => void removeSite(entry, ask).then(refresh)} />
    </li>
  )
}

function AddSite({ entries, ask }: { entries: string[]; ask: Ask }): JSX.Element {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const add = async (): Promise<void> => {
    const read = readSite(value, entries)

    if ('error' in read) {
      setError(read.error)

      return
    }

    // Jiragami asks for this entry only, never for all sites. For a wildcard the confirm dialog comes first.
    const wide =
      !read.broad ||
      (await ask({
        title: `Allow every site under ${read.entry.slice(2)}?`,
        message:
          `${read.entry} includes every host in that domain. Jiragami will run on all of them. Chrome will ask ` +
          'for access to all of them. You can remove the entry at any time.',
        action: 'Allow',
      }))

    if (!wide) {
      return
    }
    if (!(await requestAccess(read.entry))) {
      setError('Chrome did not allow access to this site. Jiragami did not add it.')

      return
    }

    const fresh = await loadSettings()

    await saveSettings({ domains: [...new Set([...fresh.domains, read.entry])] })
    setValue('')
    setError(null)
  }

  return (
    <>
      <form
        className="add-site"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void add()
        }}
      >
        <input
          type="text"
          name="site"
          className="text-field"
          aria-label="Jira site"
          aria-invalid={error === null ? undefined : true}
          aria-describedby="site-error site-hint"
          placeholder="your-team.atlassian.net or *.atlassian.net"
          autoComplete="off"
          spellcheck={false}
          value={value}
          onInput={(event) => {
            setValue(event.currentTarget.value)
            setError(null)
          }}
        />
        <button type="submit" className="button primary" disabled={value.trim() === ''}>
          + Add site
        </button>
      </form>
      {error !== null && <FieldError id="site-error">{error}</FieldError>}
      <p id="site-hint" className="hint">
        Enter a Jira hostname or wildcard pattern, such as your-team.atlassian.net or *.atlassian.net.
      </p>
    </>
  )
}

export function SitesCard({ settings, access, ask, refresh }: CardProps): JSX.Element {
  return (
    <SettingsCard title={`Allowed websites (${settings.domains.length})`} icon="globe" iconTone="active">
      {settings.domains.length === 0 && <p className="hint">No Jira sites added yet.</p>}
      <ul className="sites">
        {settings.domains.map((entry, index) => (
          <SiteRow
            key={entry}
            entry={entry}
            granted={access[index] === true}
            settings={settings}
            ask={ask}
            refresh={refresh}
          />
        ))}
      </ul>
      <AddSite entries={settings.domains} ask={ask} />
      <button
        type="button"
        className="text-button"
        onClick={() => void ask({ title: 'Allowed websites', message: HELP })}
      >
        About allowed websites
      </button>
    </SettingsCard>
  )
}
