/** Asked by the settings page when the user copies the diagnostic report. */
export const FACTS_REQUEST = { type: 'jiragami:jira-facts' } as const

export interface JiraFacts {
  build: string
  adapter: string
  api: string
  hosting: 'atlassian.net' | 'own domain'
  language: string
}

export const isFactsRequest = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && (value as { type?: unknown }).type === FACTS_REQUEST.type

const FIELDS = ['build', 'adapter', 'api', 'hosting', 'language'] as const

/** An answer comes from a page, so only the named fields are taken, and each as a short text. */
export function readFacts(value: unknown): JiraFacts | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  const answer = value as Record<string, unknown>

  return FIELDS.every((field) => typeof answer[field] === 'string')
    ? (Object.fromEntries(FIELDS.map((field) => [field, String(answer[field]).slice(0, 40)])) as unknown as JiraFacts)
    : null
}
