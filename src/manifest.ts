import { UserManifest } from 'wxt'

/** Background, popup and options entries come from `src/entrypoints/`. */
export const manifest: UserManifest = {
  name: 'Jiragami',
  version: '0.0.0',
  description: 'Jiragami. Fold the chaos. Groups Jira subtasks under their parent ticket.',
  permissions: ['storage', 'scripting', 'activeTab', 'declarativeContent'],
  optional_host_permissions: ['https://*/*'],
  action: {
    default_title: 'Jiragami - Click to turn on',
    default_icon: {
      '16': 'icons/frames/16/00.png',
      '20': 'icons/frames/20/00.png',
      '24': 'icons/frames/24/00.png',
      '32': 'icons/frames/32/00.png',
      '40': 'icons/frames/40/00.png',
      '48': 'icons/frames/48/00.png',
    },
  },
  icons: {
    '16': 'icons/blue/16/15.png',
    '48': 'icons/blue/48/15.png',
    '128': 'icons/blue/128/15.png',
  },
}
