import { useEffect } from 'preact/hooks'
import { Appearance } from 'shared/settings'

/** System follows the operating system. The `dark` class also gives the title badges their dark Jira colors. */
export function useTheme(appearance: Appearance | undefined): void {
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const root = document.documentElement
    const apply = (): void => {
      if (appearance === 'light' || appearance === 'dark') {
        root.dataset.theme = appearance
      } else {
        delete root.dataset.theme
      }
      root.classList.toggle('dark', appearance === 'dark' || (appearance !== 'light' && system.matches))
    }

    apply()
    system.addEventListener('change', apply)

    return () => system.removeEventListener('change', apply)
  }, [appearance])
}
