import { App } from 'popup/app'
import { render } from 'preact'

import '@fluxuator/plugwright/theme.css'
import '@fluxuator/plugwright/components.css'
import '@fluxuator/plugwright/settings.css'

const root = document.getElementById('app')

if (root) {
  render(<App />, root)
}
