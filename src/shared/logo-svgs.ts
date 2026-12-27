import aurora from 'assets/frames/aurora/15.svg?raw'
import berry from 'assets/frames/berry/15.svg?raw'
import blue from 'assets/frames/blue/15.svg?raw'
import ember from 'assets/frames/ember/15.svg?raw'
import glacier from 'assets/frames/glacier/15.svg?raw'
import graphite from 'assets/frames/graphite/15.svg?raw'
import honey from 'assets/frames/honey/15.svg?raw'
import iris from 'assets/frames/iris/15.svg?raw'
import lagoon from 'assets/frames/lagoon/15.svg?raw'
import matcha from 'assets/frames/matcha/15.svg?raw'
import orchid from 'assets/frames/orchid/15.svg?raw'
import sunset from 'assets/frames/sunset/15.svg?raw'
import { DEFAULT_ICON_THEME, IconTheme } from 'shared/icon-themes'

const LOGOS: Partial<Record<IconTheme, string>> = {
  aurora,
  berry,
  blue,
  ember,
  glacier,
  graphite,
  honey,
  iris,
  lagoon,
  matcha,
  orchid,
  sunset,
}

/** The Jiragami icon in the color of the settings. Mist, the old color, has no such file and gets the default one. */
export const logoSvg = (theme: IconTheme): string => LOGOS[theme] ?? LOGOS[DEFAULT_ICON_THEME]!
