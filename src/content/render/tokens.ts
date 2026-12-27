/** The Jira design tokens that our stylesheets use. Jira sets them on its page; `tokens.spec.ts` keeps this list in step with the CSS. */
export const JIRA_TOKENS: readonly string[] = [
  '--ds-background-accent-blue-subtlest',
  '--ds-background-accent-gray-subtlest',
  '--ds-background-accent-green-subtlest',
  '--ds-background-accent-purple-subtlest',
  '--ds-background-accent-red-subtlest',
  '--ds-background-accent-teal-bolder',
  '--ds-background-accent-teal-subtler',
  '--ds-background-accent-teal-subtlest',
  '--ds-background-accent-yellow-subtlest',
  '--ds-background-brand-bold',
  '--ds-background-brand-bold-hovered',
  '--ds-background-disabled',
  '--ds-background-discovery',
  '--ds-background-discovery-bold',
  '--ds-background-discovery-hovered',
  '--ds-background-information',
  '--ds-background-information-bold',
  '--ds-background-information-hovered',
  '--ds-background-input',
  '--ds-background-neutral',
  '--ds-background-neutral-bold',
  '--ds-background-neutral-hovered',
  '--ds-background-neutral-subtle-hovered',
  '--ds-background-neutral-subtle-pressed',
  '--ds-background-selected',
  '--ds-background-selected-hovered',
  '--ds-background-success',
  '--ds-background-success-bold',
  '--ds-background-success-hovered',
  '--ds-background-warning',
  '--ds-background-warning-bold',
  '--ds-background-warning-hovered',
  '--ds-border',
  '--ds-border-accent-blue',
  '--ds-border-accent-gray',
  '--ds-border-accent-green',
  '--ds-border-accent-purple',
  '--ds-border-accent-red',
  '--ds-border-accent-teal',
  '--ds-border-accent-yellow',
  '--ds-border-danger',
  '--ds-border-focused',
  '--ds-border-information',
  '--ds-border-input',
  '--ds-border-selected',
  '--ds-border-success',
  '--ds-border-warning',
  '--ds-icon-information',
  '--ds-icon-subtle',
  '--ds-icon-success',
  '--ds-link',
  '--ds-shadow-overlay',
  '--ds-space-050',
  '--ds-space-150',
  '--ds-surface',
  '--ds-surface-overlay',
  '--ds-surface-raised',
  '--ds-text',
  '--ds-text-accent-blue',
  '--ds-text-accent-gray',
  '--ds-text-accent-green',
  '--ds-text-accent-purple',
  '--ds-text-accent-red',
  '--ds-text-accent-teal',
  '--ds-text-accent-teal-bolder',
  '--ds-text-accent-yellow',
  '--ds-text-danger',
  '--ds-text-disabled',
  '--ds-text-discovery',
  '--ds-text-information',
  '--ds-text-inverse',
  '--ds-text-selected',
  '--ds-text-subtle',
  '--ds-text-subtlest',
  '--ds-text-success',
  '--ds-text-warning',
]

/** The tokens that have no value. `read` gives the value of a token, or an empty string when it is not set. */
export function missingTokens(read: (name: string) => string, names: readonly string[] = JIRA_TOKENS): string[] {
  return names.filter((name) => read(name).trim() === '')
}

let warned = false

/** Tells the console once when Jira no longer defines a token we use: the fallback colors are then shown instead. */
export function warnMissingTokens(): void {
  if (warned) {
    return
  }

  const style = getComputedStyle(document.body)
  const missing = missingTokens((name) => style.getPropertyValue(name))

  if (missing.length > 0) {
    warned = true
    console.warn(`Jiragami: Jira does not define ${missing.join(', ')}, the fallback values are used`)
  }
}
