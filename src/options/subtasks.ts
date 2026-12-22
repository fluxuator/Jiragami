import { byId, makeSwitch, settingRow, Switch } from 'options/ui'
import { saveSettings, Settings } from 'shared/settings'

let status: Switch | null = null

export function renderSubtasks(settings: Settings): void {
  status?.set(settings.statusChanges)
}

export function initSubtasks(): void {
  // Off by default: Jiragami changes nothing in Jira until the user turns this on.
  status = makeSwitch('Enable subtask status changes', (on) => void saveSettings({ statusChanges: on }))
  byId('status-row').replaceWith(
    settingRow(
      'Enable subtask status changes',
      'Allow changing subtask statuses directly from parent cards. You confirm each change.',
      status.element
    )
  )
}
