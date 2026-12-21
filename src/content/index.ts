import { fold, unfold } from 'content/fold'
import { loadSettings, parseSettings, Settings } from 'shared/settings'

let settings: Settings | null = null
let frame = 0

const observer = new MutationObserver(schedule)

function observe(): void {
  observer.observe(document.body, { childList: true, subtree: true })
}

function apply(): void {
  frame = 0
  // Our own DOM changes must not wake the observer again, or it would loop.
  observer.disconnect()
  if (settings?.enabled) {
    fold({ collapseByDefault: settings.collapseByDefault })
  } else {
    unfold()
  }
  observe()
}

function schedule(): void {
  if (frame === 0) {
    frame = requestAnimationFrame(apply)
  }
}

void loadSettings().then((loaded) => {
  settings = loaded
  observe()
  schedule()
})

chrome.storage.onChanged.addListener(() => {
  void chrome.storage.sync.get(null).then((raw) => {
    settings = parseSettings(raw)
    schedule()
  })
})
