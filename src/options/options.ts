import { initPreferences, renderPreferences } from 'options/preferences'
import { initSites, renderSites } from 'options/sites'
import { initSubtasks, renderSubtasks } from 'options/subtasks'
import { initSupport } from 'options/support'
import { initTitleTags, renderTitleTags } from 'options/title-tags-form'
import { initPreview } from 'options/title-tags-preview'
import { initToolbarIcon, renderToolbarIcon } from 'options/toolbar-icon'
import { placeIcons } from 'options/ui'
import { loadSettings, Settings } from 'shared/settings'

/**
 * Shows the settings from storage. It runs on load and on every change, also from another tab or the toolbar. Each
 * part updates its own controls and draws a list again only when the list changed, so the focus stays.
 */
function render(settings: Settings): void {
  renderPreferences(settings)
  renderToolbarIcon(settings)
  renderSubtasks(settings)
  renderTitleTags(settings)
  void renderSites(settings)
}

placeIcons()
initPreferences()
initSites()
initToolbarIcon()
initSubtasks()
initPreview()
initTitleTags()
initSupport()
placeIcons()
chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === 'sync') {
    void loadSettings().then(render)
  }
})
void loadSettings().then(render)
