import { App } from 'options/app'
import { render } from 'preact'

import '@fluxuator/plugwright/theme.css'
import '@fluxuator/plugwright/components.css'
import '@fluxuator/plugwright/settings.css'
import 'options/options.module.scss'

const root = document.getElementById('app')

if (root) {
  render(<App />, root)
}
