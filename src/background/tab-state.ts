import { IconState } from 'background/icon-animator'
import { isListed } from 'shared/domains'
import { isSiteEnabled, Settings } from 'shared/settings'

/** What the worker knows about one tab. Session storage keeps it, so a worker that restarts knows it too. */
export interface TabRecord {
  host: string
  /** The content script found a board on the page, the last time that it reported. */
  found: boolean
  reducedMotion: boolean
}

/** The toolbar state of a tab. Only a configured Jira site can be disabled: other sites show no badge. */
export function iconState(settings: Settings, record: TabRecord | undefined): IconState {
  if (!record || !isListed(settings.domains, record.host)) {
    return 'inactive'
  }
  if (!isSiteEnabled(settings, record.host)) {
    return 'disabled'
  }

  return record.found ? 'active' : 'inactive'
}

const isRecord = (value: unknown): value is TabRecord => {
  const record = value as Partial<TabRecord> | null

  return (
    typeof record === 'object' &&
    record !== null &&
    typeof record.host === 'string' &&
    typeof record.found === 'boolean' &&
    typeof record.reducedMotion === 'boolean'
  )
}

export function parseTabRecords(raw: unknown): Map<number, TabRecord> {
  const records = new Map<number, TabRecord>()

  if (typeof raw !== 'object' || raw === null) {
    return records
  }
  for (const [id, value] of Object.entries(raw)) {
    if (/^\d+$/.test(id) && isRecord(value)) {
      records.set(Number(id), { host: value.host, found: value.found, reducedMotion: value.reducedMotion })
    }
  }

  return records
}
