import { PrefixIconId } from 'shared/prefix-icon-ids'
import box from 'shared/prefix-icons/box.svg?raw'
import bug from 'shared/prefix-icons/bug.svg?raw'
import chart from 'shared/prefix-icons/chart.svg?raw'
import cloud from 'shared/prefix-icons/cloud.svg?raw'
import code from 'shared/prefix-icons/code.svg?raw'
import database from 'shared/prefix-icons/database.svg?raw'
import fileText from 'shared/prefix-icons/file-text.svg?raw'
import gitBranch from 'shared/prefix-icons/git-branch.svg?raw'
import globe from 'shared/prefix-icons/globe.svg?raw'
import layers from 'shared/prefix-icons/layers.svg?raw'
import lock from 'shared/prefix-icons/lock.svg?raw'
import monitor from 'shared/prefix-icons/monitor.svg?raw'
import network from 'shared/prefix-icons/network.svg?raw'
import packageIcon from 'shared/prefix-icons/package.svg?raw'
import server from 'shared/prefix-icons/server.svg?raw'
import settings from 'shared/prefix-icons/settings.svg?raw'
import shield from 'shared/prefix-icons/shield.svg?raw'
import smartphone from 'shared/prefix-icons/smartphone.svg?raw'
import tag from 'shared/prefix-icons/tag.svg?raw'
import terminal from 'shared/prefix-icons/terminal.svg?raw'
import testTube from 'shared/prefix-icons/test-tube.svg?raw'
import users from 'shared/prefix-icons/users.svg?raw'
import wrench from 'shared/prefix-icons/wrench.svg?raw'
import zap from 'shared/prefix-icons/zap.svg?raw'

export { PREFIX_ICON_IDS, PREFIX_ICON_LABELS } from 'shared/prefix-icon-ids'
export type { PrefixIconId } from 'shared/prefix-icon-ids'

/**
 * Each icon is a plain SVG file in `prefix-icons/`, taken from Phosphor Icons (bold weight) so it can be viewed and
 * edited as an SVG. The files are inlined at build time, so the content script stays one file and needs no extra
 * assets. See `public/licenses/phosphor.txt`.
 */
export const PREFIX_ICON_SVGS: Record<Exclude<PrefixIconId, 'none'>, string> = {
  server,
  monitor,
  smartphone,
  database,
  cloud,
  network,
  code,
  terminal,
  'git-branch': gitBranch,
  layers,
  package: packageIcon,
  box,
  bug,
  'test-tube': testTube,
  wrench,
  settings,
  shield,
  lock,
  globe,
  users,
  'file-text': fileText,
  chart,
  zap,
  tag,
}
