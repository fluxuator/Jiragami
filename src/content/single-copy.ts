/**
 * Two installed copies of Jiragami (an old and a new version) would redraw each other without end. The first copy
 * puts its extension id on <html>, and the second one stands down. Released versions put no id, but they write
 * `data-jiragami-adapter` on every run, so a write that this copy did not make shows them.
 */
const WARNING =
  'Jiragami is running twice on this page. Turn one copy off in chrome://extensions, then reload the page.'

export interface CopyGuard {
  /** True when another copy has the page. Else this copy takes it. It stays true until the page is loaded again. */
  taken: () => boolean
  /** Shows the winning board adapter on <html>. */
  mark: (adapterId: string | null) => void
  /** This copy is off here: another one can take the page. */
  release: () => void
}

// Inline styles: the page can have the stylesheet of the other copy, with other class names.
function warn(): void {
  const box = document.createElement('div')
  const close = document.createElement('button')

  box.setAttribute('role', 'alert')
  box.dataset.jiragamiOwn = ''
  box.dataset.jiragamiCopyWarning = ''
  box.style.cssText =
    'position:fixed;bottom:24px;left:24px;z-index:700;display:flex;gap:8px;max-width:360px;padding:12px 16px;' +
    'border-radius:8px;background:#ffd5d2;color:#5d1f1a;font:14px/20px sans-serif;box-shadow:0 8px 24px #0003'
  close.type = 'button'
  close.textContent = '×'
  close.setAttribute('aria-label', 'Close the message')
  close.style.cssText = 'border:0;background:none;color:inherit;font:inherit;cursor:pointer'
  close.addEventListener('click', () => box.remove())
  box.append(WARNING, close)
  document.body.append(box)
}

export function createCopyGuard(id: string, found: () => void): CopyGuard {
  const root = document.documentElement
  let other = false

  const giveWay = (): void => {
    if (!other) {
      other = true
      // A script that stayed in the page after its extension was reloaded has no id: it leaves without a word.
      if (chrome.runtime.id) {
        warn()
      }
    }
  }
  const writes = new MutationObserver(() => {
    if (root.dataset.jiragamiOwner === id) {
      giveWay()
      found()
    }
  })

  writes.observe(root, { attributeFilter: ['data-jiragami-adapter'] })

  const owns = (): boolean => !other && root.dataset.jiragamiOwner === id

  return {
    taken: () => {
      const owner = root.dataset.jiragamiOwner
      const released = owner === undefined && root.dataset.jiragamiAdapter !== undefined

      // Records that wait here are not from this copy: `mark` takes its own ones at once.
      if (released || (owner !== undefined && owner !== id) || (owner === id && writes.takeRecords().length > 0)) {
        giveWay()
      }
      if (!other) {
        root.dataset.jiragamiOwner = id
      }

      return other
    },
    mark: (adapterId) => {
      if (!owns()) {
        return
      }
      if (adapterId) {
        root.dataset.jiragamiAdapter = adapterId
      } else {
        delete root.dataset.jiragamiAdapter
      }
      writes.takeRecords()
    },
    release: () => {
      if (owns()) {
        delete root.dataset.jiragamiAdapter
        delete root.dataset.jiragamiOwner
        writes.takeRecords()
      }
    },
  }
}
