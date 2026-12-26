import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'

// Registered at run time for the sites that the user adds. `content` is a reserved WXT name for manifest scripts.
import '../content'

export default defineUnlistedScript(() => undefined)
