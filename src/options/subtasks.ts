import { byId, makeSwitch, settingRow, Switch } from 'options/ui'
import { GroupingSetting, saveSettings, Settings } from 'shared/settings'

const GROUPING_NOTES: Record<GroupingSetting, string> = {
  auto: 'Within column on boards, under parent in lists.',
  column: 'Subtasks stay in their own column.',
  parent: 'All subtasks go under their parent, from all columns.',
}

const grouping = byId<HTMLSelectElement>('grouping')
let status: Switch | null = null

const showNote = (value: GroupingSetting): void => {
  byId('grouping-note').textContent = `${GROUPING_NOTES[value]} The toolbar menu can change it for one board.`
}

export function renderSubtasks(settings: Settings): void {
  status?.set(settings.statusChanges)
  grouping.value = settings.grouping
  showNote(settings.grouping)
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
  grouping.addEventListener('change', () => {
    const value = grouping.value as GroupingSetting

    showNote(value)
    void saveSettings({ grouping: value })
  })
}
